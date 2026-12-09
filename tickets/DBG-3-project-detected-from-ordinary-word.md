id: DBG-3
title: זיהוי אוטומטי של פרויקט רק כשהבקשה מזכירה חלק שלם משם הפרויקט
rule: R-06 / R-14 spirit ("the AI does not invent"), F-2.3 in agile/backlog.md
severity: high
agent_ready: yes
status: closed (done)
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

## Fix report
status: fixed-needs-review
Root cause:   detectProject accepted a project when ANY single word of the folder name appeared in the request, and only "פרויקט" was ignored. So ordinary words in a folder name ("לדוגמה", "חדש", "קפה") were treated as naming the client.
Changed:      src/lib/knowledge.ts:299-320 (detectProject). Before: `nameTokens.some((t) => tokens.has(t))` over all name words except "פרויקט"/"פרוייקט". After: the folder name is split on " - " (also – and —); a project matches only if, for at least one part, EVERY meaningful word of that part appears in the request (tokenize() handles the Hebrew prefixes ו/ה/ב/ל/מ/ש/כ). Generic words "פרויקט", "פרוייקט", "לדוגמה", "דוגמה" are dropped from parts, so a part made only of them never counts. Still "exactly one match, or null". This is candidate B from debug/checks/case3-compare-fixes.mts.
Test added:   tests/knowledge.test.ts "DBG-3: detects a project only when a whole part of its name is named, not from one ordinary word" (builds the three eval folders; "...לדוגמה עם תמונה של המוצר" -> null, "...של מגדל הגפן" -> the project, "תזמין קפה..." -> null, "מאסטוב ביקשו..." -> מאסטוב). It failed first: `AssertionError: expected 'פרויקט לדוגמה - מגדל הגפן' to be null`
Proof:        `npx tsx evals/project-detection.mts`: before 11 of 16, now **15 of 16**; P1-P7 all pass (P2 was failing before and now passes); only N8 fails.
              `npx vitest run`: 5 files, 45 of 45 passed. `npx tsx evals/run.mts`: 14/14 cases, 58/58 checks (100%); evals/results/latest-demo.md restored with git checkout. `npx eslint src tests evals`: clean.
              `npx tsc --noEmit` (after `npx next typegen`): no errors in src/ or tests/; 2 errors remain in debug/checks/case3-compare-fixes.mts (TS5097, imports ending in .ts/.mts). That file is unchanged by this fix; the errors exist on the branch before it.
Not changed:  N8 ("לבנות אתר חדש ללקוח" still picks "אתר חדש - בית הקפה של רונית", because "אתר חדש" is a whole part of the name). Fixing it means only the client part counts (candidate C), which needs a folder naming convention. That is the owner's decision; left failing as the ticket says.
              The manager's explicit project choice and searchKnowledge scoring: untouched. The tsc errors in debug/checks/case3-compare-fixes.mts: outside this ticket, left alone. qa/business-rules.md: untouched.


## Review (person)
reviewer: Claude for the owner · merged into task13-agile-qa-debug (see merge 'DBG-3')
Read the 10 lines. Same rule as candidate B in debug/checks/case3-compare-fixes.mts. Eval 15/16 confirmed on the merged branch. N8 stays failing until the owner answers questions-for-owner #12.
status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. Checked by a person on a clean build: debug/evidence/final-browser-checks.txt.
