id: QA-004
title: לשמור מועד יעד רק כשהמנהל באמת כתב מועד ("by email" ו"עד 10.5 שקלים" הם לא מועדים)
rule: R-06
severity: high
agent_ready: yes
status: open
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
