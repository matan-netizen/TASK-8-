id: QA-001
title: להפסיק להעתיק את הבקשה המקורית של המנהל לשדה "הנחיות" שהעובד רואה (ולתשובת הצ'אט שלו)
rule: R-14
severity: critical
agent_ready: yes
status: open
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
