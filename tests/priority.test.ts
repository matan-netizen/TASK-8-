import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTask } from "@/lib/services";
import { getUser } from "@/lib/users";

const manager = getUser("m1");
const root = mkdtempSync(path.join(tmpdir(), "mesima8-priority-"));
let n = 0;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY; // force deterministic demo mode
  process.env.DATA_DIR = path.join(root, `run-${n++}`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("QA-005 / R-07: a negation of urgency is low, never high", () => {
  it('"לא ממש דחוף" and "לא כל כך דחוף" are low', async () => {
    for (const description of [
      "להכין דוח מכירות רבעוני עד מחר, לא ממש דחוף",
      "להכין דוח מכירות רבעוני עד מחר, לא כל כך דחוף",
    ]) {
      const { task } = await createTask(manager, { description });
      expect(task.priority).toBe("low");
    }
  });

  it("the other priorities are unchanged", async () => {
    const cases: Array<[string, string | null]> = [
      ["להכין דוח מכירות רבעוני עד מחר, דחוף", "high"],
      ["להכין דוח מכירות רבעוני עד מחר, לא דחוף", "low"],
      ["להכין דוח מכירות רבעוני עד מחר, כשיש זמן", "low"],
      ["להכין דוח מכירות רבעוני עד מחר, עדיפות בינונית", "medium"],
      ["להכין דוח מכירות רבעוני עד מחר", null],
    ];
    for (const [description, priority] of cases) {
      const { task } = await createTask(manager, { description });
      expect(task.priority).toBe(priority);
    }
  });
});
