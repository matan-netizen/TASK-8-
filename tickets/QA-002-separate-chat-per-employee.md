id: QA-002
title: להפריד את שיחת הצ'אט לפי עובד, כך שעובד חדש לא יקבל את השיחה של העובד הקודם אחרי שיוך מחדש
rule: R-15
severity: critical
agent_ready: yes
status: closed (done)
triage: approved · Ready · 2026-12-09 · decision: the old chat is kept, hidden from the new employee, visible again if the task returns (questions-for-owner #7)

## What should happen
> **R-15** | לכל משימה **שתי שיחות נפרדות**: של המנהל ושל העובד. כל צד רואה רק את השיחה שלו. **עובד אחד לא רואה שיחה של עובד אחר**, גם אם המשימה עברה ביניהם.

## What happens
כל העובדים חולקים ערוץ צ'אט אחד לכל משימה (`channel: "employee"`). אחרי שהמשימה עוברת מ-e1 ל-e2, ‏e2 רואה את כל ההודעות ש-e1 כתב ואת תשובות העוזר אליו.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`), משימה ed7f91b6-59eb-4374-b22e-5bcf930b1a59:
```
$ sh qa/qa.sh call m1 POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/assign '{"assigneeId":"e1"}'
... -> status: 200
$ sh qa/qa.sh call e1 POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat '{"message":"ספר לי על הלקוח מגדל הגפן"}'
... as e1 -> status: 201
$ sh qa/qa.sh call m1 POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/assign '{"assigneeId":"e2"}'
... -> status: 200
$ sh qa/qa.sh call e2 GET /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat
GET /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat as e2 -> status: 200
{"messages":[{"id":"685f96ad-9eb1-4f26-91f2-d5c713ab38bb",...,"channel":"employee","sender":"user","authorId":"e1","content":"ספר לי על הלקוח מגדל הגפן",...},{"id":"ced6ea88-...","channel":"employee","sender":"assistant",...}]}
```
ריצה 1: אותו דבר במשימה 88f3839d-6ff2-4568-b301-8148e8988a4d — `e2 GET .../chat` החזיר 200 עם שתי הודעות של `"authorId":"e1"` ("ספר לי על הלקוח מגדל הגפן", "עד מתי צריך לסיים?") ותשובות העוזר אליהן.

(החלק השני של R-13 תקין: אחרי השיוך מחדש `e1 GET /api/tasks/<id>/chat` מחזיר 404.)

מקור בקוד (לעיון בלבד): `src/lib/services.ts:290-295` ו-`src/lib/services.ts:306-312` — הסינון הוא לפי `taskId` ו-`channel` בלבד, בלי זהות העובד.

## Done when
אחרי reset: יצירת משימה, שיוך ל-e1, `e1 POST .../chat '{"message":"שלום"}'`, שיוך מחדש ל-e2, ואז
`sh qa/qa.sh call e2 GET /api/tasks/<id>/chat` מחזיר `status: 200` ו-`{"messages":[]}`.
ושיחה ש-e2 פותח לא נראית ל-e1 אם המשימה חוזרת אליו.

## Do not change
- את ההפרדה הקיימת בין שיחת המנהל לשיחת העובד.
- את ה-404 שהעובד הקודם מקבל אחרי שיוך מחדש.
- את ההודעות הקיימות של המנהל.

## Fix report
status: fixed-needs-review
Root cause:   A chat message recorded only its channel (manager/employee), not which employee's conversation it belonged to, so every employee who held the task read the same employee channel. The same filter also built the AI history, so the new employee's assistant was also given the previous employee's conversation.
Changed:      src/lib/types.ts:67-71, ChatMessage has no owner -> optional `employeeId` (the employee whose conversation it is; null on the manager channel).
              src/lib/services.ts:288-307, new `conversationOf()`: the manager channel as before; the employee channel only where the owner is the current user.
              src/lib/services.ts:313 (listMessages) and :328 (sendMessage history), filter `taskId && channel` -> `conversationOf(...)`.
              src/lib/services.ts:341 and :366, new user message and assistant reply -> also store `employeeId` (user.id on the employee channel, null for the manager).
Old data:     Nothing in data/db.json is deleted or rewritten, and no migration runs. An employee-channel message without `employeeId` is attributed when it is read: the employee's own message belongs to its `authorId`; an assistant reply belongs to the author of the nearest earlier employee message on the same task (that is the question it answered; sendMessage always stores the question before the reply). A legacy reply with no earlier question cannot be attributed and is shown to no one. It stays in the file. So old conversations stay with the employee who wrote them, which is what R-13 says.
Test added:   tests/workflow.test.ts "QA-002 / R-13 / R-15: each employee has a separate chat; the old one is kept and returns with the task", and "QA-002: employee messages stored before the fix stay with the employee who wrote them" (it removes employeeId from a stored db.json). Both failed first:
              FAIL ... > QA-002 / R-13 / R-15 ... AssertionError: expected [ { …(8) }, { …(9) } ] to deeply equal []  (e2 after reassignment)
              FAIL ... > QA-002: employee messages stored before the fix ... AssertionError: expected [ { …(8) }, { …(9) } ] to deeply equal []  (e2 after reassignment, legacy data)
Proof:        Done when, reproduced in the service layer instead of qa.sh (another agent may use its port): e1 sends "שלום", task reassigned to e2, listMessages(e2) -> [] ; e2 sends a message; task returns to e1 -> e1 sees exactly its own 2 messages, starting "שלום", and not e2's; e1 gets 404 while the task is with e2; the manager still sees its own 2 messages.
              npx vitest run -> Test Files 5 passed (5), Tests 43 passed (43). npm run eval -> 14/14 cases, 58/58 checks (100%). npx eslint src tests -> clean. npx tsc --noEmit -> exit 0 (after npx next typegen).
              Not run: sh qa/qa.sh against the live server (per instructions, its port may be in use). The reviewer can run the "Done when" commands there.
Not changed:  The manager/employee separation and the previous employee's 404 (findForUser, untouched). The manager's messages. The UI (ChatPanel reads the same API, which now just returns fewer messages). store.ts readDb: I did not add a migration there, because writing inferred owners back into db.json would be a rewrite of old data. Existing tests: unchanged. evals/results/latest-demo.md, rewritten by `npm run eval`, was restored and is not part of this change.


## Review (person)
reviewer: Claude for the owner · merged into task13-agile-qa-debug (10ce179)
Read types.ts and services.ts. Checked the subtle part: conversationOf walks messages in stored order (append-only, chronological), so an old reply is matched to the question just before it. No data is rewritten. The second leak the agent found (the AI history of the new employee) is the more important half of the fix. This is exactly the 'tempting wrong fix' of debug case 2 avoided.
status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md.
