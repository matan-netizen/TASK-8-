import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { AppError, assignTask, createTask, sendMessage, updateTask } from "@/lib/services";
import { getUser } from "@/lib/users";

// QA-008 / U-02: every 400 from the task routes is a Hebrew sentence that says
// what to fix. No English zod defaults ("Too big: expected string ...").

const manager = getUser("m1");
const root = mkdtempSync(path.join(tmpdir(), "mesima8-validation-"));
let n = 0;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  process.env.DATA_DIR = path.join(root, `run-${n++}`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function rejection(p: Promise<unknown>): Promise<AppError> {
  try {
    await p;
  } catch (e) {
    return e as AppError;
  }
  throw new Error("expected a rejection");
}

function expectHebrew400(err: AppError) {
  expect(err.status).toBe(400);
  expect(err.message).toMatch(/[֐-׿]/);
  expect(err.message).not.toMatch(/[A-Za-z]/);
}

const long = (len: number) => "א".repeat(len);

describe("QA-008: Hebrew validation messages on the task routes", () => {
  it("a step longer than 500 characters says so in Hebrew, with the limit", async () => {
    const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
    const err = await rejection(updateTask(manager, task.id, { steps: [long(501)] }));
    expectHebrew400(err);
    expect(err.message).toContain("שלב");
    expect(err.message).toContain("500");
  });

  it("a clarification question longer than 500 characters says so in Hebrew, with the limit", async () => {
    const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
    const err = await rejection(updateTask(manager, task.id, { clarificationQuestions: [long(501)] }));
    expectHebrew400(err);
    expect(err.message).toContain("שאל");
    expect(err.message).toContain("500");
  });

  it("the limits themselves are unchanged (500 per step is still allowed)", async () => {
    const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
    const saved = await updateTask(manager, task.id, {
      steps: [long(500)],
      clarificationQuestions: [long(500)],
    });
    expect(saved.steps).toEqual([long(500)]);
  });

  const badPatches: Record<string, unknown>[] = [
    { title: null },
    { title: 5 },
    { objective: null },
    { instructions: [] },
    { deliverable: {} },
    { steps: "x" },
    { steps: [""] },
    { steps: [3] },
    { clarificationQuestions: "x" },
    { clarificationQuestions: [" "] },
    { clarificationQuestions: Array(21).fill("שאלה") },
    { managerNotes: null },
    { deadline: 5 },
    { deadline: long(101) },
    { priority: "urgent" },
    { projectId: 5 },
    { projectId: long(201) },
  ];

  it.each(badPatches.map((p) => [JSON.stringify(p).slice(0, 60), p]))(
    "PATCH %s -> 400 in Hebrew",
    async (_label, patch) => {
      const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
      expectHebrew400(await rejection(updateTask(manager, task.id, patch)));
    },
  );

  it.each([[null], ["x"], [5], [[]]])("PATCH body %j -> 400 in Hebrew", async (body) => {
    const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
    expectHebrew400(await rejection(updateTask(manager, task.id, body)));
  });

  it("create, assign and chat reject bad bodies in Hebrew", async () => {
    expectHebrew400(await rejection(createTask(manager, null)));
    expectHebrew400(await rejection(createTask(manager, { description: "משימה כלשהי", project: 5 })));
    expectHebrew400(
      await rejection(createTask(manager, { description: "משימה כלשהי", project: long(201) })),
    );
    const { task } = await createTask(manager, { description: "להכין מצגת ללקוח חדש" });
    expectHebrew400(await rejection(assignTask(manager, task.id, null)));
    expectHebrew400(await rejection(sendMessage(manager, task.id, null)));
  });
});
