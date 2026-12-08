import { describe, expect, test } from "@jest/globals";
import mongoose from "mongoose";
import request from "supertest";
import { createTestAppContext } from "./testHelpers.js";

describe("Tasks CRUD Routes (/api/tasks)", () => {
  test("Rejects unauthenticated requests to all task endpoints", async () => {
    const { app } = await createTestAppContext();
    const validId = new mongoose.Types.ObjectId().toString();

    expect((await request(app).get("/api/tasks")).status).toBe(401);
    expect((await request(app).get(`/api/tasks/${validId}`)).status).toBe(401);
    expect((await request(app).post("/api/tasks").send({})).status).toBe(401);
    expect((await request(app).patch(`/api/tasks/${validId}`).send({})).status).toBe(401);
    expect((await request(app).delete(`/api/tasks/${validId}`)).status).toBe(401);
  });

  test("POST /api/tasks creates sanitized tasks, validates fields, and checks user references", async () => {
    const { app, loginAs, memberUser } = await createTestAppContext();
    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    const createRes = await memberAgent.post("/api/tasks").send({
      title: "  <b>Deploy</b><script>alert(1)</script> Auth API  ",
      description: "Configure HttpOnly cookies, Helmet headers, and Jest test suite.",
      priority: "high",
      status: "todo",
      assignee: "Alice Chen",
      assigneeUser: memberUser.id,
      dueDate: "2026-12-20",
      tags: ["security", "jest"],
      $where: "1 === 1",
      extraUnknown: "strip-me",
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.title).toBe("Deploy Auth API");
    expect(createRes.body.data.createdBy).toBe(memberUser.id);
    expect(createRes.body.data.extraUnknown).toBeUndefined();
    expect(createRes.body.data.$where).toBeUndefined();

    // Reject impossible calendar date
    const badDate = await memberAgent.post("/api/tasks").send({
      title: "Invalid calendar date",
      description: "Testing February 30 rejection on Zod validation.",
      priority: "medium",
      status: "todo",
      assignee: "Alice Chen",
      dueDate: "2026-02-30",
    });
    expect(badDate.status).toBe(400);
    expect(badDate.body.error.code).toBe("VALIDATION_ERROR");

    // Reject non-existent assigneeUser ObjectId
    const missingUser = await memberAgent.post("/api/tasks").send({
      title: "Missing assignee reference",
      description: "Should fail with 404 when assigneeUser does not exist.",
      priority: "low",
      status: "todo",
      assignee: "Ghost User",
      assigneeUser: new mongoose.Types.ObjectId().toString(),
      dueDate: "2026-12-21",
    });
    expect(missingUser.status).toBe(404);
    expect(missingUser.body.error.code).toBe("USER_NOT_FOUND");
  });

  test("GET /api/tasks & GET /api/tasks/:id support filtering, pagination, ReDoS-safe search, and 400/404 handling", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    await memberAgent.post("/api/tasks").send({
      title: "Audit npm dependencies",
      description: "Run npm audit and fix any high or critical advisories.",
      priority: "high",
      status: "in-progress",
      assignee: "Alice Chen",
      dueDate: "2026-12-10",
    });

    const secondRes = await memberAgent.post("/api/tasks").send({
      title: "Regex (safe) search.*",
      description: "Verify search escaping prevents ReDoS with special characters.",
      priority: "low",
      status: "todo",
      assignee: "John Doe",
      dueDate: "2026-12-15",
    });
    const secondId = secondRes.body.data.id;

    const listAll = await memberAgent.get("/api/tasks?page=1&limit=1");
    expect(listAll.status).toBe(200);
    expect(listAll.body.data).toHaveLength(1);
    expect(listAll.body.meta).toEqual({
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
    });

    const filtered = await memberAgent.get("/api/tasks?status=in-progress&priority=high");
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].title).toBe("Audit npm dependencies");

    const regexSearch = await memberAgent.get("/api/tasks?search=(safe)%20search.*");
    expect(regexSearch.status).toBe(200);
    expect(regexSearch.body.data).toHaveLength(1);
    expect(regexSearch.body.data[0].id).toBe(secondId);

    const byId = await memberAgent.get(`/api/tasks/${secondId}`);
    expect(byId.status).toBe(200);
    expect(byId.body.data.id).toBe(secondId);

    const invalidId = await memberAgent.get("/api/tasks/invalid-id");
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.error.code).toBe("INVALID_ID");

    const notFound = await memberAgent.get(`/api/tasks/${new mongoose.Types.ObjectId()}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe("TASK_NOT_FOUND");
  });

  test("PUT & PATCH /api/tasks/:id update tasks and DELETE enforces Admin-only RBAC", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");
    const { agent: adminAgent } = await loginAs("admin@pulseworks.ai", "Admin@1234");

    const created = await memberAgent.post("/api/tasks").send({
      title: "Initial Task Title",
      description: "Initial task description meeting minimum length.",
      priority: "medium",
      status: "todo",
      assignee: "Alice Chen",
      dueDate: "2026-12-18",
    });
    const taskId = created.body.data.id;

    // Empty PATCH rejected
    const emptyPatch = await memberAgent.patch(`/api/tasks/${taskId}`).send({});
    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.error.code).toBe("VALIDATION_ERROR");

    // Partial PATCH succeeds
    const patchRes = await memberAgent
      .patch(`/api/tasks/${taskId}`)
      .send({ status: "in-progress", priority: "high" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe("in-progress");
    expect(patchRes.body.data.priority).toBe("high");

    // Full PUT succeeds
    const putRes = await memberAgent.put(`/api/tasks/${taskId}`).send({
      title: "Replaced Task Title",
      description: "Full replacement description for PUT validation.",
      priority: "low",
      status: "done",
      assignee: "John Doe",
      dueDate: "2026-12-25",
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.title).toBe("Replaced Task Title");
    expect(putRes.body.data.status).toBe("done");

    // Member is forbidden from deleting single or all tasks
    const memberDelete = await memberAgent.delete(`/api/tasks/${taskId}`);
    expect(memberDelete.status).toBe(403);
    expect(memberDelete.body.error.code).toBe("FORBIDDEN");

    const memberClear = await memberAgent.delete("/api/tasks");
    expect(memberClear.status).toBe(403);

    // Admin deletes single task
    const adminDelete = await adminAgent.delete(`/api/tasks/${taskId}`);
    expect(adminDelete.status).toBe(200);
    expect(adminDelete.body.data.id).toBe(taskId);

    // Admin clears remaining tasks
    await adminAgent.post("/api/tasks").send({
      title: "Temp task before clear",
      description: "Will be cleared by DELETE /api/tasks admin action.",
      priority: "low",
      status: "todo",
      assignee: "John Doe",
      dueDate: "2026-12-28",
    });
    const clearRes = await adminAgent.delete("/api/tasks");
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.deletedCount).toBe(1);
  });
});
