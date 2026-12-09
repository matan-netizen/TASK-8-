id: QA-011
title: להציג הודעה כשסימון "הכל כנקרא" בהתראות נכשל, במקום לבלוע את השגיאה בשקט
rule: U-01
severity: low
agent_ready: yes
status: backlog
triage: accepted · Backlog (low). Not this week.

## What should happen
> **U-01 · כל פעולה עונה** | אחרי לחיצה המשתמש רואה שמשהו קרה: טעינה, הצלחה או שגיאה.

## What happens
בלחיצה על "סימון הכל כנקרא", אם הבקשה לשרת נכשלת השגיאה נבלעת (`catch(() => undefined)`) ואין שום הודעה; גם בזמן הבקשה אין סימן טעינה, והכפתור לא ננעל.

## Evidence (from this run, reproduced twice from clean data)
קריאת קוד — `src/components/NotificationsBell.tsx`:
```
52  async function markAll() {
53    await api("/api/notifications/read", { body: {} }).catch(() => undefined);
54    load();
55  }
...
77  <button onClick={markAll} className="text-xs text-indigo-700 hover:underline">
78    סימון הכל כנקרא
79  </button>
```
גם `load()` עצמו בולע שגיאות (`src/components/NotificationsBell.tsx:31-33`), כך שבכשל המונה פשוט לא משתנה, בלי הסבר.

## Done when
כשהבקשה ל-`/api/notifications/read` נכשלת, המנהל רואה בחלון ההתראות הודעה בעברית (למשל "לא הצלחנו לסמן כנקרא. נסו שוב."). בזמן הבקשה הכפתור לא ניתן ללחיצה חוזרת.

## Do not change
- את ההתנהגות בהצלחה (המונה יורד ל-0, ההתראות נשארות "נקראו").
- את הסקר (polling) כל 5 שניות.
