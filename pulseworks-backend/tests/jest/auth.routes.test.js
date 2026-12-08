import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import { createTestAppContext } from "./testHelpers.js";

describe("Auth Routes (/api/auth)", () => {
  test("POST /api/auth/register creates a member, strips HTML, prevents role escalation, and sets HttpOnly cookie", async () => {
    const { app } = await createTestAppContext();
    const agent = request.agent(app);

    const res = await agent.post("/api/auth/register").send({
      name: "  Bob <b>Builder</b><script>alert(1)</script>  ",
      email: "Bob.Builder@PulseWorks.AI",
      password: "Password123",
      role: "admin",
      title: "QA Engineer",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.name).toBe("Bob Builder");
    expect(res.body.data.user.email).toBe("bob.builder@pulseworks.ai");
    expect(res.body.data.user.role).toBe("member");
    expect(res.body.data.user.title).toBe("QA Engineer");
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.token).toBeUndefined();

    const cookieHeader = res.headers["set-cookie"]?.[0] || "";
    expect(cookieHeader).toMatch(/pulseworks_token=/);
    expect(cookieHeader).toMatch(/HttpOnly/i);
  });

  test("POST /api/auth/register rejects duplicate email and weak passwords", async () => {
    const { app } = await createTestAppContext();

    const weakRes = await request(app).post("/api/auth/register").send({
      name: "Weak User",
      email: "weak@pulseworks.ai",
      password: "onlyletters",
    });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.error.code).toBe("VALIDATION_ERROR");

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Duplicate Alice",
      email: "alice@pulseworks.ai",
      password: "Password123",
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("DUPLICATE_KEY");
  });

  test("POST /api/auth/login validates credentials, rejects disabled users, and sets HttpOnly cookie", async () => {
    const { app, loginAs } = await createTestAppContext();

    const wrongPass = await request(app).post("/api/auth/login").send({
      email: "admin@pulseworks.ai",
      password: "WrongPassword1",
    });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe("INVALID_CREDENTIALS");

    const disabledRes = await request(app).post("/api/auth/login").send({
      email: "disabled@pulseworks.ai",
      password: "Member@1234",
    });
    expect(disabledRes.status).toBe(403);
    expect(disabledRes.body.error.code).toBe("ACCOUNT_DISABLED");

    const { res: adminLogin } = await loginAs("admin@pulseworks.ai", "Admin@1234");
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe("admin");
    expect(adminLogin.body.data.user.passwordHash).toBeUndefined();
    expect(adminLogin.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/i);
  });

  test("GET /api/auth/me & PATCH /api/auth/me enforce auth, strip role, and support password change", async () => {
    const { app, loginAs } = await createTestAppContext();

    const unauth = await request(app).get("/api/auth/me");
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe("UNAUTHORIZED");

    const tampered = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "pulseworks_token=tampered.jwt.token");
    expect(tampered.status).toBe(401);
    expect(tampered.body.error.code).toBe("INVALID_TOKEN");

    const { agent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("alice@pulseworks.ai");

    const patchRes = await agent.patch("/api/auth/me").send({
      name: "Alice Updated",
      theme: "dark",
      role: "admin",
      notifications: { emailAlerts: false, weeklyDigest: true },
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.name).toBe("Alice Updated");
    expect(patchRes.body.data.user.theme).toBe("dark");
    expect(patchRes.body.data.user.role).toBe("member");
    expect(patchRes.body.data.user.notifications.emailAlerts).toBe(false);
    expect(patchRes.body.data.user.notifications.weeklyDigest).toBe(true);

    const badPassUpdate = await agent.patch("/api/auth/me").send({
      currentPassword: "WrongPassword1",
      newPassword: "NewPassword123",
    });
    expect(badPassUpdate.status).toBe(401);

    const goodPassUpdate = await agent.patch("/api/auth/me").send({
      currentPassword: "Member@1234",
      newPassword: "NewPassword123",
    });
    expect(goodPassUpdate.status).toBe(200);

    const relogin = await request(app).post("/api/auth/login").send({
      email: "alice@pulseworks.ai",
      password: "NewPassword123",
    });
    expect(relogin.status).toBe(200);
  });

  test("POST /api/auth/logout clears session cookie and invalidates subsequent /me requests", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.status).toBe(401);
  });
});
