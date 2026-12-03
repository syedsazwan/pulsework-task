import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import Task from "../src/models/Task.js";
import User, { hashPassword } from "../src/models/User.js";

const TEST_JWT_SECRET = "test-suite-jwt-secret-key";

/**
 * Lightweight Mongoose-backed in-memory collection adapter for testing the full Express
 * middleware + auth + controller + schema validation pipeline without requiring a running mongod.
 */
function createInMemoryModel(MongooseModel) {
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

  function matchesFilter(doc, filter = {}) {
    for (const [key, cond] of Object.entries(filter)) {
      if (key === "$or" && Array.isArray(cond)) {
        const anyMatch = cond.some((subFilter) => matchesFilter(doc, subFilter));
        if (!anyMatch) return false;
        continue;
      }

      const value = doc[key];
      if (cond && typeof cond === "object" && "$regex" in cond) {
        const regex = new RegExp(cond.$regex, cond.$options || "");
        if (!regex.test(String(value ?? ""))) return false;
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

async function buildTestApp() {
  const TaskModel = createInMemoryModel(Task);
  const UserModel = createInMemoryModel(User);

  const adminUser = await UserModel.create({
    name: "John Doe",
    email: "admin@pulseworks.ai",
    passwordHash: hashPassword("Admin@1234"),
    role: "admin",
    title: "Administrator",
    isActive: true,
  });

  const app = createApp({
    corsOrigins: ["http://localhost:5173"],
    jwtSecret: TEST_JWT_SECRET,
    TaskModel,
    UserModel,
  });

  return { app, TaskModel, UserModel, adminUser };
}

test("Helmet.js security headers and /api/health endpoint", async () => {
  const { app } = await buildTestApp();
  const res = await request(app).get("/api/health");

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.service, "pulseworks-backend");
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.equal(res.headers["x-frame-options"], "DENY");
  assert.equal(res.headers["referrer-policy"], "no-referrer");
  assert.ok(res.headers["content-security-policy"]);
  assert.ok(res.headers["strict-transport-security"]);
  assert.equal(res.headers["x-powered-by"], undefined);
});

test("CORS restriction allows allowlisted origins and rejects untrusted origins with 403", async () => {
  const { app } = await buildTestApp();

  const allowed = await request(app)
    .get("/api/health")
    .set("Origin", "http://localhost:5173");
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(allowed.headers["access-control-allow-credentials"], "true");

  const blocked = await request(app)
    .get("/api/health")
    .set("Origin", "https://evil.example.com");
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.success, false);
  assert.equal(blocked.body.error.code, "CORS_FORBIDDEN");
});

test("User registration sets HttpOnly JWT cookie, prevents role self-escalation, and rejects duplicates", async () => {
  const { app } = await buildTestApp();
  const agent = request.agent(app);

  // Attempt to register with forged role: "admin"
  const regRes = await agent.post("/api/auth/register").send({
    name: "  Alice <b>Chen</b>  ",
    email: "Alice@PulseWorks.ai",
    password: "Password123",
    role: "admin",
  });

  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.success, true);
  assert.equal(regRes.body.data.user.name, "Alice Chen");
  assert.equal(regRes.body.data.user.email, "alice@pulseworks.ai");
  assert.equal(regRes.body.data.user.role, "member");
  assert.equal(regRes.body.data.user.passwordHash, undefined);
  assert.equal(regRes.body.data.token, undefined);

  const setCookieHeader = regRes.headers["set-cookie"]?.[0] || "";
  assert.match(setCookieHeader, /pulseworks_token=/);
  assert.match(setCookieHeader, /HttpOnly/i);

  // Authenticated /me succeeds via HttpOnly cookie
  const meRes = await agent.get("/api/auth/me");
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.user.email, "alice@pulseworks.ai");

  // Duplicate email rejected with 409
  const dupRes = await request(app).post("/api/auth/register").send({
    name: "Alice Clone",
    email: "alice@pulseworks.ai",
    password: "Password123",
  });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.body.error.code, "DUPLICATE_KEY");
});

test("Login, logout, disabled account check, and profile self-update with HttpOnly JWT cookie", async () => {
  const { app, UserModel } = await buildTestApp();
  const agent = request.agent(app);

  // Unauthenticated access blocked
  const unauthMe = await request(app).get("/api/auth/me");
  assert.equal(unauthMe.status, 401);
  assert.equal(unauthMe.body.error.code, "UNAUTHORIZED");

  const unauthTasks = await request(app).get("/api/tasks");
  assert.equal(unauthTasks.status, 401);

  // Wrong password rejected
  const badLogin = await agent.post("/api/auth/login").send({
    email: "admin@pulseworks.ai",
    password: "WrongPassword1",
  });
  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.body.error.code, "INVALID_CREDENTIALS");

  // Valid admin login
  const goodLogin = await agent.post("/api/auth/login").send({
    email: "admin@pulseworks.ai",
    password: "Admin@1234",
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.body.data.user.role, "admin");
  assert.match(goodLogin.headers["set-cookie"]?.[0] || "", /HttpOnly/i);

  // Update own profile preferences
  const updateMeRes = await agent.patch("/api/auth/me").send({
    name: "John Admin",
    theme: "dark",
    role: "member", // stripped by updateMeSchema
  });
  assert.equal(updateMeRes.status, 200);
  assert.equal(updateMeRes.body.data.user.name, "John Admin");
  assert.equal(updateMeRes.body.data.user.theme, "dark");
  assert.equal(updateMeRes.body.data.user.role, "admin");

  // Logout clears cookie
  const logoutRes = await agent.post("/api/auth/logout");
  assert.equal(logoutRes.status, 200);
  const afterLogoutMe = await agent.get("/api/auth/me");
  assert.equal(afterLogoutMe.status, 401);

  // Disabled account cannot log in
  await UserModel.create({
    name: "Disabled User",
    email: "disabled@pulseworks.ai",
    passwordHash: hashPassword("Member@1234"),
    role: "member",
    isActive: false,
  });
  const disabledLogin = await request(app).post("/api/auth/login").send({
    email: "disabled@pulseworks.ai",
    password: "Member@1234",
  });
  assert.equal(disabledLogin.status, 403);
  assert.equal(disabledLogin.body.error.code, "ACCOUNT_DISABLED");
});

