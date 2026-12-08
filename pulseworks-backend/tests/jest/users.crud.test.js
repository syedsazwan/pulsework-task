import { describe, expect, test } from "@jest/globals";
import mongoose from "mongoose";
import request from "supertest";
import { createTestAppContext } from "./testHelpers.js";

describe("Users CRUD & RBAC Routes (/api/users)", () => {
  test("Rejects unauthenticated requests (401) and non-admin members (403)", async () => {
    const { app, loginAs, memberUser } = await createTestAppContext();

    expect((await request(app).get("/api/users")).status).toBe(401);

    const { agent: memberAgent } = await loginAs("alice@pulseworks.ai", "Member@1234");
    expect((await memberAgent.get("/api/users")).status).toBe(403);
    expect((await memberAgent.get(`/api/users/${memberUser.id}`)).status).toBe(403);
    expect((await memberAgent.post("/api/users").send({ name: "X", email: "x@pulseworks.ai" })).status).toBe(403);
    expect((await memberAgent.patch(`/api/users/${memberUser.id}`).send({ title: "Lead" })).status).toBe(403);
    expect((await memberAgent.delete(`/api/users/${memberUser.id}`)).status).toBe(403);
  });

  test("Admin can create, list, filter, inspect, update, and delete users (excluding self-delete)", async () => {
    const { loginAs, adminUser } = await createTestAppContext();
    const { agent: adminAgent } = await loginAs("admin@pulseworks.ai", "Admin@1234");

    // List existing seeded users with filters
    const activeAdmins = await adminAgent.get("/api/users?role=admin&isActive=true");
    expect(activeAdmins.status).toBe(200);
    expect(activeAdmins.body.data).toHaveLength(1);
    expect(activeAdmins.body.data[0].email).toBe("admin@pulseworks.ai");

    // Create new user
    const createRes = await adminAgent.post("/api/users").send({
      name: "Carol Security",
      email: "carol@pulseworks.ai",
      password: "Password123",
      role: "member",
      title: "Security Analyst",
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.email).toBe("carol@pulseworks.ai");
    expect(createRes.body.data.passwordHash).toBeUndefined();
    const carolId = createRes.body.data.id;

    // Duplicate email rejected
    const dupRes = await adminAgent.post("/api/users").send({
      name: "Carol Duplicate",
      email: "carol@pulseworks.ai",
      password: "Password123",
    });
    expect(dupRes.status).toBe(409);

    // Get by ID
    const getRes = await adminAgent.get(`/api/users/${carolId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.name).toBe("Carol Security");

    // Search filter
    const searchRes = await adminAgent.get("/api/users?search=Carol");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    // PATCH update (promote role & deactivate)
    const patchRes = await adminAgent
      .patch(`/api/users/${carolId}`)
      .send({ role: "admin", isActive: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.role).toBe("admin");
    expect(patchRes.body.data.isActive).toBe(false);

    // PUT update
    const putRes = await adminAgent.put(`/api/users/${carolId}`).send({
      name: "Carol Lead",
      email: "carol@pulseworks.ai",
      role: "member",
      title: "Platform Engineer",
      isActive: true,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.name).toBe("Carol Lead");
    expect(putRes.body.data.role).toBe("member");

    // Self-delete forbidden
    const selfDelete = await adminAgent.delete(`/api/users/${adminUser.id}`);
    expect(selfDelete.status).toBe(400);
    expect(selfDelete.body.error.code).toBe("SELF_DELETE_FORBIDDEN");

    // Delete another user
    const deleteRes = await adminAgent.delete(`/api/users/${carolId}`);
    expect(deleteRes.status).toBe(200);

    const missingAfterDelete = await adminAgent.get(`/api/users/${carolId}`);
    expect(missingAfterDelete.status).toBe(404);
    expect(missingAfterDelete.body.error.code).toBe("USER_NOT_FOUND");

    const invalidId = await adminAgent.get("/api/users/bad-id");
    expect(invalidId.status).toBe(400);

    const unknownId = await adminAgent.get(`/api/users/${new mongoose.Types.ObjectId()}`);
    expect(unknownId.status).toBe(404);
  });
});
