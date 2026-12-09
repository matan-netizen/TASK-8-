/**
 * Debug Lab, case 3: two (three) candidate fixes for project detection,
 * measured on the same eval set before choosing one. Change one thing at a
 * time, and run all the questions.
 *   npx tsx debug/checks/case3-compare-fixes.mts
 * A: ignore generic words ("לדוגמה", "פרויקט") and keep "any one word matches".
 * B: one whole part of the folder name ("<what> - <client>") must be named.
 * C: like B, but only the LAST part (the client) counts. Needs a naming
 *    convention for Drive folders: the owner's decision.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "fs"; import { tmpdir } from "os"; import path from "path";
import { getKnowledgeIndex, listProjects, tokenize, GENERAL_PROJECT } from "../../src/lib/knowledge.ts";
import { PROJECT_CASES } from "../../evals/project-detection.mts";
const FOLDERS = ["פרויקט לדוגמה - מגדל הגפן", "קמפיין חורף - מאסטוב", "אתר חדש - בית הקפה של רונית"];
const dir = mkdtempSync(path.join(tmpdir(), "kb-v-")); for (const f of FOLDERS) { mkdirSync(path.join(dir, f)); writeFileSync(path.join(dir, f, "b.md"), "x y z"); }
process.env.KNOWLEDGE_DIR = dir; const idx = await getKnowledgeIndex();
const names = listProjects(idx).map(p=>p.name).filter(n=>n!==GENERAL_PROJECT);
const GENERIC = new Set(["פרויקט","פרוייקט","לדוגמה","דוגמה"]);
// A: today's rule + generic words ignored
const A = (t: string) => { const T=new Set(tokenize(t)); const m=names.filter(n=>{const nt=tokenize(n).filter(x=>!GENERIC.has(x)); return nt.some(x=>T.has(x));}); return m.length===1?m[0]:null; };
// B: one whole part of the name ("<what> - <client>") must be named: every word of that part appears
const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
const B = (t: string) => { const T=new Set(tokenize(t)); const m=names.filter(n=> n.split(/\s+[-–—]\s+/).some(part=>{ const ws=words(part).filter(w=>tokenize(w).length>0 && !GENERIC.has(w)); return ws.length>0 && ws.every(w=>tokenize(w).some(v=>T.has(v))); })); return m.length===1?m[0]:null; };
// C: only the last part of the name (after " - ") counts
const C = (t: string) => { const T=new Set(tokenize(t)); const m=names.filter(n=>{ const parts=n.split(/\s+[-–—]\s+/); const part=parts[parts.length-1]; const ws=words(part).filter(w=>tokenize(w).length>0 && !GENERIC.has(w)); return ws.length>0 && ws.every(w=>tokenize(w).some(v=>T.has(v))); }); return m.length===1?m[0]:null; };
for (const [name,f] of [["A",A],["B",B],["C",C]] as const) { let p=0; const fails:string[]=[]; for (const c of PROJECT_CASES){ const g=f(c.text); if(g===c.expect)p++; else fails.push(`${c.id}:${g}`);} console.log(name, p, "/", PROJECT_CASES.length, fails.join(" ; ")); }
