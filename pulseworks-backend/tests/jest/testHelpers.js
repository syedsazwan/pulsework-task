import request from "supertest";
import { createApp } from "../../src/app.js";
import ActivityEvent from "../../src/models/ActivityEvent.js";
import Task from "../../src/models/Task.js";
import User, { hashPassword } from "../../src/models/User.js";
import WorkspaceMessage from "../../src/models/WorkspaceMessage.js";

export const TEST_JWT_SECRET = "jest-suite-jwt-secret-key";

export function createInMemoryModel(MongooseModel) {
  const store = new Map();

  function hydrateRecord(record, includePasswordHash = false) {
    if (!record) return null;
    const doc = new MongooseModel({ ...record, _id: record.id });
    if (record.passwordHash) {
      doc.passwordHash = record.passwordHash;
    }
    const json = doc.toJSON();
    json.createdAt = record.createdAt;
    json.updatedAt = record.updatedAt;
    if (includePasswordHash && record.passwordHash) {
      json.passwordHash = record.passwordHash;
    }
    if (typeof doc.verifyPassword === "function") {
      json.verifyPassword = (plain) => doc.verifyPassword(plain);
    }
    return json;
  }

  function getNested(obj, path) {
    return path.split(".").reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
  }

  function matchesFilter(doc, filter = {}) {
    for (const [key, cond] of Object.entries(filter)) {
      if (key === "$or" && Array.isArray(cond)) {
        if (!cond.some((subFilter) => matchesFilter(doc, subFilter))) return false;
        continue;
      }

      const value = key === "_id" ? doc.id : getNested(doc, key);
      if (cond && typeof cond === "object" && "$regex" in cond) {
        const regex = new RegExp(cond.$regex, cond.$options || "");
        if (!regex.test(String(value ?? ""))) return false;
      } else if (cond && typeof cond === "object" && "$in" in cond) {
        if (!cond.$in.map(String).includes(String(value))) return false;
      } else if (value !== cond) {
        return false;
      }
    }
    return true;
  }

  function wrapQuery(results) {
    let list = [...results];
    const query = {
      populate() {
        return query;
      },
      sort(sortSpec = {}) {
        const [[field, dir]] = Object.entries(sortSpec);
        if (field) {
          list.sort((a, b) => {
            const av = a[field] ?? "";
            const bv = b[field] ?? "";
            if (av < bv) return dir === 1 ? -1 : 1;
            if (av > bv) return dir === 1 ? 1 : -1;
            return 0;
          });
        }
        return query;
      },
      skip(n = 0) {
        list = list.slice(n);
        return query;
      },
      limit(n = 50) {
        list = list.slice(0, n);
        return query;
      },
      then(resolve, reject) {
        return Promise.resolve(list.map((item) => hydrateRecord(item, false))).then(resolve, reject);
      },
    };
    return query;
  }

  function wrapSingle(recordOrNull) {
    let includeHash = false;
    const single = {
      populate() {
        return single;
      },
      select(fields) {
        if (typeof fields === "string" && fields.includes("+passwordHash")) {
          includeHash = true;
        }
        return single;
      },
      then(resolve, reject) {
        return Promise.resolve(hydrateRecord(recordOrNull, includeHash)).then(resolve, reject);
      },
    };
    return single;
  }

  return {
    _clear() {
      store.clear();
    },
    find(filter = {}) {
      const matched = Array.from(store.values()).filter((d) => matchesFilter(d, filter));
      return wrapQuery(matched);
    },
    findOne(filter = {}) {
      const matched = Array.from(store.values()).find((d) => matchesFilter(d, filter)) ?? null;
      return wrapSingle(matched);
    },
    async countDocuments(filter = {}) {
      return Array.from(store.values()).filter((d) => matchesFilter(d, filter)).length;
    },
    findById(id) {
      return wrapSingle(store.get(String(id)) ?? null);
    },
    async exists(filter = {}) {
      if (filter._id) {
        return store.has(String(filter._id)) ? { _id: filter._id } : null;
      }
      return Array.from(store.values()).some((d) => matchesFilter(d, filter)) ? { _id: true } : null;
    },
    async create(data) {
      const doc = new MongooseModel(data);
      const validationErr = doc.validateSync();
      if (validationErr) throw validationErr;

      if (MongooseModel.modelName === "User") {
        for (const existing of store.values()) {
          if (existing.email === doc.email) {
            const dupErr = new Error("Duplicate key");
            dupErr.code = 11000;
            dupErr.keyPattern = { email: 1 };
            throw dupErr;
          }
        }
      }

      const now = new Date().toISOString();
      const raw = {
        ...doc.toJSON(),
        ...(doc.passwordHash ? { passwordHash: doc.passwordHash } : {}),
        createdAt: now,
        updatedAt: now,
      };
      store.set(raw.id, raw);
      return hydrateRecord(raw, false);
    },
    findByIdAndUpdate(id, update) {
      const existing = store.get(String(id));
      if (!existing) return wrapSingle(null);
      const merged = { ...existing, ...(update.$set ?? update) };
      const doc = new MongooseModel({ ...merged, _id: id });
      if (merged.passwordHash) {
        doc.passwordHash = merged.passwordHash;
      }
      const validationErr = doc.validateSync();
      if (validationErr) {
        return {
          populate() {
            return this;
          },
          then(_resolve, reject) {
            return Promise.reject(validationErr).catch(reject);
          },
        };
      }
      const raw = {
        ...doc.toJSON(),
        ...(doc.passwordHash ? { passwordHash: doc.passwordHash } : {}),
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };
      store.set(raw.id, raw);
      return wrapSingle(raw);
    },
    async updateMany(filter = {}, update = {}) {
      let modifiedCount = 0;
      for (const [id, item] of store.entries()) {
        if (!matchesFilter(item, filter)) continue;
        if (update.$addToSet?.readBy) {
          const val = update.$addToSet.readBy;
          const next = Array.isArray(item.readBy) ? [...item.readBy] : [];
          if (!next.includes(val)) {
            next.push(val);
            store.set(id, { ...item, readBy: next, updatedAt: new Date().toISOString() });
            modifiedCount += 1;
          }
        }
      }
      return { modifiedCount };
    },
    async findByIdAndDelete(id) {
      const existing = store.get(String(id)) ?? null;
      if (existing) store.delete(String(id));
      return hydrateRecord(existing, false);
    },
    async deleteMany() {
      const deletedCount = store.size;
      store.clear();
      return { deletedCount };
    },
  };
}

