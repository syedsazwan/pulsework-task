import { describe, expect, test } from "@jest/globals";
import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { env } from "../../src/config/env.js";
import { globalErrorHandler } from "../../src/middleware/errorHandler.js";
import { createAiRouter } from "../../src/routes/aiRoutes.js";
import { signAuthToken } from "../../src/utils/jwt.js";
import { createTestAppContext, TEST_JWT_SECRET } from "./testHelpers.js";

describe("AI Routes (/api/ai)", () => {
  test("Rejects unauthenticated requests to /api/ai/chat and /api/ai/summarize (401)", async () => {
    const { app } = await createTestAppContext();

    const chatRes = await request(app)
      .post("/api/ai/chat")
      .send({ messages: [{ role: "user", content: "Hello" }] });
    expect(chatRes.status).toBe(401);

    const sumRes = await request(app)
      .post("/api/ai/summarize")
      .send({ title: "Sample task", description: "Detailed task description for testing." });
    expect(sumRes.status).toBe(401);
  });

  test("Returns 503 AI_NOT_CONFIGURED when OPENAI_API_KEY is not set", async () => {
    const prevKey = env.openaiApiKey;
    env.openaiApiKey = "";

    try {
      const { loginAs } = await createTestAppContext();
      const { agent } = await loginAs("alice@pulseworks.ai", "Member@1234");

      const chatRes = await agent
        .post("/api/ai/chat")
        .send({ messages: [{ role: "user", content: "Prioritize my sprint" }] });

      expect(chatRes.status).toBe(503);
      expect(chatRes.body.error.code).toBe("AI_NOT_CONFIGURED");
    } finally {
      env.openaiApiKey = prevKey;
    }
  });

  test("Validates /api/ai/chat and /api/ai/summarize request payloads (400)", async () => {
    const { loginAs } = await createTestAppContext();
    const { agent } = await loginAs("alice@pulseworks.ai", "Member@1234");

    const badChat = await agent.post("/api/ai/chat").send({ messages: [] });
    expect(badChat.status).toBe(400);

    const badSum = await agent
      .post("/api/ai/summarize")
      .send({ title: "Hi", description: "ok" });
    expect(badSum.status).toBe(400);
  });

  test("Returns AI summary and chat reply when OpenAI client succeeds", async () => {
    const { UserModel, memberUser } = await createTestAppContext();
    const token = signAuthToken(memberUser, TEST_JWT_SECRET);

    const mockOpenAI = {
      chat: {
        completions: {
          create: async ({ messages }) => ({
            choices: [
              {
                message: {
                  content: `Mocked reply for ${messages[messages.length - 1].content.slice(0, 20)}`,
                },
              },
            ],
          }),
        },
      },
    };

    const isolatedApp = express();
    isolatedApp.use(express.json());
    isolatedApp.use(cookieParser());
    isolatedApp.use(
      "/api/ai",
      createAiRouter({ UserModel, jwtSecret: TEST_JWT_SECRET, openaiClient: mockOpenAI }),
    );
    isolatedApp.use(globalErrorHandler);

    const chatRes = await request(isolatedApp)
      .post("/api/ai/chat")
      .set("Cookie", [`${env.jwtCookieName}=${token}`])
      .send({ messages: [{ role: "user", content: "Plan sprint 4" }] });

    expect(chatRes.status).toBe(200);
    expect(chatRes.body.success).toBe(true);
    expect(chatRes.body.data.message.role).toBe("assistant");
    expect(chatRes.body.data.message.content).toContain("Plan sprint 4");

    const sumRes = await request(isolatedApp)
      .post("/api/ai/summarize")
      .set("Cookie", [`${env.jwtCookieName}=${token}`])
      .send({
        taskId: "task-123",
        title: "Implement OAuth",
        description: "Add Google and GitHub OAuth login support.",
      });

    expect(sumRes.status).toBe(200);
    expect(sumRes.body.success).toBe(true);
    expect(typeof sumRes.body.data.summary).toBe("string");
  }, 15000);
});
