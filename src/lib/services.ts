import { randomUUID } from "crypto";
import { z } from "zod";
import { mutate, read } from "./store";
import { analyzeTask, chatReply, type ChatContextTask } from "./ai";
import {
  detectProject,
  getKnowledgeIndex,
  listProjects,
  searchKnowledge,
  toSources,
  type KnowledgeHit,
  type KnowledgeIndex,
} from "./knowledge";
import { getUser } from "./users";
import { LIMITS, takeToken } from "./rate-limit";
import {
  COMPLETION_MESSAGE,
  type ChatChannel,
  type ChatMessage,
  type EmployeeTaskView,
  type Notification,
  type Task,
  type User,
} from "./types";

/** Error with an HTTP status and a Hebrew, user-facing message. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const now = () => new Date().toISOString();

/** Each AI call costs money: cap calls per user (OWASP A06 / LLM10). */
function requireAiBudget(user: User): void {
  if (!takeToken(`ai:${user.id}`, LIMITS.ai())) {
    throw new AppError(429, "יותר מדי בקשות ל-AI בדקה האחרונה. נסו שוב בעוד רגע.");
  }
}

function requireRole(user: User | null, role: User["role"]): User {
  if (!user) throw new AppError(401, "יש להתחבר כדי להמשיך");
  if (user.role !== role) throw new AppError(403, "אין הרשאה לפעולה זו");
  return user;
}

export function toEmployeeView(task: Task): EmployeeTaskView {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { rawDescription, managerNotes, clarificationQuestions, ...rest } = task;
  return rest;
}

// ---------- validation ----------

/** U-02: a body that is not an object (null, a string, an array...) gets a Hebrew sentence too. */
const BODY_ERROR = { error: "גוף הבקשה לא תקין: יש לשלוח אובייקט עם השדות הנדרשים" };

const projectName = (label: string) =>
  z
    .string({ error: `${label} חייב להיות טקסט` })
    .trim()
    .max(200, `${label} ארוך מדי (עד 200 תווים)`)
    .nullable();

export const createTaskSchema = z.object({
  description: z
    .string({ error: "יש להזין תיאור משימה" })
    .trim()
    .min(3, "תיאור המשימה קצר מדי")
    .max(4000, "תיאור המשימה ארוך מדי (עד 4000 תווים)"),
  /** Knowledge-base project; omitted = auto-detect, null = whole base. */
  project: projectName("שם הפרויקט").optional(),
}, BODY_ERROR);

const shortText = (label: string, max = 200) =>
  z.string({ error: `השדה ${label} חייב להיות טקסט` }).trim().min(1, `${label} הוא שדה חובה`).max(max, `${label} ארוך מדי`);

export const updateTaskSchema = z
  .object({
    title: shortText("כותרת", 120),
    objective: shortText("מטרה", 2000),
    instructions: shortText("הנחיות", 8000),
    steps: z
      .array(
        z
          .string({ error: "כל שלב חייב להיות טקסט" })
          .trim()
          .min(1, "יש למלא את כל השלבים או למחוק שלב ריק")
          .max(500, "שלב ארוך מדי: כל שלב עד 500 תווים"),
        { error: "השלבים חייבים להיות רשימה" },
      )
      .max(20, "יותר מדי שלבים"),
    deliverable: shortText("תוצר", 2000),
    deadline: z
      .string({ error: "מועד היעד חייב להיות טקסט" })
      .trim()
      .max(100, "מועד היעד ארוך מדי (עד 100 תווים)")
      .nullable(),
    priority: z
      .enum(["low", "medium", "high"], { error: "יש לבחור עדיפות: נמוכה, בינונית או גבוהה" })
      .nullable(),
    clarificationQuestions: z
      .array(
        z
          .string({ error: "כל שאלת הבהרה חייבת להיות טקסט" })
          .trim()
          .min(1, "יש למלא את כל שאלות ההבהרה או למחוק שאלה ריקה")
          .max(500, "שאלת הבהרה ארוכה מדי: כל שאלה עד 500 תווים"),
        { error: "שאלות ההבהרה חייבות להיות רשימה" },
      )
      .max(20, "יותר מדי שאלות הבהרה (עד 20)"),
    managerNotes: z.string({ error: "ההערות חייבות להיות טקסט" }).max(4000, "ההערות ארוכות מדי"),
    projectId: projectName("הפרויקט"),
  }, BODY_ERROR)
  .partial();

export const assignSchema = z.object({
  assigneeId: z.string({ error: "יש לבחור עובד" }).min(1, "יש לבחור עובד"),
}, BODY_ERROR);

export const chatSchema = z.object({
  message: z
    .string({ error: "יש להזין הודעה" })
    .trim()
    .min(1, "יש להזין הודעה")
    .max(2000, "ההודעה ארוכה מדי (עד 2000 תווים)"),
}, BODY_ERROR);

export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new AppError(400, r.error.issues[0]?.message ?? "קלט לא תקין");
  return r.data;
}