test("Admin vs. Member RBAC enforces task deletion and user management permissions", async () => {
  const { app, adminUser } = await buildTestApp();
  const memberAgent = request.agent(app);
  const adminAgent = request.agent(app);

  // Register a Member and sign in as Admin
  await memberAgent.post("/api/auth/register").send({
    name: "Bob Member",
    email: "bob@pulseworks.ai",
    password: "Password123",
  });
  await adminAgent.post("/api/auth/login").send({
    email: "admin@pulseworks.ai",
    password: "Admin@1234",
  });

  // Member can create, list, read, and update sanitized tasks
  const createRes = await memberAgent.post("/api/tasks").send({
    title: "  <b>Build</b><script>alert(1)</script> API  ",
    description: "Implement Express REST API with Helmet, CORS, and Mongoose.",
    priority: "high",
    status: "todo",
    assignee: "Bob Member",
    dueDate: "2026-12-10",
    $where: "1 === 1",
    unexpectedField: "should-be-stripped",
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.data.title, "Build API");
  assert.equal(createRes.body.data.unexpectedField, undefined);
  assert.equal(createRes.body.data.$where, undefined);
  const taskId = createRes.body.data.id;

  const listRes = await memberAgent.get("/api/tasks?status=todo&search=Build");
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.data.length, 1);

  const patchRes = await memberAgent
    .patch(`/api/tasks/${taskId}`)
    .send({ status: "in-progress" });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.status, "in-progress");

  // Member is forbidden (403) from deleting tasks or managing users
  const memberDeleteTask = await memberAgent.delete(`/api/tasks/${taskId}`);
  assert.equal(memberDeleteTask.status, 403);
  assert.equal(memberDeleteTask.body.error.code, "FORBIDDEN");

  const memberClearTasks = await memberAgent.delete("/api/tasks");
  assert.equal(memberClearTasks.status, 403);

  const memberListUsers = await memberAgent.get("/api/users");
  assert.equal(memberListUsers.status, 403);

  const memberCreateUser = await memberAgent.post("/api/users").send({
    name: "Sneaky User",
    email: "sneaky@pulseworks.ai",
    role: "admin",
  });
  assert.equal(memberCreateUser.status, 403);

  // Admin can list users, create users, promote roles, and delete non-self users
  const usersRes = await adminAgent.get("/api/users");
  assert.equal(usersRes.status, 200);
  assert.equal(usersRes.body.data.length, 2);

  const createdUserRes = await adminAgent.post("/api/users").send({
    name: "Carol Security",
    email: "carol@pulseworks.ai",
    password: "Password123",
    role: "member",
  });
  assert.equal(createdUserRes.status, 201);
  const carolId = createdUserRes.body.data.id;

  const promoteRes = await adminAgent
    .patch(`/api/users/${carolId}`)
    .send({ role: "admin" });
  assert.equal(promoteRes.status, 200);
  assert.equal(promoteRes.body.data.role, "admin");

  // Admin cannot delete themselves
  const selfDelete = await adminAgent.delete(`/api/users/${adminUser.id}`);
  assert.equal(selfDelete.status, 400);
  assert.equal(selfDelete.body.error.code, "SELF_DELETE_FORBIDDEN");

  // Admin can delete another user and delete tasks
  const deleteCarol = await adminAgent.delete(`/api/users/${carolId}`);
  assert.equal(deleteCarol.status, 200);

  const adminDeleteTask = await adminAgent.delete(`/api/tasks/${taskId}`);
  assert.equal(adminDeleteTask.status, 200);

  const missingTask = await adminAgent.get(`/api/tasks/${taskId}`);
  assert.equal(missingTask.status, 404);
  assert.equal(missingTask.body.error.code, "TASK_NOT_FOUND");
});

test("Global error middleware handles 404, invalid ObjectId, Zod errors, malformed JSON, and tampered JWT", async () => {
  const { app } = await buildTestApp();
  const adminAgent = request.agent(app);
  await adminAgent.post("/api/auth/login").send({
    email: "admin@pulseworks.ai",
    password: "Admin@1234",
  });

  const forgedJwt = await request(app)
    .get("/api/tasks")
    .set("Cookie", "pulseworks_token=invalid.jwt.token");
  assert.equal(forgedJwt.status, 401);
  assert.equal(forgedJwt.body.error.code, "INVALID_TOKEN");

  const notFound = await adminAgent.get("/api/nonexistent");
  assert.equal(notFound.status, 404);
  assert.equal(notFound.body.error.code, "NOT_FOUND");

  const badId = await adminAgent.get("/api/tasks/not-an-object-id");
  assert.equal(badId.status, 400);
  assert.equal(badId.body.error.code, "INVALID_ID");

  const badBody = await adminAgent.post("/api/tasks").send({ title: "x" });
  assert.equal(badBody.status, 400);
  assert.equal(badBody.body.error.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(badBody.body.error.details));

  const badJson = await adminAgent
    .post("/api/tasks")
    .set("Content-Type", "application/json")
    .send("{bad json");
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error.code, "INVALID_JSON");
});
