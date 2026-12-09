id: QA-009
title: להגביל בטופס עריכת המשימה את אורך המטרה, ההנחיות, השלבים, התוצר ושאלות ההבהרה כמו בשרת
rule: U-04
severity: medium
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09

## What should happen
> **U-04 · הדף מונע את הטעות** | אם השרת יסרב לערך (למשל טקסט ארוך מדי), הדף לא מאפשר לשלוח אותו או מראה את המגבלה.

## What happens
בטופס המנהל, רק לשדה הכותרת (120), המועד (100) וההערות (4000) יש `maxLength`. לשדות האחרים יש מגבלה בשרת, אבל הדף לא מונע ולא מציג אותה, כך שהמנהל מגלה את המגבלה רק אחרי שמירה שנכשלה (ולשלבים — בהודעה באנגלית, ראו QA-008).

## Evidence (from this run, reproduced twice from clean data)
מגבלות השרת — `src/lib/services.ts:75-81`:
```
75    objective: shortText("מטרה", 2000),
76    instructions: shortText("הנחיות", 8000),
77    steps: z.array(z.string().trim().min(1).max(500)).max(20, "יותר מדי שלבים"),
78    deliverable: shortText("תוצר", 2000),
...
81    clarificationQuestions: z.array(z.string().trim().min(1).max(500)).max(20),
```
השדות בדף בלי מגבלה — `src/app/manager/tasks/[id]/page.tsx`:
```
244  <textarea rows={2} className={inputClass} value={form.objective} ... />
247  <textarea rows={4} className={inputClass} value={form.instructions} ... />
249  <Field label="שלבים מוצעים" hint="שלב אחד בכל שורה">
250  <textarea rows={5} className={inputClass} value={form.steps} ... />
253  <textarea rows={2} className={inputClass} value={form.deliverable} ... />
281  <Field label="שאלות הבהרה פתוחות" hint="גלוי רק למנהל · שאלה בכל שורה">
282  <textarea rows={3} className={inputClass} value={form.clarificationQuestions} ... />
```
(לעומת `241 ... maxLength={120}` לכותרת.)
השרת אכן מסרב: `m1 PATCH .../{"steps":["<501 תווים>"]}` → 400 (בשתי הריצות, ראו QA-008).

## Done when
בדף עריכת המשימה: אי אפשר להקליד יותר מ-2000 תווים במטרה ובתוצר, יותר מ-8000 בהנחיות; ולשלבים ולשאלות ההבהרה הדף מציג את המגבלה (עד 20 שורות, עד 500 תווים לשורה) ולא שולח ערך שחורג ממנה, אלא מציג הודעה בעברית לפני השליחה.

## Do not change
- את המגבלות בשרת.
- את ה-`maxLength` הקיימים (כותרת, מועד, הערות).

## Fix report
status: fixed-needs-review
Root cause:   The form only had limits on the fields whose server limit someone remembered (title, deadline, notes). Nothing tied the page to the limits in updateTaskSchema, so the other five fields were never checked in the browser and the manager only learned the limit from the server's 400.
Changed:      src/app/manager/tasks/[id]/page.tsx only.
              - :54-62 new `MAX_LINES = 20`, `MAX_LINE = 500`, `linesError()` (same numbers as updateTaskSchema, services.ts:77,81)
              - :132-136 save(): before the PATCH, if steps or clarification questions have more than 20 lines or a line over 500 chars -> setError(Hebrew message) and return; nothing is sent
              - :263 objective textarea: no limit -> maxLength={2000}
              - :266 instructions textarea: no limit -> maxLength={8000}
              - :272 deliverable textarea: no limit -> maxLength={2000}
              - :268 steps hint "שלב אחד בכל שורה" -> "... · עד 20 שורות, עד 500 תווים לשורה"
              - :300 questions hint "גלוי רק למנהל · שאלה בכל שורה" -> "... · עד 20 שורות, עד 500 תווים לשורה"
Test added:   debug/checks/qa009-task-form-limits.cjs (a Playwright browser check: this project has no React unit tests, so it lives in debug/checks/ and not in tests/).
              It failed first (12 of 13 sub-checks failed), e.g.:
              FAIL objective: cannot hold more than 2000 (length after fill = 2050)
              FAIL steps: 21 lines: not sent (PATCH requests = 1)
              FAIL steps: line of 501: Hebrew message (alert = "Too big: expected string to have <=500 characters | ")
              FAIL: the form lets through values the server refuses
Proof:        npm run build; next start -p 3022 (fresh DATA_DIR);
              BASE=http://localhost:3022 node debug/checks/qa009-task-form-limits.cjs ->
              13/13 ok, e.g. "ok steps: 21 lines: not sent (PATCH requests = 0)", alert "שלבים: עד 20 שורות (יש 21)";
              "PASS: the form enforces the server limits" (exit 0).
              Regression: debug/checks/case1-unsaved-edits.cjs -> PASS.
              npx vitest run -> 48 passed (48); npm run lint -> clean; npx tsc --noEmit -> clean.
Not changed:  - src/lib/services.ts (server limits and messages): the ticket says not to change the server. QA-008 handles its English messages.
              - The existing maxLength on title (120), deadline (100) and notes (4000): the ticket says to leave them.
              - The numbers are not imported from services.ts: that is a server module and this is a "use client" page. A shared constants module would be a bigger change than this ticket needs.
              - The required-field check and the trimming in save(): unchanged.
              - npm run eval was not run (no AI or eval code was touched).

## Review (person, gate 2)
- Read the diff: maxLength on three fields plus a check before saving for lines. Ran the Playwright check myself on a clean build (port 3020, 0 tasks at start): 13/13 PASS. Case 1 (DBG-1) also still passes.
- Known risk, accepted: the numbers 20 and 500 are copied from `services.ts` into the page. If one changes and the other doesn't, the form and the server disagree again. The comment in the page points to the source. Sharing them would be a separate ticket.
- status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. Checked by a person on a clean build: debug/evidence/final-browser-checks.txt.
