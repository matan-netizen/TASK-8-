# מקרה 1: העריכות שנעלמו  ·  צד: הדף

> שבעה שלבים, לפי הסדר. כל שלב מסתיים כשיש בידי את הדבר שבעמודה "יש לך את זה כאשר".

## 1 · קריאת הדיווח

> **יוסי (מנהל), בוואטסאפ, 16:40:** "כתבתי הערות ארוכות על המשימה של המצגת, תיקנתי את הכותרת, ופתאום הכל חזר למה שהיה. לא לחצתי על כלום."
> **אני:** "אצלי זה עובד, אני עורך ושומר בלי בעיה."

**במשפט אחד:** מנהל עורך משימה ועוד לא שמר, ובלי שלחץ על שום דבר העריכות שלו נעלמות.

"אצלי זה עובד" הוא רמז ולא תשובה. הוא מצביע על **הבדל בין שני אנשים**. אז שאלתי את יוסי שלוש שאלות: באיזה דף? כמה זמן עבר מהעריכה? **קרה עוד משהו על המסך?**
"קפצה לי הודעה ירוקה של בוצע! בפינה". זה ההבדל: אצלי אף עובד לא סיים משימה בזמן שערכתי.

## 2 · שחזור: לגרום לזה להיכשל בכל פעם

עשיתי רק מה שהוא עשה, ועוד דבר אחד: עובד שמסיים משימה **אחרת** באותו זמן.
כתבתי את זה כבדיקה אוטומטית בדפדפן אמיתי, כדי שהשחזור יהיה זהה בכל פעם: [checks/case1-unsaved-edits.cjs](checks/case1-unsaved-edits.cjs).

| | כותרת על המסך | הערות פרטיות על המסך | כפתור "שמירת שינויים" |
|---|---|---|---|
| לפני ש-e1 סיים את משימה B | מצגת השקה ללקוח החדש – גרסה מתוקנת | לבקש מאבי להוסיף שקף תמחור... | פעיל |
| 5 שניות אחרי | **להכין מצגת ללקוח חדש** (הישנה) | **(ריק)** | **אפור** |

נכשל **5 מתוך 5** ריצות. בלי שעובד מסיים משימה: עובר 5 מתוך 5. אז זה לא "לפעמים".

| לפני | אחרי |
|---|---|
| ![לפני](evidence/case1-before.png) | ![אחרי](evidence/case1-after.png) |

## 3 · באיזה צד? הדף, השרת או הנתונים

חציתי את השרשרת לפני שקראתי שורת קוד:

- **הנתונים:** מה השרת שמר? `GET /api/tasks/<A>` מחזיר את הכותרת הישנה ו-`managerNotes: ""`. זה **נכון**: יוסי מעולם לא שמר. הנתונים חפים.
- **הרשת (Network):** בזמן הבעיה **לא נשלחה שום בקשת שמירה** (`PATCH`). נשלחו רק בקשות **קריאה**:

```
16:26:41 GET /api/notifications
16:26:41 GET /api/tasks/ab437869-...        <- הדף טוען מחדש את המשימה שעורכים
16:26:41 GET /api/users
16:26:41 GET /api/knowledge/projects
```
**נשאר צד אחד: הדף.** משהו בדף ביקש לטעון מחדש את המשימה, ודרס את מה שעל המסך.

## 4 · מה המערכת עצמה אומרת

- **Console:** ריק. אין שגיאה. זה מה שהופך את הבאג למסוכן: אין סימן שמשהו קרה.
- **Network:** הבקשה `GET /api/tasks/<A>` יוצאת **באותה שנייה** שבה מגיעה ההתראה (`GET /api/notifications`). זה הקשר: ההתראה מפעילה את הטעינה.
- **הקוד** (רק עכשיו, כשאני יודע איפה לחפש):

```tsx
// src/app/manager/tasks/[id]/page.tsx:177
extra={user && <ManagerNav onNew={load} />}

// src/components/NotificationsBell.tsx:27-30
if (fresh.length) {
  setToast(fresh[0]);
  onNew?.();            // "כשמגיעה התראה חדשה, תטען את הדף מחדש"
}

// src/app/manager/tasks/[id]/page.tsx:86-88  (בתוך load)
setTask(t.task);
setForm(toForm(t.task));   // דורס את הטופס בערכים מהשרת
setDirty(false);           // ומסמן "אין שינויים", ולכן כפתור השמירה אפור
```

## 5 · הסיבה: למה, לא איפה

`onNew={load}` הגיע מדף **רשימת המשימות**, שם טעינה מחדש היא בדיוק מה שרוצים (הסטטוס מתעדכן ל"בוצעה"). אותה שורה הועתקה לדף **העריכה**, שבו `load` גם **מאפס את הטופס**. כל התראה, על כל משימה, דורסת את מה שהמנהל מקליד, ומסמנת שאין שינויים, כך שאפילו אין לו כפתור שמזכיר לו.

## 6 · התיקון: השינוי הקטן ביותר

כשמגיעה התראה, הדף מרענן את **פרטי המשימה** (כדי שאם *המשימה הזו* הושלמה, הדף יינעל), אבל **לא דורס טופס שיש בו שינויים שלא נשמרו**.
פיתוי שגוי: למחוק את `onNew` מהדף. ככה העריכות נשמרות, אבל אם העובד סיים את *המשימה הזו*, המנהל ממשיך לערוך משימה שכבר נעולה בשרת. זה תיקון של הסימפטום ושבירה של התנהגות אחרת.

התיקון בוצע על ידי סוכן התיקון מתוך הכרטיס [DBG-1](../tickets/DBG-1-unsaved-edits-wiped-by-notification.md), והדוח שלו נמצא שם.

## 7 · הוכחה ונעילה

- הבדיקה `node debug/checks/case1-unsaved-edits.cjs` נכשלה לפני התיקון (`FAIL: the unsaved edits were wiped`) ועוברת אחריו.
- **הבדיקה נשארת.** לדפים אין אצלנו בדיקות יחידה, לכן נוספה גם שורה לרשימת הבדיקות הידנית: **U-08** ב-[ux-checklist.md](../qa/ux-checklist.md) עם התרחיש "התראה מגיעה באמצע עריכה".
- **שורה ל-CLAUDE.md** (מה למדנו): "פונקציה שמרעננת דף עם טופס לא דורסת שינויים שלא נשמרו."

## הבריף שהייתי נותן ל-Claude Code

```
Bug: a manager's unsaved edits on /manager/tasks/<id> are wiped when a
"בוצע!" notification arrives for ANY task.

Steps: 1) as m1 open task A, change the title and the private notes, do not
save. 2) as e1 complete a different task B. 3) wait 5 seconds.
Expected: the typed title and notes are still on screen; Save is enabled.
Actual: the form is reset to the saved values and Save is disabled.
Evidence: no PATCH is sent; GET /api/tasks/<A> fires in the same second as
GET /api/notifications. Console is empty.
Suspect: ManagerNav onNew={load} on the task page; load() calls setForm().

Before you change anything: explain the cause in two sentences.
Then: run `node debug/checks/case1-unsaved-edits.cjs` and show it FAIL.
Make the smallest change in the page. Do not remove the refresh: if THIS task
was completed, the page must still lock. Then show the check PASS, and
`npm test` and `npm run lint` passing.
```
