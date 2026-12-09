id: QA-007
title: לבדוק חיבור לפני קריאת גוף הבקשה, כך שבקשה בלי חיבור תקבל תמיד 401
rule: R-01
severity: low
agent_ready: yes
status: backlog
triage: accepted · Backlog (low harm: a logged-out request with no body gets 400 instead of 401; no data exposed). Not this week, the Ready column is full.

## What should happen
> **R-01** | יש שני תפקידים: מנהל (`m1`) ועובד (`e1`, `e2`). בלי חיבור, כל פעולה על משימות, צ'אט, התראות או מאגר המידע נענית ב-**401**.

## What happens
כשמשתמש לא מחובר שולח POST/PATCH בלי גוף JSON תקין, השרת עונה 400 ("גוף הבקשה אינו JSON תקין") במקום 401. עם גוף תקין התשובה 401 כנדרש.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call anon POST /api/tasks
POST /api/tasks as anon -> status: 400
{"error":"גוף הבקשה אינו JSON תקין"}

$ sh qa/qa.sh call anon POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat
POST /api/tasks/ed7f91b6-59eb-4374-b22e-5bcf930b1a59/chat as anon -> status: 400
{"error":"גוף הבקשה אינו JSON תקין"}
```
ריצה 1: `anon POST /api/tasks` (בלי גוף) → 400; `anon POST /api/tasks/816c32ce-.../chat` (בלי גוף) → 400; `anon PATCH /api/tasks/816c32ce-...` (בלי גוף) → 400. לשם השוואה: `anon POST /api/tasks '{"description":"להכין דוח מכירות עד יום חמישי"}'` → 401.

מקור בקוד (לעיון בלבד): `src/app/api/tasks/route.ts:10` (וכן `[id]/route.ts:12`, `[id]/chat/route.ts:12`, `[id]/assign/route.ts:7`, `notifications/read/route.ts:8`) — `readJson(req)` / `parse(...)` רצים לפני שהשירות בודק את המשתמש.

## Done when
אחרי reset:
- `sh qa/qa.sh call anon POST /api/tasks` → `status: 401`
- `sh qa/qa.sh call anon PATCH /api/tasks/<id>` → `status: 401`
- `sh qa/qa.sh call anon POST /api/tasks/<id>/chat` → `status: 401`
- `sh qa/qa.sh call anon POST /api/tasks/<id>/assign` → `status: 401`
- `sh qa/qa.sh call anon POST /api/notifications/read '{"ids":"x"}'` → `status: 401`

## Do not change
- 400 עם הודעה בעברית למשתמש **מחובר** ששולח גוף לא תקין.
- את 401/403 הקיימים.
