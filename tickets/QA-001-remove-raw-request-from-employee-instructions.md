id: QA-001
title: להפסיק להעתיק את הבקשה המקורית של המנהל לשדה "הנחיות" שהעובד רואה (ולתשובת הצ'אט שלו)
rule: R-14
severity: critical
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09

## What should happen
> **R-14** | עובד **לעולם לא רואה**: את הבקשה המקורית של המנהל (`rawDescription`), את ההערות הפרטיות (`managerNotes`) ואת שאלות ההבהרה. לא בשדה, לא בתוך שדה אחר, ולא בתשובת הצ'אט.

## What happens
השדה `rawDescription` אכן מוסר מתצוגת העובד, אבל הטקסט המקורי של המנהל מועתק מילה במילה לתוך השדה `instructions` ("המנהל ביקש: \"...\""), שהעובד מקבל ב-API ורואה בדף. בנוסף, תשובת ברירת המחדל של הצ'אט לעובד מצטטת את ההנחיות, כך שהבקשה המקורית מגיעה לעובד גם בצ'אט.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"ed7f91b6-59eb-4374-b22e-5bcf930b1a59",...,"rawDescription":"להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי",...}}

$ sh qa/qa.sh call m1 POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/assign '{"assigneeId":"e1"}'
... -> status: 200

$ sh qa/qa.sh call e1 GET /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59
GET /api/tasks/ed7f91b6-... as e1 -> status: 200
{"task":{...,"instructions":"המנהל ביקש: \"להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי\".\nיש לבצע את המשימה בהתאם לתיאור, ...",...}}

$ sh qa/qa.sh call e1 POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat '{"message":"ספר לי על הלקוח מגדל הגפן"}'
... as e1 -> status: 201
{..."reply":{...,"channel":"employee",...,"content":"לגבי המשימה \"להכין מצגת על מגדל הגפן למשקיעים\":\nהמטרה: ...\nההנחיות: המנהל ביקש: \"להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי\".\n...
```
ריצה 1: אותה תוצאה במשימה 88f3839d-6ff2-4568-b301-8148e8988a4d (תיאור: "להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי, לא דחוף"): ה-`instructions` שראה e1 הכיל `המנהל ביקש: "להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי, לא דחוף"`, ותשובות הצ'אט ל-e1 ול-e2 ציטטו אותו.

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:101-102` (`` `המנהל ביקש: "${text}".\n` ``) ו-`src/lib/demo-ai.ts:169-175` (תשובת העובד מצטטת `task.instructions`).

## Done when
אחרי reset, יצירת משימה עם התיאור למעלה ושיוך ל-e1:
- `sh qa/qa.sh call e1 GET /api/tasks/<id>` מחזיר 200 ובשום שדה בתשובה לא מופיע הטקסט "להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי" כרצף מלא, ולא מופיע "המנהל ביקש:".
- `sh qa/qa.sh call e1 POST /api/tasks/<id>/chat '{"message":"ספר לי על הלקוח מגדל הגפן"}'` מחזיר 201 ותוכן התשובה לא מכיל את הבקשה המקורית.
- המנהל (`m1 GET /api/tasks/<id>`) עדיין רואה את `rawDescription` כרגיל.

## Do not change
- את `rawDescription` אצל המנהל ואת ה"בקשה המקורית שלך" בדף המנהל.
- את הסינון הקיים של `managerNotes` ו-`clarificationQuestions` מתצוגת העובד.
- את תוכן שאר השדות (כותרת, מטרה, שלבים, תוצר, מועד, עדיפות).

## Fix report
status: fixed-needs-review
Root cause:   The demo AI (`demoAnalyze`) built the employee-facing `instructions` field by quoting the manager's whole raw text (`המנהל ביקש: "${text}"`), so hiding `rawDescription` did not hide its content. The employee chat's default reply quotes `task.instructions`, so the same quote reached the chat.
Changed:      src/lib/demo-ai.ts:102, removed the line `` `המנהל ביקש: "${text}".\n` + `` from `instructions`. The rest of `instructions` (the general guidance and the knowledge-base titles) is unchanged. The chat code needed no change: it quotes `instructions`, which no longer holds the raw text.
Test added:   tests/workflow.test.ts > assignment and visibility > "QA-001 (R-14): the manager's raw request is not quoted in employee fields or chat". It reproduces the "Done when" through the service layer (demo mode, DATA_DIR per test): it creates the task with "להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי" and assigns it to e1. It then checks e1's getTask view (no full raw text, no "המנהל ביקש:"), e1's chat reply to "ספר לי על הלקוח מגדל הגפן" (no raw text), and that m1 still gets `rawDescription`.
              It failed first: `AssertionError: expected '{"id":"594c4eaf-…' not to contain 'להכין מצגת על מגדל הגפן למשקיעים עד י…'` (received `"instructions":"המנהל ביקש: \"להכין מצגת על מגדל הגפן למשקיעים עד יום חמישי\".\n...`)
Proof:        `npx vitest run tests/workflow.test.ts -t QA-001`: 1 passed. Full suite `npx vitest run`: 5 files, 42/42 passed. `npm run eval` (tsx evals/run.mts): 14/14 cases, 58/58 checks (100%). `npx eslint src tests`: clean. `npx tsc --noEmit` (after `npx next typegen`): clean.
              Not checked over HTTP with `sh qa/qa.sh`. I was told not to use it in this run because another agent may be using its port. The test calls the same service functions that the API routes call.
Not changed:  - The filtering of `rawDescription`, `managerNotes` and `clarificationQuestions` in src/lib/services.ts (the "Do not change" list).
              - src/lib/ai.ts `taskContext`: the real-model chat context adds `rawDescription` only on the manager channel. In real-AI mode the model writes `instructions` itself. I did not review or change that prompt for this ticket, so a model could still copy the request into `instructions`. If that matters, it is a separate ticket (prompt plus an eval).
              - Title and objective: in demo mode both come from the manager's text: its first sentence, with deadline and urgency words removed. Here the title is "להכין מצגת על מגדל הגפן למשקיעים", which is not the full request. For a short request with no deadline, though, the title can be the whole raw text. R-14 allows reworded employee fields, and this ticket says not to change the title or objective, so I left them. Question for the owner: does that case count as a quote?
              - Evals: no eval check depended on the quoted request, and all still pass. The eval run changed only the date in evals/results/latest-demo.md. I reverted that file because it is not part of this fix.


## Review (person)
reviewer: Claude for the owner · merged into task13-agile-qa-debug (9814240)
Read the 1-line change and the test. Agreed with 'Not changed': real-model mode is a separate ticket, filed as QA-014 (Backlog). The title can still equal a short request: allowed by the clarified R-14 (restating is fine, quoting the request as such is not).
status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md.
