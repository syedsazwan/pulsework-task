import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import { createTestAppContext } from "./testHelpers.js";

describe("Activity Feed & Notification Chat CRUD Routes (/api/activity, /api/chat)", () => {
  test("Requires authentication on activity and chat routes", async () => {
    const { app } = await createTestAppContext();

    expect((await request(app).get("/api/activity")).status).toBe(401);
    expect((await request(app).post("/api/activity/read").send({ all: true })).status).toBe(401);
    expect((await request(app).get("/api/chat/messages")).status).toBe(401);
    expect((await request(app).post("/api/chat/messages").send({ content: "hi" })).status).toBe(401);
    expect((await request(app).get("/api/chat/members")).status).toBe(401);
  });

  test("Task mutations generate activity entries, supports mark-read, and enforces Admin-only feed clear", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent: adminAgent } = await loginAs("admin@pulseworks.ai", "Admin@1234");
    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    await adminAgent.post("/api/tasks").send({
      title: "Activity integration task",
      description: "Creating this task should record a task.created activity event.",
      priority: "high",
      status: "todo",
      assignee: "Alice Chen",
      dueDate: "2026-12-22",
    });

    const memberActivity = await memberAgent.get("/api/activity");
    expect(memberActivity.status).toBe(200);
    expect(memberActivity.body.data).toHaveLength(1);
    expect(memberActivity.body.data[0].type).toBe("task.created");
    expect(memberActivity.body.meta.unreadCount).toBe(1);

    const markRead = await memberAgent.post("/api/activity/read").send({ all: true });
    expect(markRead.status).toBe(200);

    const afterRead = await memberAgent.get("/api/activity?unreadOnly=true");
    expect(afterRead.status).toBe(200);
    expect(afterRead.body.data).toHaveLength(0);
    expect(afterRead.body.meta.unreadCount).toBe(0);

    const memberClear = await memberAgent.delete("/api/activity");
    expect(memberClear.status).toBe(403);

    const adminClear = await adminAgent.delete("/api/activity");
    expect(adminClear.status).toBe(200);
  });

  test("Chat messages support creation, channel listing, @mentions, directory lookup, and owner/admin deletion", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent: adminAgent } = await loginAs("admin@pulseworks.ai", "Admin@1234");
    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    const directory = await memberAgent.get("/api/chat/members");
    expect(directory.status).toBe(200);
    expect(directory.body.data).toHaveLength(2); // active users only

    const postMsg = await adminAgent.post("/api/chat/messages").send({
      channel: "general",
      kind: "message",
      content: "Hello @Alice check the build",
    });
    expect(postMsg.status).toBe(201);
    expect(postMsg.body.data.mentions).toContain("Alice Chen");
    const msgId = postMsg.body.data.id;

    const listGeneral = await memberAgent.get("/api/chat/messages?channel=general");
    expect(listGeneral.status).toBe(200);
    expect(listGeneral.body.data).toHaveLength(1);

    // Member cannot delete admin's message
    const forbiddenDelete = await memberAgent.delete(`/api/chat/messages/${msgId}`);
    expect(forbiddenDelete.status).toBe(403);

    // Admin can delete the message
    const allowedDelete = await adminAgent.delete(`/api/chat/messages/${msgId}`);
    expect(allowedDelete.status).toBe(200);

    const afterDelete = await memberAgent.get("/api/chat/messages?channel=general");
    expect(afterDelete.body.data).toHaveLength(0);
  });
});
