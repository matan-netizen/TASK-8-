id: QA-016
title: לזהות תוצר בעברית רק כמילה (עם תחיליות ה/ל/ב/ו), כך ש"דוחה" לא ייחשב "דוח"
rule: R-08
severity: medium
agent_ready: yes
status: open

triage: approved · Ready · 2026-12-09
## What should happen
> **R-08** | כשחסר מידע חיוני (מועד, תוצר, או תיאור קצר מ-4 מילים), נוספת **שאלת הבהרה** למנהל במקום ניחוש.

## What happens
המנהל לא ציין תוצר, אבל המילה "דוחה" (מלשון לדחות) מכילה את האותיות "דוח", ולכן המערכת מנחשת תוצר "דוח" ולא שואלת על התוצר. זו אותה סיבה כמו QA-006, אבל במילות המפתח בעברית. התיקון של QA-006 הוסיף גבולות מילה רק למילים באנגלית, וכתב במפורש שהעברית נשארה התאמה של רצף אותיות.
נמצא בריצת הבדיקה החוזרת של QA-006 (tickets/QA-RECHECK-summary.md). QA-006 עצמו עומד ב-"Done when" שלו.

## Evidence (from this run, reproduced twice from clean data)
ריצה 1 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להתקשר לספק ולברר למה הוא דוחה את המשלוח עד יום שני"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"828ecb7a-0109-4252-9420-3370d4632463",...,"deliverable":"דוח, בהתאם לבקשת המנהל",...,"clarificationQuestions":[],...}}
```
ריצה 2 (אחרי `sh qa/qa.sh reset` נוסף): אותה בקשה → `"deliverable":"דוח, בהתאם לבקשת המנהל"`, `"clarificationQuestions":[]` (משימה 64a46fe7-0edc-4e71-b841-433587e8f891).

לשם השוואה, באותה ריצה: "ה-playlist", "ה-explanation", "ה-reporter" → שאלת תוצר (תקין); "דוח", "reports", "המצגת" → תוצר מזוהה (תקין).

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:38`: `/דו"ח|דוח|דו״ח|\breports?\b/i`: "דוח" נבדק כרצף אותיות בכל מקום במילה (ב-JavaScript ‏`\b` לא רואה אותיות עבריות כאותיות מילה).

## Done when
אחרי reset:
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להתקשר לספק ולברר למה הוא דוחה את המשלוח עד יום שני"}'` → 201 עם `deliverable` שמתחיל ב"לא צוין תוצר מוגדר" ו-`clarificationQuestions` שכולל "מה התוצר המצופה בסיום המשימה (למשל דוח, מצגת, מייל)?".
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד יום שני"}'` → עדיין `"deliverable":"דוח, בהתאם לבקשת המנהל"`, וכך גם "הדוח", "לדוח", "בדוח", "ודוח", "דו\"ח".

## Do not change
- זיהוי תוצר בעברית עם תחיליות (הדוח, למצגת, בטבלה, ולשלוח מייל).
- את התיקון באנגלית של QA-006 (גבולות מילה ורבים: reports, lists...).
- את שאלות ההבהרה על מועד ועל תיאור קצר.
