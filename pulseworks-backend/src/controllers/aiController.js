import OpenAI from "openai";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function getOpenAIClient() {
  if (!env.openaiApiKey) {
    throw new AppError(
      "OpenAI API key is not configured. Add OPENAI_API_KEY to your .env and restart the server.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }
  return new OpenAI({ apiKey: env.openaiApiKey });
}

function handleOpenAIError(err) {
  const status  = err?.status ?? err?.response?.status;
  const isQuota = status === 429;
  const isAuth  = status === 401;
  throw new AppError(
    isQuota ? "OpenAI rate limit reached. Please try again later."
    : isAuth ? "OpenAI API key is invalid or expired."
    : "AI request failed. Please try again.",
    isQuota || isAuth ? status : 502,
    "AI_REQUEST_FAILED"
  );
}

function buildSummaryPrompt({ title, description, priority, status, assignee, dueDate, tags }) {
  const tagLine = tags?.length > 0 ? `Tags: ${tags.join(", ")}` : "";
  return [
    "You are a concise project management assistant.",
    "Summarize the following task in 2-3 clear sentences.",
    "Focus on what needs to be done, why it matters, and any key constraints.",
    "Do not repeat field labels — write in plain prose.",
    "",
    `Title: ${title}`,
    `Description: ${description}`,
    priority  ? `Priority: ${priority}` : "",
    status    ? `Status: ${status}` : "",
    assignee  ? `Assignee: ${assignee}` : "",
    dueDate   ? `Due Date: ${dueDate}` : "",
    tagLine,
  ]
    .filter(Boolean)
    .join("\n");
}

const CHAT_SYSTEM_PROMPT = `You are PulseWorks AI Assistant — a helpful, concise project management copilot.
You help teams manage tasks, plan sprints, write descriptions, estimate priorities, and unblock work.
Keep replies focused and practical. Use markdown formatting (bold, bullet lists, code blocks) where it aids clarity.
Never invent data the user hasn't provided. If you don't know something, say so.`;

export function createAiController({ openaiClient } = {}) {
  const resolveClient = () => openaiClient ?? getOpenAIClient();

  return {
    // POST /api/ai/summarize
    summarizeTask: asyncHandler(async (req, res) => {
      const openai = resolveClient();
      const prompt = buildSummaryPrompt(req.body);

      let summary;
      try {
        const completion = await openai.chat.completions.create({
          model: env.openaiModel,
          messages: [{ role: "user", content: prompt }],
          max_tokens: 150,
          temperature: 0.4,
        });
        summary = completion.choices[0]?.message?.content?.trim();
      } catch (err) {
        handleOpenAIError(err);
      }

      if (!summary) {
        throw new AppError("AI returned an empty response.", 502, "AI_EMPTY_RESPONSE");
      }

      res.status(200).json({ success: true, data: { summary } });
    }),

    // POST /api/ai/chat
    chat: asyncHandler(async (req, res) => {
      const openai = resolveClient();
      const { messages } = req.body;

      if (messages[messages.length - 1]?.role !== "user") {
        throw new AppError("The last message must be from the user.", 400, "INVALID_CHAT_TURN");
      }

      let reply;
      try {
        const completion = await openai.chat.completions.create({
          model: env.openaiModel,
          messages: [
            { role: "system", content: CHAT_SYSTEM_PROMPT },
            ...messages,
          ],
          max_tokens: 600,
          temperature: 0.6,
        });
        reply = completion.choices[0]?.message?.content?.trim();
      } catch (err) {
        handleOpenAIError(err);
      }

      if (!reply) {
        throw new AppError("AI returned an empty response.", 502, "AI_EMPTY_RESPONSE");
      }

      res.status(200).json({
        success: true,
        data: { message: { role: "assistant", content: reply } },
      });
    }),
  };
}
