id: QA-006
title: לזהות תוצר רק לפי מילה שלמה, כדי שתוצר שלא צוין יקבל שאלת הבהרה במקום ניחוש
rule: R-08
severity: medium
agent_ready: yes
status: open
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
