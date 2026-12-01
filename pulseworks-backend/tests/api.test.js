import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import Task from "../src/models/Task.js";
import User from "../src/models/User.js";

/**
 * Lightweight Mongoose-backed in-memory collection adapter for testing the full Express
 * middleware + controller + schema validation pipeline without requiring a running mongod.
 */
function createInMemoryModel(MongooseModel) {
  const store = new Map();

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
        return Promise.resolve(list).then(resolve, reject);
      },
    };
    return query;
  }

  function wrapSingle(docOrNull) {
    return {
      populate() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(docOrNull).then(resolve, reject);
      },
    };
  }

  return {
    _clear() {
      store.clear();
    },
    find(filter = {}) {
      const matched = Array.from(store.values()).filter((d) => matchesFilter(d, filter));
      return wrapQuery(matched);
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

      // Enforce unique email on User model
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

      const json = doc.toJSON();
      json.createdAt = new Date().toISOString();
      json.updatedAt = json.createdAt;
      store.set(json.id, json);
      return json;
    },
    findByIdAndUpdate(id, update) {
      const existing = store.get(String(id));
      if (!existing) return wrapSingle(null);
      const merged = { ...existing, ...(update.$set ?? update) };
      const doc = new MongooseModel({ ...merged, _id: id });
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
      const json = doc.toJSON();
      json.createdAt = existing.createdAt;
      json.updatedAt = new Date().toISOString();
      store.set(json.id, json);
      return wrapSingle(json);
    },
    async findByIdAndDelete(id) {
      const existing = store.get(String(id)) ?? null;
      if (existing) store.delete(String(id));
      return existing;
    },
    async deleteMany() {
      const deletedCount = store.size;
      store.clear();
      return { deletedCount };
    },
  };
}

function buildTestApp() {
  const TaskModel = createInMemoryModel(Task);
  const UserModel = createInMemoryModel(User);
  const app = createApp({
    corsOrigins: ["http://localhost:5173"],
    TaskModel,
    UserModel,
  });
  return { app, TaskModel, UserModel };
}

test("Helmet.js security headers and /api/health endpoint", async () => {
  const { app } = buildTestApp();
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
  const { app } = buildTestApp();

  const allowed = await request(app)
    .get("/api/health")
    .set("Origin", "http://localhost:5173");
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:5173");

  const blocked = await request(app)
    .get("/api/health")
    .set("Origin", "https://evil.example.com");
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.success, false);
  assert.equal(blocked.body.error.code, "CORS_FORBIDDEN");
});

test("Task CRUD routes sanitize input, prevent mass assignment, and enforce validation", async () => {
  const { app } = buildTestApp();

  // Create with XSS payload & NoSQL injection key & unexpected extra property
  const createRes = await request(app)
    .post("/api/tasks")
    .send({
      title: "  <b>Build</b><script>alert(1)</script> API  ",
      description: "Implement Express REST API with Helmet, CORS, and Mongoose.",
      priority: "high",
      status: "todo",
      assignee: "Alice Chen",
      dueDate: "2026-12-10",
      $where: "1 === 1",
      unexpectedField: "should-be-stripped",
    });

  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.success, true);
  assert.equal(createRes.body.data.title, "Build API");
  assert.equal(createRes.body.data.unexpectedField, undefined);
  assert.equal(createRes.body.data.$where, undefined);

  const taskId = createRes.body.data.id;
  assert.ok(mongoose.Types.ObjectId.isValid(taskId));

  // List & filter
  const listRes = await request(app).get("/api/tasks?status=todo&search=Build");
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.data.length, 1);
  assert.equal(listRes.body.meta.total, 1);

  // Get by ID
  const getRes = await request(app).get(`/api/tasks/${taskId}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.id, taskId);

  // Patch
  const patchRes = await request(app)
    .patch(`/api/tasks/${taskId}`)
    .send({ status: "in-progress" });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.status, "in-progress");

  // RBAC check: viewer cannot delete
  const viewerDelete = await request(app)
    .delete(`/api/tasks/${taskId}`)
    .set("x-user-role", "viewer");
  assert.equal(viewerDelete.status, 403);
  assert.equal(viewerDelete.body.error.code, "FORBIDDEN");

  // Delete
  const deleteRes = await request(app)
    .delete(`/api/tasks/${taskId}`)
    .set("x-user-role", "admin");
  assert.equal(deleteRes.status, 200);

  // Get after delete -> 404
  const missingRes = await request(app).get(`/api/tasks/${taskId}`);
  assert.equal(missingRes.status, 404);
  assert.equal(missingRes.body.error.code, "TASK_NOT_FOUND");
});

test("User CRUD routes create users without leaking passwordHash and reject duplicate emails", async () => {
  const { app } = buildTestApp();

  const createRes = await request(app)
    .post("/api/users")
    .send({
      name: "Alice Chen",
      email: "Alice@PulseWorks.ai",
      password: "Password123!",
      role: "editor",
      title: "DevOps Engineer",
    });

  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.data.email, "alice@pulseworks.ai");
  assert.equal(createRes.body.data.passwordHash, undefined);

  const dupRes = await request(app)
    .post("/api/users")
    .send({
      name: "Alice Clone",
      email: "alice@pulseworks.ai",
      role: "viewer",
    });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.body.error.code, "DUPLICATE_KEY");

  const userId = createRes.body.data.id;
  const patchRes = await request(app)
    .patch(`/api/users/${userId}`)
    .send({ theme: "dark", notifications: { slackIntegration: true } });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.theme, "dark");

  const deleteRes = await request(app)
    .delete(`/api/users/${userId}`)
    .set("x-user-role", "admin");
  assert.equal(deleteRes.status, 200);
});

test("Global error middleware handles 404, invalid ObjectId, Zod errors, and malformed JSON", async () => {
  const { app } = buildTestApp();

  const notFound = await request(app).get("/api/nonexistent");
  assert.equal(notFound.status, 404);
  assert.equal(notFound.body.error.code, "NOT_FOUND");

  const badId = await request(app).get("/api/tasks/not-an-object-id");
  assert.equal(badId.status, 400);
  assert.equal(badId.body.error.code, "INVALID_ID");

  const badBody = await request(app).post("/api/tasks").send({ title: "x" });
  assert.equal(badBody.status, 400);
  assert.equal(badBody.body.error.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(badBody.body.error.details));

  const badJson = await request(app)
    .post("/api/tasks")
    .set("Content-Type", "application/json")
    .send("{bad json");
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error.code, "INVALID_JSON");
});