export async function createTestAppContext() {
  const TaskModel = createInMemoryModel(Task);
  const UserModel = createInMemoryModel(User);
  const ActivityModel = createInMemoryModel(ActivityEvent);
  const MessageModel = createInMemoryModel(WorkspaceMessage);

  const adminUser = await UserModel.create({
    name: "John Doe",
    email: "admin@pulseworks.ai",
    passwordHash: hashPassword("Admin@1234"),
    role: "admin",
    title: "Administrator",
    isActive: true,
  });

  const memberUser = await UserModel.create({
    name: "Alice Chen",
    email: "alice@pulseworks.ai",
    passwordHash: hashPassword("Member@1234"),
    role: "member",
    title: "DevOps Engineer",
    isActive: true,
  });

  const disabledUser = await UserModel.create({
    name: "Disabled Bob",
    email: "disabled@pulseworks.ai",
    passwordHash: hashPassword("Member@1234"),
    role: "member",
    title: "Contractor",
    isActive: false,
  });

  const app = createApp({
    corsOrigins: ["http://localhost:5173"],
    jwtSecret: TEST_JWT_SECRET,
    TaskModel,
    UserModel,
    ActivityModel,
    MessageModel,
  });

  async function loginAs(email, password) {
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/login").send({ email, password });
    return { agent, res };
  }

  return {
    app,
    TaskModel,
    UserModel,
    ActivityModel,
    MessageModel,
    adminUser,
    memberUser,
    disabledUser,
    loginAs,
  };
}
