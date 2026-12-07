import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import { createApp } from "../src/app.js";
import ActivityEvent from "../src/models/ActivityEvent.js";
import Task from "../src/models/Task.js";
import User, { hashPassword } from "../src/models/User.js";
import WorkspaceMessage from "../src/models/WorkspaceMessage.js";
import { attachSocketServer } from "../src/socket/index.js";

const TEST_JWT_SECRET = "realtime-test-jwt-secret";

function createInMemoryModel(MongooseModel) {
  const store = new Map();

  function hydrateRecord(record, includePasswordHash = false) {
    if (!record) return null;
    const doc = new MongooseModel({ ...record, _id: record.id });
    if (record.passwordHash) doc.passwordHash = record.passwordHash;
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
        if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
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
      if (filter._id) return store.has(String(filter._id)) ? { _id: filter._id } : null;
      return Array.from(store.values()).some((d) => matchesFilter(d, filter)) ? { _id: true } : null;
    },
    async create(data) {
      const doc = new MongooseModel(data);
      const validationErr = doc.validateSync();
      if (validationErr) throw validationErr;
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
      if (merged.passwordHash) doc.passwordHash = merged.passwordHash;
      const validationErr = doc.validateSync();
      if (validationErr) {
        return {
          populate() { return this; },
          then(_r, reject) { return Promise.reject(validationErr).catch(reject); },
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

async function setupRealtimeTestServer() {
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

  const httpServer = http.createServer(app);
  const io = attachSocketServer(httpServer, {
    app,
    corsOrigins: ["http://localhost:5173"],
    jwtSecret: TEST_JWT_SECRET,
    UserModel,
    ActivityModel,
    MessageModel,
  });

  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const { port } = httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function loginAndGetCookie(email, password) {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    assert.equal(res.status, 200);
    const setCookie = res.headers["set-cookie"]?.[0] || "";
    return setCookie.split(";")[0];
  }

  const adminCookie = await loginAndGetCookie("admin@pulseworks.ai", "Admin@1234");
  const memberCookie = await loginAndGetCookie("alice@pulseworks.ai", "Member@1234");

  async function close() {
    await io.close();
    await new Promise((resolve) => httpServer.close(resolve));
  }

  return {
    app,
    baseUrl,
    adminUser,
    memberUser,
    disabledUser,
    adminCookie,
    memberCookie,
    close,
  };
}

function connectSocket(baseUrl, { cookie, origin = "http://localhost:5173", auth } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;

  return ioClient(baseUrl, {
    transports: ["websocket"],
    reconnection: false,
    extraHeaders: headers,
    ...(auth ? { auth } : {}),
  });
}

function waitForEvent(socket, eventName, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

test("Socket.io rejects unauthenticated, tampered, and disallowed-origin connections", async () => {
  const ctx = await setupRealtimeTestServer();
  try {
    // 1. Missing cookie/token
    const noAuth = connectSocket(ctx.baseUrl);
    const noAuthErr = await waitForEvent(noAuth, "connect_error");
    assert.match(noAuthErr.message, /Authentication required/i);
    noAuth.close();

    // 2. Tampered token
    const badAuth = connectSocket(ctx.baseUrl, { cookie: "pulseworks_token=tampered.jwt.token" });
    const badAuthErr = await waitForEvent(badAuth, "connect_error");
    assert.match(badAuthErr.message, /Invalid or expired/i);
    badAuth.close();

    // 3. Disallowed CORS origin
    const badOrigin = connectSocket(ctx.baseUrl, {
      cookie: ctx.memberCookie,
      origin: "https://evil.example.com",
    });
    const badOriginErr = await waitForEvent(badOrigin, "connect_error");
    assert.ok(badOriginErr);
    badOrigin.close();
  } finally {
    await ctx.close();
  }
});

test("Socket.io authenticates via HttpOnly JWT cookie, tracks presence, and handles chat + @mentions + RBAC delete", async () => {
  const ctx = await setupRealtimeTestServer();
  const adminSocket = connectSocket(ctx.baseUrl, { cookie: ctx.adminCookie });
  const memberSocket = connectSocket(ctx.baseUrl, { cookie: ctx.memberCookie });

  try {
    const [adminReady, memberReady] = await Promise.all([
      waitForEvent(adminSocket, "connection:ready"),
      waitForEvent(memberSocket, "connection:ready"),
    ]);

    assert.equal(adminReady.user.email, "admin@pulseworks.ai");
    assert.equal(memberReady.user.email, "alice@pulseworks.ai");

    // Presence contains both connected users
    const onlineEmails = memberReady.onlineUsers.map((u) => u.email).sort();
    assert.deepEqual(onlineEmails, ["admin@pulseworks.ai", "alice@pulseworks.ai"]);

    // Send chat message with XSS HTML + @Alice mention from admin -> member receives chat:new AND notification:new
    const chatPromise = waitForEvent(memberSocket, "chat:new");
    const mentionPromise = waitForEvent(memberSocket, "notification:new");

    const ack = await new Promise((resolve) => {
      adminSocket.emit(
        "chat:send",
        {
          channel: "general",
          kind: "message",
          content: "<script>alert(1)</script>Hey @Alice please review the deployment!",
        },
        resolve
      );
    });

    assert.equal(ack.ok, true);
    assert.equal(ack.data.content, "Hey @Alice please review the deployment!");
    assert.equal(ack.data.sender.name, "John Doe");
    assert.ok(ack.data.mentions.includes("Alice Chen"));

    const receivedChat = await chatPromise;
    assert.equal(receivedChat.id, ack.data.id);

    const mentionNotif = await mentionPromise;
    assert.equal(mentionNotif.type, "chat.mention");
    assert.match(mentionNotif.title, /John Doe mentioned you/i);

    // Member cannot delete admin's message (RBAC)
    const forbiddenDelete = await new Promise((resolve) => {
      memberSocket.emit("chat:delete", { messageId: ack.data.id }, resolve);
    });
    assert.equal(forbiddenDelete.ok, false);
    assert.match(forbiddenDelete.error, /permission to delete/i);

    // Admin can delete the message and member receives chat:deleted
    const deletedEventPromise = waitForEvent(memberSocket, "chat:deleted");
    const allowedDelete = await new Promise((resolve) => {
      adminSocket.emit("chat:delete", { messageId: ack.data.id }, resolve);
    });
    assert.equal(allowedDelete.ok, true);
    const deletedEvent = await deletedEventPromise;
    assert.equal(deletedEvent.id, ack.data.id);

    // Priority alert logs to activity feed and emits activity:new
    const alertActivityPromise = waitForEvent(memberSocket, "activity:new");
    const alertAck = await new Promise((resolve) => {
      memberSocket.emit(
        "chat:send",
        {
          channel: "alerts",
          kind: "alert",
          content: "Production Redis latency spike detected",
        },
        resolve
      );
    });
    assert.equal(alertAck.ok, true);
    const alertActivity = await alertActivityPromise;
    assert.equal(alertActivity.type, "chat.alert");
    assert.equal(alertActivity.category, "alert");
  } finally {
    adminSocket.close();
    memberSocket.close();
    await ctx.close();
  }
});

test("REST task mutations broadcast live activity events and REST activity/chat endpoints enforce auth & RBAC", async () => {
  const ctx = await setupRealtimeTestServer();
  const memberSocket = connectSocket(ctx.baseUrl, { cookie: ctx.memberCookie });

  try {
    await waitForEvent(memberSocket, "connection:ready");

    // Creating a task via REST emits task:created + activity:new
    const taskCreatedPromise = waitForEvent(memberSocket, "task:created");
    const activityCreatedPromise = waitForEvent(memberSocket, "activity:new");

    const createRes = await request(ctx.app)
      .post("/api/tasks")
      .set("Cookie", ctx.adminCookie)
      .send({
        title: "Verify Socket.io Activity Stream",
        description: "Ensure task mutations persist activity events and notify connected teammates.",
        priority: "high",
        status: "todo",
        assignee: "Alice Chen",
        dueDate: "2026-12-20",
      });

    assert.equal(createRes.status, 201);
    const taskEvt = await taskCreatedPromise;
    const actEvt = await activityCreatedPromise;
    assert.equal(taskEvt.title, "Verify Socket.io Activity Stream");
    assert.equal(actEvt.type, "task.created");
    assert.equal(actEvt.category, "task");

    // Member lists activity feed and sees unreadCount = 1
    const listActRes = await request(ctx.app)
      .get("/api/activity")
      .set("Cookie", ctx.memberCookie);
    assert.equal(listActRes.status, 200);
    assert.equal(listActRes.body.data.length, 1);
    assert.equal(listActRes.body.meta.unreadCount, 1);

    // Member marks activity read
    const readRes = await request(ctx.app)
      .post("/api/activity/read")
      .set("Cookie", ctx.memberCookie)
      .send({ all: true });
    assert.equal(readRes.status, 200);

    const afterReadRes = await request(ctx.app)
      .get("/api/activity")
      .set("Cookie", ctx.memberCookie);
    assert.equal(afterReadRes.body.meta.unreadCount, 0);

    // Member can view workspace directory for @mentions
    const membersRes = await request(ctx.app)
      .get("/api/chat/members")
      .set("Cookie", ctx.memberCookie);
    assert.equal(membersRes.status, 200);
    assert.equal(membersRes.body.data.length, 2); // excludes disabledUser

    // Member cannot clear activity feed (Admin only)
    const memberClearRes = await request(ctx.app)
      .delete("/api/activity")
      .set("Cookie", ctx.memberCookie);
    assert.equal(memberClearRes.status, 403);

    // Admin can clear activity feed
    const adminClearRes = await request(ctx.app)
      .delete("/api/activity")
      .set("Cookie", ctx.adminCookie);
    assert.equal(adminClearRes.status, 200);
  } finally {
    memberSocket.close();
    await ctx.close();
  }
});