// ---------- knowledge base ----------

/** The knowledge base must never break the core workflow. */
async function safeIndex(): Promise<KnowledgeIndex | null> {
  try {
    return await getKnowledgeIndex();
  } catch (err) {
    console.error("[knowledge] index unavailable:", err);
    return null;
  }
}

function validProject(index: KnowledgeIndex | null, project: string | null | undefined): string | null {
  if (!project) return null;
  if (!index || !listProjects(index).some((p) => p.name === project)) {
    throw new AppError(400, "הפרויקט שנבחר לא קיים במאגר המידע");
  }
  return project;
}

export async function getKnowledgeOverview(user: User | null) {
  requireRole(user, "manager");
  const index = await getKnowledgeIndex();
  return {
    isSample: index.isSample,
    projects: listProjects(index),
    docs: index.docs,
    skippedCount: index.skipped.length,
  };
}

/** Project names for the task form (available to managers only). */
export async function getKnowledgeProjects(user: User | null) {
  requireRole(user, "manager");
  const index = await safeIndex();
  return { isSample: index?.isSample ?? false, projects: index ? listProjects(index) : [] };
}

export const knowledgeSearchSchema = z.object({
  q: z.string().trim().min(2, "יש להזין לפחות 2 תווים לחיפוש").max(300),
  project: z.string().trim().max(200).nullable().optional(),
});

export async function searchKnowledgeBase(user: User | null, input: unknown): Promise<KnowledgeHit[]> {
  requireRole(user, "manager");
  const { q, project } = parse(knowledgeSearchSchema, input);
  const index = await getKnowledgeIndex();
  return searchKnowledge(index, q, { project: validProject(index, project), limit: 8 });
}

// ---------- tasks ----------

export async function createTask(
  user: User | null,
  input: unknown,
): Promise<{ task: Task; warning?: string }> {
  const manager = requireRole(user, "manager");
  const { description, project } = parse(createTaskSchema, input);
  requireAiBudget(manager);
  const index = await safeIndex();
  const projectId =
    project === undefined ? (index ? detectProject(index, description) : null) : validProject(index, project);
  const hits = index ? searchKnowledge(index, description, { project: projectId, limit: 5 }) : [];
  const analysis = await analyzeTask(description, hits, projectId);
  const t = now();
  const task: Task = {
    id: randomUUID(),
    managerId: manager.id,
    assigneeId: null,
    rawDescription: description,
    ...analysis.value,
    managerNotes: "",
    status: "draft",
    aiSource: analysis.source,
    projectId,
    knowledgeSources: toSources(hits),
    createdAt: t,
    updatedAt: t,
    assignedAt: null,
    completedAt: null,
  };
  await mutate((db) => {
    db.tasks.push(task);
  });
  return { task, warning: analysis.warning };
}

