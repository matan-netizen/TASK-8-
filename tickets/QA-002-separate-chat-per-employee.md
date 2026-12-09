id: QA-002
title: להפריד את שיחת הצ'אט לפי עובד, כך שעובד חדש לא יקבל את השיחה של העובד הקודם אחרי שיוך מחדש
rule: R-15
severity: critical
agent_ready: yes
status: open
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
