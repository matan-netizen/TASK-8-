id: QA-008
title: להחליף את הודעות השגיאה באנגלית ("Too big: expected string...") בהודעות בעברית שאומרות מה לתקן
rule: U-02
severity: medium
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09

## What should happen
> **U-02 · שגיאות הן משפטים** | סירוב אומר בעברית מה לא בסדר ומה לעשות. בלי "Error 400" ובלי שתיקה.

## What happens
כשמנהל שומר שלב (או שאלת הבהרה) ארוך מ-500 תווים בטופס המשימה, השרת מחזיר הודעה טכנית באנגלית, והדף מציג אותה כמו שהיא בתיבת השגיאה. הטופס לא מגביל את אורך השורה (ראו QA-009), כך שהמנהל יכול להגיע למצב הזה.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`), שלב באורך 501 תווים:
```
$ sh qa/qa.sh call m1 PATCH /api/tasks/9498d92e-51b1-4de7-b427-8d4d5db0d229 '{"steps":["<501 תווים: 0000000010…0000000500x>"]}'
PATCH /api/tasks/9498d92e-51b1-4de7-b427-8d4d5db0d229 as m1 -> status: 400
{"error":"Too big: expected string to have <=500 characters"}

$ sh qa/qa.sh call m1 PATCH /api/tasks/9498d92e-51b1-4de7-b427-8d4d5db0d229 '{"title":null}'
PATCH /api/tasks/9498d92e-51b1-4de7-b427-8d4d5db0d229 as m1 -> status: 400
{"error":"Invalid input: expected string, received null"}
```
ריצה 1 (משימה 88f3839d-...): אותה תשובה ל-`steps` באורך 501 ול-`clarificationQuestions` באורך 501: `{"error":"Too big: expected string to have <=500 characters"}`; ו-`{"title":null}` → `{"error":"Invalid input: expected string, received null"}`. גם `m1 POST /api/notifications/read '{"ids":"x"}'` → `{"error":"Invalid input: expected array, received string"}`.

הדף מציג את ההודעה כמו שהיא:
- `src/app/manager/tasks/[id]/page.tsx:141-142` — `setError((e as Error).message)`
- `src/app/manager/tasks/[id]/page.tsx:289-292` — `<ErrorBox message={error} />`
- מקור ההודעה: `src/lib/services.ts:77` ו-`src/lib/services.ts:81` (`z.string().trim().min(1).max(500)` בלי הודעה בעברית).

## Done when
אחרי reset ויצירת משימה, `sh qa/qa.sh call m1 PATCH /api/tasks/<id> '{"steps":["<501 תווים>"]}'` מחזיר `status: 400` עם `error` בעברית שאומר שהשלב ארוך מדי ומה המגבלה (למשל "כל שלב עד 500 תווים"). אותו דבר ל-`clarificationQuestions` באורך 501. אף תשובת 400 ממסלולי המשימות לא מכילה טקסט באנגלית.

## Do not change
- את המגבלות עצמן (500 לשלב, 20 שלבים, 120 לכותרת וכו').
- את ההודעות בעברית שכבר קיימות.

## Fix report
status: fixed-needs-review
Root cause:   The zod schemas in `src/lib/services.ts` gave Hebrew messages only to some checks; every check without its own message (`.max(500)` on steps/questions, type checks such as `z.string()` receiving null, `z.enum`, the object itself) fell back to zod's English default. `parse()` returns `issues[0].message` as is and the page shows it verbatim, so the English reached the manager.
Changed:      `src/lib/services.ts` only, messages only (every limit unchanged: 500 per step/question, 20 steps/questions, 120 title, 100 deadline, 200 project, ...):
              - :59-68  new `BODY_ERROR` ("גוף הבקשה לא תקין: יש לשלוח אובייקט עם השדות הנדרשים") and `projectName(label)` = string(type msg).trim().max(200, "<label> ארוך מדי (עד 200 תווים)").nullable()
              - :76-77  createTaskSchema `project: z.string().trim().max(200).nullable().optional()` -> `projectName("שם הפרויקט").optional()`; object gets `BODY_ERROR`
              - :80     shortText `z.string()` -> `z.string({ error: "השדה <label> חייב להיות טקסט" })`
              - :87-96  steps `z.array(z.string().trim().min(1).max(500))` -> same checks with "כל שלב חייב להיות טקסט" / "יש למלא את כל השלבים או למחוק שלב ריק" / "שלב ארוך מדי: כל שלב עד 500 תווים" / "השלבים חייבים להיות רשימה"; existing "יותר מדי שלבים" kept
              - :98-118 deadline, priority, clarificationQuestions ("שאלת הבהרה ארוכה מדי: כל שאלה עד 500 תווים", "יותר מדי שאלות הבהרה (עד 20)"), managerNotes type, projectId -> Hebrew messages; updateTaskSchema object gets `BODY_ERROR`
              - :123, :131 assignSchema and chatSchema objects get `BODY_ERROR`
Test added:   `tests/validation-messages.test.ts` ("QA-008: Hebrew validation messages on the task routes", 25 cases through createTask/updateTask/assignTask/sendMessage: every 400 must contain Hebrew and no Latin letter; a step/question over 500 must mention 500; exactly 500 still saves). It failed first (24 failed | 1 passed), e.g.:
              `AssertionError: expected 'Too big: expected string to have <=500 characters' to match /[֐-׿]/`
              other messages received: "Invalid input: expected string, received null", "Invalid option: expected one of "low"|"medium"|"high"", "Too big: expected array to have <=20 items", "Invalid input: expected object, received null".
Proof:        `npx vitest run tests/validation-messages.test.ts` -> 25 passed (25). A 501-char step now gives 400 "שלב ארוך מדי: כל שלב עד 500 תווים"; a 501-char question gives 400 "שאלת הבהרה ארוכה מדי: כל שאלה עד 500 תווים"; `{"title":null}` gives "השדה כותרת חייב להיות טקסט".
              Full suite: `npx vitest run` 7 files, 73 passed; `npx tsx evals/run.mts` 14/14 cases, 58/58 (100%); `npm run lint` clean; `npx tsc --noEmit` clean (after `npx next typegen`).
              Tested through the service layer, not `sh qa/qa.sh` (the route returns the same message as `{"error": ...}` via `handle()`); the reviewer can run the "Done when" command.
Not changed:  - Existing Hebrew messages kept word for word (the ticket says so), including shortText's "<label> ארוך מדי", which does not name the limit; could be its own ticket.
              - `POST /api/notifications/read` (`{"ids":"x"}` -> "Invalid input: expected array, received string"), `/api/session` loginSchema and `knowledgeSearchSchema` still have English defaults: not task routes, outside this ticket's "Done when"; they need their own ticket.
              - The page (`src/app/manager/tasks/[id]/page.tsx` shows the server message as is) and the form's missing length limit (QA-009): separate ticket.
              - `src/lib/ai.ts` draftSchema: validates AI output internally, never shown to the user.

## Review (person, gate 2)
- Read the diff: only messages changed, and every limit is the same as before. The test covers 25 inputs through all four services and failed first (24 of 25).
- Agreed: the three other schemas (notifications/read, session login, knowledge search) are outside this ticket. They are recorded as a finding, not fixed here.
- status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. The two routes outside the tasks are **QA-017**.
