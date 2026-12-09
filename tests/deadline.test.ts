import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTask } from "@/lib/services";
import { getUser } from "@/lib/users";

const manager = getUser("m1");
const root = mkdtempSync(path.join(tmpdir(), "mesima8-deadline-"));
let n = 0;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY; // force deterministic demo mode
  process.env.DATA_DIR = path.join(root, `run-${n++}`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const ASK_DEADLINE = "האם יש מועד יעד להשלמת המשימה?";

describe("QA-004 / R-06: text that is not a time is not a deadline", () => {
  it('"by email" is not a deadline, and the manager is asked for one', async () => {
    const { task } = await createTask(manager, {
      description: "Send the quarterly sales report to the client by email",
    });
    expect(task.deadline).toBeNull();
    expect(task.clarificationQuestions).toContain(ASK_DEADLINE);
  });

  it('a price ("עד 10.5 שקלים") is not a deadline', async () => {
    const { task } = await createTask(manager, {
      description: "להכין טבלה של כל המוצרים שמחירם עד 10.5 שקלים",
    });
    expect(task.deadline).toBeNull();
    expect(task.clarificationQuestions).toContain(ASK_DEADLINE);
  });

  it("real deadlines are still kept exactly as written", async () => {
    const cases: Array<[string, string]> = [
      ["להכין דוח מכירות רבעוני עד מחר", "עד מחר"],
      ["להכין דוח מכירות רבעוני עד יום חמישי", "עד יום חמישי"],
      ["להכין מצגת ללקוח עד 15.3 בבקשה", "עד 15.3"],
      ["Send the quarterly sales report to the client by Friday", "by Friday"],
    ];
    for (const [description, deadline] of cases) {
      const { task } = await createTask(manager, { description });
      expect(task.deadline).toBe(deadline);
    }
  });
});
