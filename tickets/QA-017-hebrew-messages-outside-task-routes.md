id: QA-017
title: הודעות שגיאה בעברית גם בסימון התראות כנקראו ובחיפוש במאגר (לא "Invalid input" / "Too big")
rule: U-02
severity: low
agent_ready: yes
status: backlog

triage: backlog (low; outside the task routes) · 2026-12-09
## What should happen
> **U-02 · שגיאות הן משפטים** | סירוב אומר בעברית מה לא בסדר ומה לעשות. בלי "Error 400" ובלי שתיקה.

## What happens
QA-008 תוקן במסלולי המשימות, אבל שני מסלולים אחרים עדיין מחזירים את הודעת ברירת המחדל באנגלית של zod. הפער נרשם ב"Not changed" של QA-008 ("they need their own ticket"), ולא נפתח עליו כרטיס. זה הכרטיס.
חומרה low: הדפים לא שולחים היום את הקלטים האלה (NotificationsBell שולח `{}`, ושדה החיפוש מוגבל ל-`maxLength={300}` ב-`src/app/manager/knowledge/page.tsx:146`), כך שמשתמש רגיל כמעט לא יגיע להודעה.

## Evidence (from this run, reproduced twice from clean data)
ריצה 1 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/notifications/read '{"ids":"x"}'
POST /api/notifications/read as m1 -> status: 400
{"error":"Invalid input: expected array, received string"}

$ sh qa/qa.sh call m1 GET "/api/knowledge/search?q=<301 פעמים x>"
GET /api/knowledge/search?q=xxx…x as m1 -> status: 400
{"error":"Too big: expected string to have <=300 characters"}
```
ריצה 2 (אחרי `sh qa/qa.sh reset` נוסף): אותן שתי תשובות, מילה במילה.

מקור בקוד (לעיון בלבד): `src/lib/services.ts:178` (`q: z.string().trim().min(2, "...").max(300)`: ל-max אין הודעה), ה-schema של `notifications/read` (ל-`ids` אין הודעת סוג), ו-`src/app/api/session/route.ts:20-23` (`loginSchema` בלי הודעות; לא נבדק בהרצה, כי אין חוק R על `/api/session`).

## Done when
אחרי reset:
- `sh qa/qa.sh call m1 POST /api/notifications/read '{"ids":"x"}'` → `status: 400` עם `error` בעברית, בלי אותיות לטיניות.
- `sh qa/qa.sh call m1 GET "/api/knowledge/search?q=<301 תווים>"` → `status: 400` עם `error` בעברית שאומר שהחיפוש ארוך מדי ומה המגבלה (300).

## Do not change
- את המגבלות עצמן (2 עד 300 תווים בחיפוש וכו').
- את ההודעות בעברית שכבר קיימות, כולל אלה שתוקנו ב-QA-008.
- את ההתנהגות בהצלחה של סימון כנקרא.