export async function listTasks(user: User | null): Promise<Task[] | EmployeeTaskView[]> {
  if (!user) throw new AppError(401, "יש להתחבר כדי להמשיך");
  return read((db) => {
    const sorted = [...db.tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (user.role === "manager") return sorted.filter((t) => t.managerId === user.id);
    return sorted
      .filter((t) => t.assigneeId === user.id && t.status !== "draft")
      .map(toEmployeeView);
  });
}

function findForUser(tasks: Task[], user: User, id: string): Task {
  const task = tasks.find((t) => t.id === id);
  const allowed =
    task &&
    (user.role === "manager"
      ? task.managerId === user.id
      : task.assigneeId === user.id && task.status !== "draft");
  if (!task || !allowed) throw new AppError(404, "המשימה לא נמצאה");
  return task;
}

export async function getTask(user: User | null, id: string): Promise<Task | EmployeeTaskView> {
  if (!user) throw new AppError(401, "יש להתחבר כדי להמשיך");
  return read((db) => {
    const task = findForUser(db.tasks, user, id);
    return user.role === "manager" ? task : toEmployeeView(task);
  });
}

export async function updateTask(user: User | null, id: string, input: unknown): Promise<Task> {
  const manager = requireRole(user, "manager");
  const patch = parse(updateTaskSchema, input);
  if (patch.projectId !== undefined) patch.projectId = validProject(await safeIndex(), patch.projectId);
  return mutate((db) => {
    const task = findForUser(db.tasks, manager, id);
    if (task.status === "completed") throw new AppError(409, "לא ניתן לערוך משימה שהושלמה");
    Object.assign(task, patch, { updatedAt: now() });
    return task;
  });
}

export async function assignTask(user: User | null, id: string, input: unknown): Promise<Task> {
  const manager = requireRole(user, "manager");
  const { assigneeId } = parse(assignSchema, input);
  const employee = getUser(assigneeId);
  if (!employee || employee.role !== "employee") throw new AppError(400, "העובד שנבחר אינו קיים");
  return mutate((db) => {
    const task = findForUser(db.tasks, manager, id);
    if (task.status === "completed") throw new AppError(409, "המשימה כבר הושלמה");
    const t = now();
    task.assigneeId = employee.id;
    task.status = "assigned";
    task.assignedAt = t;
    task.updatedAt = t;
    return task;
  });
}

/**
 * Mark a task complete. Idempotent: the status change and the single
 * "בוצע!" notification happen in one atomic mutation, and a repeated call
 * returns the existing state without creating another notification.
 */
export async function completeTask(
  user: User | null,
  id: string,
): Promise<{ task: EmployeeTaskView; alreadyCompleted: boolean }> {
  const employee = requireRole(user, "employee");
  return mutate((db) => {
    const task = findForUser(db.tasks, employee, id);
    if (task.status === "completed") return { task: toEmployeeView(task), alreadyCompleted: true };
    const t = now();
    task.status = "completed";
    task.completedAt = t;
    task.updatedAt = t;
    const exists = db.notifications.some(
      (n) => n.taskId === task.id && n.type === "task_completed",
    );
    if (!exists) {
      db.notifications.push({
        id: randomUUID(),
        userId: task.managerId,
        taskId: task.id,
        type: "task_completed",
        message: COMPLETION_MESSAGE,
        read: false,
        createdAt: t,
      });
    }
    return { task: toEmployeeView(task), alreadyCompleted: false };
  });
}

// ---------- chat ----------

/**
 * The messages of this user's own conversation on a task (R-15): the manager
 * channel, or the employee channel of this employee only. A message stored
 * before employeeId existed belongs to its author if it is the employee's
 * question, and an assistant reply belongs to the author of the employee
 * question just before it. One that cannot be attributed is shown to no one.
 */
function conversationOf(messages: ChatMessage[], user: User, taskId: string): ChatMessage[] {
  const channel: ChatChannel = user.role;
  let lastAuthor: string | null = null;
  return messages
    .filter((m) => {
      if (m.taskId !== taskId || m.channel !== channel) return false;
      if (channel === "manager") return true;
      if (m.sender === "user") lastAuthor = m.authorId;
      const owner = m.employeeId !== undefined ? m.employeeId : lastAuthor;
      return owner === user.id;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listMessages(user: User | null, taskId: string): Promise<ChatMessage[]> {
  if (!user) throw new AppError(401, "יש להתחבר כדי להמשיך");
  return read((db) => {
    findForUser(db.tasks, user, taskId);
    return conversationOf(db.messages, user, taskId);
  });
}

export async function sendMessage(
  user: User | null,
  taskId: string,
  input: unknown,
): Promise<{ userMessage: ChatMessage; reply: ChatMessage; warning?: string }> {
  if (!user) throw new AppError(401, "יש להתחבר כדי להמשיך");
  const { message } = parse(chatSchema, input);
  const channel: ChatChannel = user.role;

  const { task, history } = await read((db) => ({
    task: findForUser(db.tasks, user, taskId),
    history: conversationOf(db.messages, user, taskId),
  }));

  requireAiBudget(user);
  const context: ChatContextTask =
    channel === "manager" ? task : (toEmployeeView(task) as ChatContextTask);

  const userMessage: ChatMessage = {
    id: randomUUID(),
    taskId,
    channel,
    sender: "user",
    authorId: user.id,
    employeeId: channel === "employee" ? user.id : null,
    content: message,
    source: null,
    createdAt: now(),
  };
  await mutate((db) => {
    db.messages.push(userMessage);
  });

  const index = await safeIndex();
  // The question itself drives the search; the task title is only a fallback.
  let hits: KnowledgeHit[] = [];
  if (index) {
    hits = searchKnowledge(index, message, { project: task.projectId, limit: 4 });
    if (!hits.length) {
      hits = searchKnowledge(index, `${message} ${task.title}`, { project: task.projectId, limit: 4 });
    }
  }
  const ai = await chatReply(channel, context, history, message, hits, task.projectId);
  const reply: ChatMessage = {
    id: randomUUID(),
    taskId,
    channel,
    sender: "assistant",
    authorId: null,
    employeeId: channel === "employee" ? user.id : null,
    content: ai.value,
    source: ai.source,
    sources: ai.usedKnowledge === false ? [] : toSources(hits),
    createdAt: now(),
  };
  await mutate((db) => {
    db.messages.push(reply);
  });
  return { userMessage, reply, warning: ai.warning };
}

// ---------- notifications ----------

export async function listNotifications(user: User | null): Promise<Notification[]> {
  const manager = requireRole(user, "manager");
  return read((db) =>
    db.notifications
      .filter((n) => n.userId === manager.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function markNotificationsRead(user: User | null, ids?: string[]): Promise<number> {
  const manager = requireRole(user, "manager");
  return mutate((db) => {
    let count = 0;
    for (const n of db.notifications) {
      if (n.userId === manager.id && !n.read && (!ids || ids.includes(n.id))) {
        n.read = true;
        count++;
      }
    }
    return count;
  });
}
