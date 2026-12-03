import { connectDB, disconnectDB } from "./config/db.js";
import Task from "./models/Task.js";
import User, { hashPassword } from "./models/User.js";

const SEED_USERS = [
  { name: "John Doe", email: "admin@pulseworks.ai", role: "admin", title: "Administrator", passwordHash: hashPassword("Admin@1234") },
  { name: "Alice Chen", email: "alice@pulseworks.ai", role: "member", title: "DevOps Engineer", passwordHash: hashPassword("Member@1234") },
  { name: "Bob Martinez", email: "bob@pulseworks.ai", role: "member", title: "AI Engineer", passwordHash: hashPassword("Member@1234") },
  { name: "Carol Smith", email: "carol@pulseworks.ai", role: "admin", title: "Security Lead", passwordHash: hashPassword("Admin@1234") },
  { name: "Dave Wilson", email: "dave@pulseworks.ai", role: "member", title: "Backend Engineer", passwordHash: hashPassword("Member@1234") },
  { name: "Eve Johnson", email: "eve@pulseworks.ai", role: "member", title: "Frontend Engineer", passwordHash: hashPassword("Member@1234") },
  { name: "Frank Lee", email: "frank@pulseworks.ai", role: "member", title: "Product Analyst", passwordHash: hashPassword("Member@1234") },
];

const SEED_TASKS = [
  {
    title: "Set up CI/CD pipeline",
    description:
      "Configure GitHub Actions for automated testing and deployment to staging and production environments.",
    priority: "high",
    status: "in-progress",
    assignee: "Alice Chen",
    dueDate: "2025-08-10",
    tags: ["devops", "ci-cd"],
  },
  {
    title: "Design RAG document ingestion",
    description:
      "Implement chunking and embedding pipeline for uploaded PDF documents using OpenAI embeddings.",
    priority: "medium",
    status: "todo",
    assignee: "Bob Martinez",
    dueDate: "2025-08-15",
    tags: ["ai", "rag"],
  },
  {
    title: "Role-based access control",
    description:
      "Define admin, editor, and viewer roles with middleware enforcement across all API routes.",
    priority: "high",
    status: "todo",
    assignee: "Carol Smith",
    dueDate: "2025-08-12",
    tags: ["security", "rbac"],
  },
  {
    title: "S3 attachment upload flow",
    description:
      "Presigned URL generation and client-side upload with progress tracking and file type validation.",
    priority: "low",
    status: "done",
    assignee: "Dave Wilson",
    dueDate: "2025-07-20",
    tags: ["storage", "s3"],
  },
  {
    title: "Real-time collaboration via WebSockets",
    description:
      "Implement live cursor tracking and task update broadcasting using Socket.io.",
    priority: "medium",
    status: "in-progress",
    assignee: "Eve Johnson",
    dueDate: "2025-08-20",
    tags: ["realtime", "websockets"],
  },
  {
    title: "Dashboard analytics charts",
    description:
      "Build interactive charts for task completion trends, team velocity and project burndown.",
    priority: "low",
    status: "todo",
    assignee: "Frank Lee",
    dueDate: "2025-08-25",
    tags: ["analytics", "ui"],
  },
];

async function seed() {
  await connectDB();

  const userMap = new Map();
  for (const userData of SEED_USERS) {
    const user = await User.findOneAndUpdate(
      { email: userData.email },
      { $setOnInsert: userData },
      { upsert: true, new: true, runValidators: true }
    );
    userMap.set(user.name, user._id);
  }

  const adminId = userMap.get("John Doe") ?? null;

  const existingTaskCount = await Task.countDocuments();
  if (existingTaskCount === 0) {
    await Task.insertMany(
      SEED_TASKS.map((t) => ({
        ...t,
        assigneeUser: userMap.get(t.assignee) ?? null,
        createdBy: adminId,
      }))
    );
    console.log(`[seed] Inserted ${SEED_TASKS.length} tasks and ${SEED_USERS.length} users.`);
  } else {
    console.log(`[seed] Users synced (${SEED_USERS.length}); tasks already present (${existingTaskCount}).`);
  }

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error("[seed] Failed:", err);
  await disconnectDB();
  process.exit(1);
});
