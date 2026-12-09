/**
 * Debug Lab, case 3: a fixed set of requests with a known right answer for
 * "which client project does this task belong to?". One request proves
 * nothing; the whole set is run after every change.
 *
 *   npx tsx evals/project-detection.mts
 *
 * Runs on a temporary knowledge base with three fictional client folders,
 * named the way real Drive folders are named ("<what> - <client>").
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { detectProject, getKnowledgeIndex } from "../src/lib/knowledge";

const FOLDERS = ["פרויקט לדוגמה - מגדל הגפן", "קמפיין חורף - מאסטוב", "אתר חדש - בית הקפה של רונית"];

const MIGDAL = "פרויקט לדוגמה - מגדל הגפן";

export const PROJECT_CASES: { id: string; text: string; expect: string | null }[] = [
  // The project is named: it must be found.
  { id: "P1", text: "תכין 2 הודעות לקבוצה החיצונית של מגדל הגפן", expect: MIGDAL },
  { id: "P2", text: "פוסט חדש למגדל הגפן לקראת החג", expect: MIGDAL },
  { id: "P3", text: "לעדכן את תוכנית התוכן של מגדל הגפן לחודש הבא", expect: MIGDAL },
  { id: "P4", text: "מה עם הבריף של המגדל הגפן? צריך לסכם אותו", expect: MIGDAL },
  { id: "P5", text: "3 מודעות לקמפיין החורף של מאסטוב", expect: "קמפיין חורף - מאסטוב" },
  { id: "P6", text: "מאסטוב ביקשו עוד סטורי", expect: "קמפיין חורף - מאסטוב" },
  { id: "P7", text: "לכתוב טקסטים לאתר של בית הקפה של רונית", expect: "אתר חדש - בית הקפה של רונית" },
  // The project is NOT named. A shared ordinary word must not pick it.
  { id: "N1", text: "תכתוב פוסט לפייסבוק על המבצע של החנות, לדוגמה עם תמונה של המוצר", expect: null },
  { id: "N2", text: "תן דוגמה לפוסט למסעדה של דני", expect: null },
  { id: "N3", text: "תכין מצגת לדוגמה ללקוח חדש", expect: null },
  { id: "N4", text: "לסדר את המחסן", expect: null },
  { id: "N5", text: "תכתוב מייל ללקוחות על שינוי שעות הפעילות, לא דחוף", expect: null },
  { id: "N6", text: "להכין פרויקט גמר במגדלור", expect: null },
  { id: "N7", text: "תכין קמפיין חדש לחנות הנעליים", expect: null },
  { id: "N8", text: "לבנות אתר חדש ללקוח", expect: null },
  { id: "N9", text: "תזמין קפה לישיבה של מחר", expect: null },
];

async function main() {
  const dir = mkdtempSync(path.join(tmpdir(), "kb-eval-"));
  for (const f of FOLDERS) {
    mkdirSync(path.join(dir, f));
    writeFileSync(path.join(dir, f, "בריף.md"), `בריף ללקוח ${f}. קהל יעד, טון וסגנון.`);
  }
  process.env.KNOWLEDGE_DIR = dir;
  const index = await getKnowledgeIndex();
  let pass = 0;
  console.log("| מקרה | בקשה | צפוי | התקבל | |\n|---|---|---|---|---|");
  for (const c of PROJECT_CASES) {
    const got = detectProject(index, c.text);
    const ok = got === c.expect;
    if (ok) pass++;
    console.log(`| ${c.id} | ${c.text} | ${c.expect ?? "—"} | ${got ?? "—"} | ${ok ? "✅" : "❌"} |`);
  }
  console.log(`\n${pass} of ${PROJECT_CASES.length} passed`);
  if (pass < PROJECT_CASES.length) process.exitCode = 1;
}

if (process.argv[1]?.endsWith("project-detection.mts")) await main();
