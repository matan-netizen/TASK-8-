id: QA-006
title: לזהות תוצר רק לפי מילה שלמה, כדי שתוצר שלא צוין יקבל שאלת הבהרה במקום ניחוש
rule: R-08
severity: medium
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09

## What should happen
> **R-08** | כשחסר מידע חיוני (מועד, תוצר, או תיאור קצר מ-4 מילים), נוספת **שאלת הבהרה** למנהל במקום ניחוש.

## What happens
המנהל לא ציין תוצר, אבל המילה "playlist" מכילה את האותיות "list", ולכן המערכת מנחשת תוצר "רשימה מסודרת" ולא מוסיפה את שאלת ההבהרה על התוצר.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"לבדוק עם הספק את ה-playlist של האירוע עד יום שני"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"10f9f692-0f2a-4d64-8be9-90172f8bab8e",...,"steps":[...,"להכין את התוצר: רשימה מסודרת",...],"deliverable":"רשימה מסודרת, בהתאם לבקשת המנהל","deadline":"עד יום שני","priority":null,"clarificationQuestions":[],...}}
```
ריצה 1: אותה בקשה → `"deliverable":"רשימה מסודרת, בהתאם לבקשת המנהל"`, `"clarificationQuestions":[]` (משימה ba85176f-f8cb-4d64-9df8-add976bdfa4d).

(המקרים התקינים: "דוח עד מחר" (3 מילים) → שאלת "התיאור קצר מאוד"; "דוח מכירות עד מחר" (4 מילים) → אין שאלה; "abc" → שלוש שאלות.)

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:36-47` — התבניות `list`, `plan`, `report` וכו' נבדקות כחלק ממילה ולא כמילה שלמה.

## Done when
אחרי reset, `sh qa/qa.sh call m1 POST /api/tasks '{"description":"לבדוק עם הספק את ה-playlist של האירוע עד יום שני"}'` מחזיר 201 עם `deliverable` שמתחיל ב"לא צוין תוצר מוגדר" ו-`clarificationQuestions` שכולל "מה התוצר המצופה בסיום המשימה (למשל דוח, מצגת, מייל)?".

## Do not change
- זיהוי תוצר כשהוא נכתב ("דוח", "מצגת", "טבלה", "מייל" וכו').
- את שאלות ההבהרה על מועד ועל תיאור קצר.

## Fix report
status: fixed-needs-review
Root cause:   The demo-mode deliverable patterns tested each keyword as a bare substring, so an English keyword inside a longer word ("list" in "playlist", "plan" in "explanation", "report" in "reporter") counted as a stated deliverable. The deliverable then looked known, so the R-08 clarification question was never added.
Changed:      src/lib/demo-ai.ts:38-46, only the Latin keywords got word boundaries: `report` -> `\breport\b`, `excel|spreadsheet` -> `\b(?:excel|spreadsheet)\b`, `email` -> `\bemail\b`, `document` -> `\bdocument\b`, `summary` -> `\bsummary\b`, `plan` -> `\bplan\b`, `list` -> `\blist\b`, `SMS` -> `\bSMS\b`. Hebrew alternatives untouched (JS `\b` does not treat Hebrew letters as word characters, so they stay substring matches and prefixes ה/ל/ב/ו still work).
Test added:   tests/deliverable.test.ts, "QA-006 / R-08: a deliverable keyword counts only as a whole word" (3 tests, through createTask in demo mode). It failed first: `AssertionError: expected 'רשימה מסודרת, בהתאם לבקשת המנהל' to match /^לא צוין תוצר מוגדר/` (Tests 1 failed | 2 passed).
Proof:        `npx vitest run tests/deliverable.test.ts` -> 3 passed. "לבדוק עם הספק את ה-playlist של האירוע עד יום שני" now gives deliverable "לא צוין תוצר מוגדר..." and the question "מה התוצר המצופה בסיום המשימה (למשל דוח, מצגת, מייל)?"; same for ה-explanation and ה-reporter. Still detected: list/report/email/plan as words, "דוח", "הדוח", "למצגת", "בטבלה", "ולשלוח מייל". Deadline and short-description questions unchanged. Full suite: `npx vitest run` 78/78 passed; `npx tsx evals/run.mts` 14/14 cases, 58/58 checks (100%); `npm run lint` clean; `npx tsc --noEmit` clean (after `npx next typegen`). The "Done when" qa.sh call was not run by the fix agent (instructed not to run qa/qa.sh); the test sends the same description through createTask. The reviewer should run it.
Not changed:  qa/business-rules.md, other tickets, evals/results (restored after the eval run). Hebrew keywords stay substring matches: a prefix-aware Hebrew whole-word pattern is a bigger change the ticket does not ask for. Side effect to note: English plurals ("reports", "lists") no longer match; the ticket asks for whole words and no test or eval used them. extractDeadline, extractPriority and the clarification texts not touched.

### Review round 2
Review (gate 2) found the plural loss above to be a regression against "Do not change": deliverables written in English plural must still count.
Test:     test 2 now also covers reports, lists, plans, emails, documents, summaries, spreadsheets. On commit 39c5527 it failed: `AssertionError: expected 'לא צוין תוצר מוגדר — יש לאשר מול המנה…' to be 'דוח, בהתאם לבקשת המנהל'` ("reports").
Changed:  src/lib/demo-ai.ts:38-44, optional plural: `\breports?\b`, `\b(?:excel|spreadsheets?)\b`, `\bemails?\b`, `\bdocuments?\b`, `\bsummar(?:y|ies)\b`, `\bplans?\b`, `\blists?\b`.
Proof:    `npx vitest run tests/deliverable.test.ts` 3/3 passed (playlist/explanation/reporter still get the question); `npx vitest run` 78/78; evals 14/14 cases, 58/58 checks; lint and tsc clean.
Note:     "summaries" was never detected, even before the first fix ("summary" is not a substring of "summaries"), so detecting it is a small new behaviour that the review asked for, not a restored one. The other six plurals were detected before the first fix and are detected again now.

## Review (person, gate 2)
- Round 1: changes requested. The whole-word fix also dropped plurals ("reports", "lists"), which the "Do not change" section protects. Sent back to the fix agent, which added a failing test first and then the fix.
- Correction from the agent, accepted: "summaries" was never detected even before, so detecting it is new behaviour and not a restore. I was wrong in the review, and that is recorded here.
- Note: in JavaScript, `\b` does not see Hebrew letters as word characters, so this fix suits English only. That is exactly why the Hebrew prefixes (הדוח, למצגת) still work.
- status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. The Done when was met. The same cause in Hebrew ("דוחה" → "דוח") is **QA-016**.
