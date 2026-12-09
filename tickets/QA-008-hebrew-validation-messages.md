id: QA-008
title: להחליף את הודעות השגיאה באנגלית ("Too big: expected string...") בהודעות בעברית שאומרות מה לתקן
rule: U-02
severity: medium
agent_ready: yes
status: open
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
