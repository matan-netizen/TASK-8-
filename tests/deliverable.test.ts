import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTask } from "@/lib/services";
import { getUser } from "@/lib/users";

const manager = getUser("m1");
const root = mkdtempSync(path.join(tmpdir(), "mesima8-deliverable-"));
let n = 0;
const ASK_DELIVERABLE = "מה התוצר המצופה בסיום המשימה (למשל דוח, מצגת, מייל)?";

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY; // force deterministic demo mode
  process.env.DATA_DIR = path.join(root, `run-${n++}`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("QA-006 / R-08: a deliverable keyword counts only as a whole word", () => {
  it("a word that only contains a keyword (playlist, explanation, reporter) is not a deliverable", async () => {
    for (const description of [
      "לבדוק עם הספק את ה-playlist של האירוע עד יום שני",
      "לבדוק עם הספק את ה-explanation של האירוע עד יום שני",
      "לבדוק עם הספק את ה-reporter של האירוע עד יום שני",
    ]) {
      const { task } = await createTask(manager, { description });
      expect(task.deliverable).toMatch(/^לא צוין תוצר מוגדר/);
      expect(task.clarificationQuestions).toContain(ASK_DELIVERABLE);
    }
  });

  it("a written deliverable is still detected, in English and in Hebrew with prefixes", async () => {
    const cases: Array<[string, string]> = [
      ["להכין list של ספקים לאירוע עד יום שני", "רשימה מסודרת"],
      ["להכין report מכירות רבעוני עד מחר", "דוח"],
      ["לשלוח email ללקוחות על האירוע עד מחר", "מייל"],
      ["להכין plan עבודה לרבעון הבא עד יום שני", "תוכנית עבודה כתובה"],
      ["להכין reports מכירות לרבעון עד מחר", "דוח"],
      ["להכין lists של ספקים לאירוע עד יום שני", "רשימה מסודרת"],
      ["להכין plans עבודה לרבעון הבא עד יום שני", "תוכנית עבודה כתובה"],
      ["לשלוח emails ללקוחות על האירוע עד מחר", "מייל"],
      ["לסדר documents של הספקים לאירוע עד מחר", "מסמך"],
      ["לכתוב summaries של הפגישות עם הספקים עד מחר", "סיכום כתוב"],
      ["לעדכן spreadsheets של המלאי בחנות עד מחר", "טבלה / גיליון נתונים"],
      ["להכין דוח מכירות רבעוני עד מחר", "דוח"],
      ["לעדכן את הדוח של המכירות עד מחר", "דוח"],
      ["להוסיף שקף למצגת של ההנהלה עד מחר", "מצגת"],
      ["לבדוק נתונים בטבלה של המלאי עד מחר", "טבלה / גיליון נתונים"],
      ["ולשלוח מייל ללקוחות על השינוי עד מחר", "מייל"],
    ];
    for (const [description, label] of cases) {
      const { task } = await createTask(manager, { description });
      expect(task.deliverable).toBe(`${label}, בהתאם לבקשת המנהל`);
      expect(task.clarificationQuestions).not.toContain(ASK_DELIVERABLE);
    }
  });

  it("the deadline and short-description questions are unchanged", async () => {
    const { task: short } = await createTask(manager, { description: "דוח עד מחר" });
    expect(short.clarificationQuestions).toEqual(["התיאור קצר מאוד — אפשר לפרט מה בדיוק נדרש?"]);
    const { task: noDeadline } = await createTask(manager, { description: "להכין דוח מכירות רבעוני" });
    expect(noDeadline.clarificationQuestions).toEqual(["האם יש מועד יעד להשלמת המשימה?"]);
  });
});
