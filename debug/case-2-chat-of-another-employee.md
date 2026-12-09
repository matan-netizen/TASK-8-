# מקרה 2: השיחה של מישהו אחר  ·  צד: השרת והנתונים

> מקור: כרטיס [QA-002](../tickets/QA-002-separate-chat-per-employee.md) מריצת סוכן ה-QA. כאן הוא עובר את שבעת השלבים, כמו דיווח שהגיע מאדם.

## 1 · קריאת הדיווח

> **משה (עובד), ביום רביעי:** "קיבלתי משימה של דוח מכירות, ופתחתי את הצ'אט. יש שם שאלה שלא אני כתבתי, משהו על טיפול רפואי של אבי."

**במשפט אחד:** עובד שקיבל משימה בהעברה רואה בצ'אט הודעה אישית שכתב העובד הקודם.
זה לא באג נוחות. זה **מידע אישי ורפואי** של עובד אחד אצל עובד אחר (R-15). חומרה: **critical**.

## 2 · שחזור

ארבע בקשות, מנתונים נקיים (`sh qa/qa.sh reset`). נכשל בכל פעם:

```
POST /api/tasks/<id>/assign  {"assigneeId":"e1"}   as m1 -> 200
POST /api/tasks/<id>/chat    {"message":"אני באמצע טיפול רפואי השבוע, אפשר לדחות את הדוח?"}  as e1 -> 201
POST /api/tasks/<id>/assign  {"assigneeId":"e2"}   as m1 -> 200
GET  /api/tasks/<id>/chat                          as e2 -> 200
```
הפלט המלא: [evidence/case2-before-fix.txt](evidence/case2-before-fix.txt).

## 3 · באיזה צד?

**אין הודעת שגיאה.** לכן הולכים אחורה בעקבות הערך השגוי, ובכל תחנה משווים לערך שסומכים עליו:

| תחנה | מה יש שם | נכון? |
|---|---|---|
| הדף | מציג בדיוק את מה שקיבל מ-`GET /chat` | הדף חף. הולכים צעד אחורה |
| **השרת** | מחזיר ל-e2 את ההודעה של e1 **ואת תשובת העוזר אליה** | **כאן מופיע הערך השגוי הראשון** |
| הנתונים | ההודעה של e1 שמורה עם `authorId: e1` | נכון. יודעים מי כתב |

## 4 · מה הנתונים עצמם אומרים

שאילתה אחת, לקריאה בלבד, על קובץ הנתונים (המקבילה ל-`SELECT` במסד נתונים):

```
task.assigneeId = e2
  employee user       authorId=e1
  employee assistant  authorId=None      <- התשובה לא שייכת לאף אחד
```

שתי עובדות:
1. ההודעה של e1 **מסומנת נכון**: ידוע שהוא כתב אותה.
2. תשובת העוזר **לא מסומנת בכלל**: אין בנתונים שום דבר שאומר שהיא חלק מהשיחה **של e1**.

## 5 · הסיבה

```ts
// src/lib/services.ts, listMessages
.filter((m) => m.taskId === taskId && m.channel === channel)
```
השרת שואל "אילו הודעות שייכות **למשימה** ולערוץ העובדים", כשהשאלה הנכונה היא "אילו הודעות שייכות **לשיחה של העובד הזה**". **המיכל** (משימה + ערוץ) הוא לא **הבעלים**. כל עוד המשימה הייתה תמיד אצל אותו עובד, שתי השאלות נתנו אותה תשובה, ולכן הבאג היה מוסתר. שיוך מחדש הוא המקרה שבו הן נפרדות.

זה אותו דפוס כמו ה-JOIN במקרה של המאפייה: **הנתונים נכונים, השאילתה שואלת את השאלה הלא נכונה.**

## 6 · התיקון, ותיקון מפתה שגוי

**התיקון המפתה:** להוסיף לסינון `m.authorId === user.id`. זה נראה נכון, ועובר את הבדיקה "e2 לא רואה את השאלה של e1".
אבל תשובות העוזר נשמרות עם `authorId: null`. לכן אחרי התיקון המפתה:
- e2 **עדיין רואה את תשובות העוזר לשאלות של e1**. בתשובה כזו יש לפעמים ציטוט של השאלה, למשל "לגבי הדחייה שביקשת...".
- **ו-e1 עצמו מאבד** את תשובות העוזר בשיחה שלו.

כלומר, הוא "נראה נכון ברוב הימים", וזה יותר גרוע.

**התיקון הנכון** בא מהשלב הרביעי: אי אפשר לסנן לפי מידע שלא נשמר. כל הודעה בשיחת עובד, גם תשובת העוזר, צריכה לשאת את **השיחה שאליה היא שייכת**, כלומר את העובד, והסינון צריך להיות לפי העובד הזה. ההחלטה על ההודעות הישנות (לשמור, להסתיר, להחזיר אם המשימה חוזרת) היא של הבעלים, ולא של הסוכן: [שאלה 7](../qa/questions-for-owner.md).

התיקון בוצע על ידי סוכן התיקון. הדוח שלו, כולל ההחלטה על נתונים ישנים, נמצא [בכרטיס](../tickets/QA-002-separate-chat-per-employee.md).

## 7 · הוכחה ונעילה

- בדיקה ב-`tests/` שנכשלה לפני התיקון: e1 כותב, המשימה עוברת ל-e2, ל-e2 יש 0 הודעות, וכשהמשימה חוזרת ל-e1 הוא רואה את 2 ההודעות שלו.
- סוכן ה-QA הריץ שוב את "Done when" של הכרטיס ([QA-RECHECK](../tickets/QA-RECHECK-summary.md)).
- **שורה ל-CLAUDE.md:** "כשלערך יש בעלים (שיחה שייכת לאדם, לא רק למשימה), מסננים לפי הבעלים ולא רק לפי המיכל."

## הבריף שהייתי נותן ל-Claude Code

```
Bug: after a task is reassigned from e1 to e2, e2 sees e1's chat messages
and the assistant's replies to them (GET /api/tasks/<id>/chat).

Steps: assign to e1; e1 posts a chat message; reassign to e2; GET chat as e2.
Expected (R-15): e2 sees an empty chat. If the task is reassigned back to e1,
e1 sees his own conversation again. Nothing is deleted.
Actual: e2 gets 2 messages: e1's question (authorId e1) and the reply
(authorId null).
Evidence: db.json stores the reply with authorId null; listMessages filters
only by taskId + channel.

Before you change anything: explain why filtering by authorId alone is NOT
enough (look at the assistant's replies). Then write a failing test in
tests/, make the smallest change in services.ts / types.ts, and show the
test passing plus npm test and npm run eval. Tell me what you did with old
messages that have no owner, and why. Do not delete or rewrite stored data.
```
