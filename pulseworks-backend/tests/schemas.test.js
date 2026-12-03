import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Task, { isValidDueDate } from "../src/models/Task.js";
import User from "../src/models/User.js";
import { signAuthToken, verifyAuthToken } from "../src/utils/jwt.js";
import { escapeRegex, sanitizeValue } from "../src/utils/sanitize.js";

test("Task Mongoose schema validates valid tasks and transforms JSON output", () => {
  const task = new Task({
    title: "Implement security headers",
    description: "Configure Helmet.js and strict CORS policy on Express API.",
    priority: "high",
    status: "in-progress",
    assignee: "Alice Chen",
    dueDate: "2026-12-01",
    tags: ["security", "express"],
  });

  const validationError = task.validateSync();
  assert.equal(validationError, undefined);

  const json = task.toJSON();
  assert.ok(typeof json.id === "string" && json.id.length === 24);
  assert.equal(json._id, undefined);
  assert.equal(json.__v, undefined);
});

test("Task Mongoose schema rejects invalid priority, status, and impossible calendar dates", () => {
  assert.equal(isValidDueDate("2025-02-30"), false);
  assert.equal(isValidDueDate("2025-08-10"), true);

  const invalidTask = new Task({
    title: "ab",
    description: "short",
    priority: "urgent",
    status: "archived",
    assignee: "A",
    dueDate: "2025-02-30",
  });

  const err = invalidTask.validateSync();
  assert.ok(err);
  assert.ok(err.errors.title);
  assert.ok(err.errors.description);
  assert.ok(err.errors.priority);
  assert.ok(err.errors.status);
  assert.ok(err.errors.assignee);
  assert.ok(err.errors.dueDate);
});

test("User Mongoose schema defaults to member role, hashes passwords, and strips passwordHash", () => {
  const user = new User({
    name: "John Doe",
    email: "ADMIN@PulseWorks.AI",
    title: "Administrator",
  });

  assert.equal(user.role, "member");
  user.role = "admin";
  user.setPassword("SuperSecret123!");
  assert.equal(user.validateSync(), undefined);
  assert.equal(user.email, "admin@pulseworks.ai");
  assert.equal(user.verifyPassword("SuperSecret123!"), true);
  assert.equal(user.verifyPassword("wrong-password"), false);

  const json = user.toJSON();
  assert.ok(typeof json.id === "string");
  assert.equal(json.passwordHash, undefined);
  assert.equal(json._id, undefined);
  assert.equal(json.__v, undefined);
});

test("User Mongoose schema rejects invalid email and unknown role", () => {
  const badUser = new User({
    name: "X",
    email: "not-an-email",
    role: "editor",
  });

  const err = badUser.validateSync();
  assert.ok(err);
  assert.ok(err.errors.name);
  assert.ok(err.errors.email);
  assert.ok(err.errors.role);
});

test("JWT helpers sign and verify subject and role claims", () => {
  const secret = "unit-test-secret";
  const token = signAuthToken({ id: "65f1a2b3c4d5e6f708091011", role: "admin" }, secret);
  const decoded = verifyAuthToken(token, secret);
  assert.equal(decoded.sub, "65f1a2b3c4d5e6f708091011");
  assert.equal(decoded.role, "admin");
});

test("sanitizeValue removes NoSQL operators, prototype keys, script blocks, and HTML tags", () => {
  const payload = JSON.parse(
    '{"title":"  <b>Hello</b><script>alert(1)</script>  ","$where":"evil","nested":{"user.role":"admin","$gt":"","ok":"  safe  "},"__proto__":{"polluted":true}}'
  );

  const clean = sanitizeValue(payload);
  assert.deepEqual(clean, {
    title: "Hello",
    nested: { ok: "safe" },
  });
  assert.equal(({}).polluted, undefined);
});

test("escapeRegex neutralizes regex metacharacters", () => {
  const escaped = escapeRegex("task.*(foo)+?[bar]");
  assert.equal(escaped, "task\\.\\*\\(foo\\)\\+\\?\\[bar\\]");
  assert.doesNotThrow(() => new RegExp(escaped, "i"));
});

test("Task ObjectId reference fields validate as ObjectId", () => {
  const userId = new mongoose.Types.ObjectId();
  const task = new Task({
    title: "Link task to user",
    description: "Ensure assigneeUser accepts a valid MongoDB ObjectId reference.",
    priority: "medium",
    status: "todo",
    assignee: "Alice Chen",
    assigneeUser: userId,
    dueDate: "2026-12-15",
  });
  assert.equal(task.validateSync(), undefined);
  assert.equal(task.assigneeUser.toString(), userId.toString());
});
