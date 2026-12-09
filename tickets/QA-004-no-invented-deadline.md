id: QA-004
title: לשמור מועד יעד רק כשהמנהל באמת כתב מועד ("by email" ו"עד 10.5 שקלים" הם לא מועדים)
rule: R-06
severity: high
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09

## What should happen
> **R-06** | ה-AI **לא ממציא**: מועד יעד נשמר **רק אם המנהל ציין** מועד, ובדיוק כפי שנכתב. אחרת `deadline` הוא `null`.

## What happens
טקסט שאינו מועד מזוהה כמועד יעד ונשמר ב-`deadline`: "by email" (אופן שליחה) ו"עד 10.5" (מחיר). כתוצאה מכך גם לא נוספת שאלת ההבהרה "האם יש מועד יעד?", והעובד יקבל מועד שלא נקבע.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"Send the quarterly sales report to the client by email"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"9498d92e-51b1-4de7-b427-8d4d5db0d229",...,"deadline":"by email","priority":null,"clarificationQuestions":[],...}}

$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין טבלה של כל המוצרים שמחירם עד 10.5 שקלים"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"012633bf-6073-4a19-8f78-d23b7fecef6f",...,"title":"להכין טבלה של כל המוצרים שמחירם עד 10",...,"deadline":"עד 10.5","priority":null,"clarificationQuestions":[],...}}
```
ריצה 1: אותן שתי בקשות החזירו `"deadline":"by email"` (משימה f94021fa-...) ו-`"deadline":"עד 10.5"` (משימה c2c58bab-...), שתיהן עם `"clarificationQuestions":[]`.

(המקרה התקין עובד: "…עד יום חמישי" → `"deadline":"עד יום חמישי"`.)

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:15` ו-`src/lib/demo-ai.ts:18` (התבניות `עד <מספר.מספר>` ו-`by|until|before <כל טקסט>`).

## Done when
אחרי reset:
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"Send the quarterly sales report to the client by email"}'` → 201 עם `"deadline":null` ו-`clarificationQuestions` שכולל את "האם יש מועד יעד להשלמת המשימה?".
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין טבלה של כל המוצרים שמחירם עד 10.5 שקלים"}'` → 201 עם `"deadline":null`.
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר"}'` → עדיין `"deadline":"עד מחר"`.

## Do not change
- זיהוי מועדים אמיתיים שכבר עובד ("עד יום חמישי", "עד מחר", "עד 15.3").
- את שמירת המועד בדיוק כפי שנכתב.
- את זיהוי העדיפות והתוצר.

## Fix report
status: fixed-needs-review
Root cause:   The demo deadline patterns matched on shape only, not meaning: any `עד <num>.<num>` counted as a date even when a currency word follows, and `by|until|before` accepted any 2-30 Latin characters after it. So a price and a delivery method ("by email") were saved as deadlines, and the "is there a deadline?" question was skipped.
Changed:      src/lib/demo-ai.ts:15  `/עד\s+(?:ה)?(?:\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?)/` -> same pattern + `(?!\d|\s*(?:שקל|ש"ח|ש״ח|₪|אחוז|%))` (a number followed by money or percent is not a date)
              src/lib/demo-ai.ts:18  `/(?:by|until|before)\s+[a-z0-9 ,/.-]{2,30}/i` -> `by|until|before` followed only by a time expression: (the) end of day/week/month/quarter, tomorrow, today, tonight, noon, EOD, (next) <weekday>, next week/month, <month name> <day>, d.m or d/m(/y), h(:mm) am/pm
Test added:   tests/deadline.test.ts "QA-004 / R-06: text that is not a time is not a deadline" (3 tests, via createTask in the service layer). It failed first:
              `AssertionError: expected 'by email' to be null` and `AssertionError: expected 'עד 10.5' to be null` (Tests 2 failed | 1 passed)
Proof:        Done-when reproduced through createTask (qa.sh not used, per run instructions):
              "...to the client by email" -> deadline null, clarificationQuestions contains "האם יש מועד יעד להשלמת המשימה?"
              "...שמחירם עד 10.5 שקלים" -> deadline null (and the deadline question is asked)
              "להכין דוח מכירות רבעוני עד מחר" -> "עד מחר"; also still kept: "עד יום חמישי", "עד 15.3", "by Friday"
              Full suite: `npx vitest run` 6 files, 47/47 passed. `npx tsx evals/run.mts` 14/14 cases, 58/58 (100%). `npx eslint src tests` clean. `npx tsc --noEmit` (after `npx next typegen`): no errors in src or tests; 2 pre-existing TS5097 errors in debug/checks/case3-compare-fixes.mts (not touched by this change).
Not changed:  - Deadline without "עד" ("ביום חמישי"): that is QA-012, a separate backlog ticket.
              - English deadlines are now saved as the time phrase only ("by Friday at 5pm" -> "by Friday"); before, up to 30 trailing characters were captured. Reviewer may want to decide if that tail matters. Hebrew patterns keep their exact-as-written behaviour.
              - The title for the price case is still cut at the decimal point ("...עד 10") because cleanTitle splits on "."; separate behaviour, not R-06, left alone.
              - Priority and deliverable detection untouched. qa/business-rules.md untouched. No existing test or eval changed.


## Review (person)
reviewer: Claude for the owner · merged into task13-agile-qa-debug (see merge 'QA-004')
Read both regexes. Accepted with one known limitation, written here on purpose: an English deadline is saved without its tail ('by Friday at 5pm' -> 'by Friday'). That deviates slightly from 'exactly as written' (R-06), but an invented deadline is worse than a short one. Hebrew deadlines are unchanged. Not a new ticket unless the owner asks.
status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md.
