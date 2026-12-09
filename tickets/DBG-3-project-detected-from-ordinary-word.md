id: DBG-3
title: זיהוי אוטומטי של פרויקט רק כשהבקשה מזכירה חלק שלם משם הפרויקט
rule: R-06 / R-14 spirit ("the AI does not invent"), F-2.3 in agile/backlog.md
severity: high
agent_ready: yes
status: open
triage: approved · Ready · 2026-12-09
source: Debug Lab, case 3 (debug/case-3-wrong-client.md)

## Why (one sentence)
משימה שלא קשורה ללקוח מקבלת את הבריף ואת תוכנית התוכן של לקוח אחר, ה-AI כותב אותה "בביטחון" לפי הלקוח הלא נכון, והצ'אט של העובד ממשיך לחפש רק בתיקייה של אותו לקוח.

## What happens
`detectProject` (src/lib/knowledge.ts) בוחר פרויקט אם **מילה אחת כלשהי** משם התיקייה מופיעה בבקשה. "לדוגמה" (מתוך "פרויקט לדוגמה - מגדל הגפן"), "חדש" או "קפה" מספיקים.

## Evidence
`npx tsx evals/project-detection.mts`: **11 of 16** (N1, N2, N8, N9 wrong; N3 and N7 pass only because two projects matched at once).
AI trace (AI_TRACE=1) for "תכתוב פוסט לפייסבוק על המבצע של החנות, לדוגמה עם תמונה של המוצר": `projectId: "פרויקט לדוגמה - מגדל הגפן"`, and the prompt carries `<document title="תוכנית תוכן" project="פרויקט לדוגמה - מגדל הגפן">`.

## Change (from the outside)
A project is detected only when the request names one whole part of the folder name: folder names are split on " - " (e.g. "קמפיין חורף" | "מאסטוב"), and every meaningful word of that part must appear (Hebrew prefixes ו/ה/ב/ל/מ/ש/כ allowed). A part made only of generic words ("פרויקט", "לדוגמה", "דוגמה") never counts. Exactly one matching project, as today, or none.

## Done when
- `npx tsx evals/project-detection.mts` passes at least 15 of 16, with P1–P7 all passing (no named project may be lost).
- A test in tests/ shows "...לדוגמה עם תמונה של המוצר" → no project, and "...של מגדל הגפן" → the project.
- `npm test`, `npm run eval` (100%) pass.

## Do not change
- The manager's explicit project choice (it bypasses detection).
- Search scoring (`searchKnowledge`).

## Stop and ask
Case N8 ("לבנות אתר חדש ללקוח" vs folder "אתר חדש - בית הקפה של רונית") may still match, because "אתר חדש" is a whole part of the name. Fixing it needs a naming convention ("<what> - <client>": only the client part counts). That is the owner's decision, not yours. Leave it failing and say so.
