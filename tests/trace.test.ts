import { existsSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { assignTask, createTask, sendMessage, updateTask } from "@/lib/services";
import { readTrace, traceFile } from "@/lib/trace";
import { getUser } from "@/lib/users";

/** Debug Lab, case 3: "No trace, no debugging" (debug/case-3-wrong-client.md). */

const manager = getUser("m1");
const employee = getUser("e1");
const root = mkdtempSync(path.join(tmpdir(), "mesima8-trace-"));
let n = 0;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  process.env.DATA_DIR = path.join(root, `run-${n++}`);
});
afterEach(() => delete process.env.AI_TRACE);
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("AI trace", () => {
  it("is off by default and writes nothing", async () => {
    await createTask(manager, { description: "תכין 2 הודעות לקבוצה של מגדל הגפן" });
    expect(existsSync(traceFile())).toBe(false);
  });

  it("records what the model received when creating a task", async () => {
    process.env.AI_TRACE = "1";
    await createTask(manager, { description: "תכין 2 הודעות לקבוצה של מגדל הגפן" });
    const [entry] = await readTrace();
    expect(entry.kind).toBe("analyze");
    expect(entry.source).toBe("demo");
    expect(entry.projectId).toBe("פרויקט לדוגמה - מגדל הגפן");
    expect(entry.system).toContain("השתמש רק במידע שהמנהל סיפק");
    expect(entry.messages[0].content).toContain("מגדל הגפן");
    expect(entry.messages[0].content).toContain("<knowledge>");
    expect(entry.knowledge.map((k) => k.title)).toContain("בריף לקוח");
    expect(entry.output).toMatchObject({ title: expect.any(String) });
  });

  it("records the employee chat without manager-only notes", async () => {
    process.env.AI_TRACE = "1";
    const { task } = await createTask(manager, { description: "תכין דוח מכירות עד יום חמישי" });
    await updateTask(manager, task.id, { managerNotes: "סוד: העובד בתקופת ניסיון" });
    await assignTask(manager, task.id, { assigneeId: "e1" });
    await sendMessage(employee, task.id, { message: "עד מתי צריך לסיים?" });
    const chat = (await readTrace()).find((e) => e.kind === "chat");
    expect(chat?.channel).toBe("employee");
    expect(chat?.messages.at(-1)?.content).toBe("עד מתי צריך לסיים?");
    expect(JSON.stringify(chat)).not.toContain("תקופת ניסיון");
    expect(chat?.output).toEqual(expect.stringContaining("חמישי"));
  });
});
