id: QA-015
title: כל שלילה של דחיפות ("לא כזה דחוף", "לא באמת דחוף", "לא בדחיפות") תיתן low, ולא high
rule: R-07
severity: medium
agent_ready: yes
status: open

triage: approved · Ready · 2026-12-09
## What should happen
> **R-07** | עדיפות נקבעת **רק אם צוינה** במפורש. high: "דחוף", "בדחיפות", "בהקדם", "מיידי", "קריטי", "ASAP". low: כל שלילה של דחיפות ("לא דחוף", "לא ממש דחוף", "כשיש זמן"). medium: "עדיפות בינונית". אחרת `null`. שלילה של דחיפות **לעולם** לא high.

(ציטוט מדויק מ-qa/business-rules.md: "low: כל שלילה של דחיפות (...)" ו"שלילה של דחיפות **לעולם** לא high".)

## What happens
אחרי התיקון של QA-005 רק שלושה נוסחים קבועים של שלילה מזוהים ("לא דחוף", "לא ממש דחוף", "לא כל כך דחוף"). כל שלילה אחרת עם מילה באמצע, או שלילה של "בדחיפות", נשמרת כ-`"priority":"high"`, ההפך ממה שהמנהל כתב.
נמצא בריצת הבדיקה החוזרת של QA-005 (tickets/QA-RECHECK-summary.md). QA-005 עצמו עומד ב-"Done when" שלו. זה אותו סוג תקלה בנוסחים שה-Done when שלו לא כיסה.

## Evidence (from this run, reproduced twice from clean data)
ריצה 1 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא כזה דחוף"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"bc7bf2c5-573e-4b05-bf8f-2a6b431fdade",...,"priority":"high",...}}

$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא באמת דחוף"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"5995d586-1150-4598-a6fa-dab063e4cec6",...,"priority":"high",...}}

$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא בדחיפות"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"23a02799-d8e5-44c7-93a7-28e7c724c1ff",...,"priority":"high",...}}
```
ריצה 2 (אחרי `sh qa/qa.sh reset` נוסף): אותן שלוש בקשות, שוב `"priority":"high"` (משימות a6a9289b-..., 49ce862e-..., 831210f0-...).

לשם השוואה, באותה ריצה: "לא ממש דחוף" ו"לא כל כך דחוף" → low, "זה לא דחוף בכלל" → low, "דחוף" → high, "כשיש זמן" → low, "עדיפות בינונית" → medium, בלי ציון → null. כל אלה תקינים.

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:30`: `/לא\s+(?:ממש\s+|כל\s+כך\s+)?דחוף|כשיש\s+זמן|.../`: רשימה סגורה של מילים בין "לא" ל"דחוף", ואין שלילה של "בדחיפות".

הערה: בסקירת QA-005 נכתב ש"לא כזה דחוף" "מחוץ ל-R-07 כפי שנכתב". הנוסח הנוכחי של R-07 אומר "כל שלילה של דחיפות" ו"לעולם לא high", ולכן לפי החוק זה באג. אם הבעלים מתכוון לרשימה סגורה, צריך לשנות את החוק ולא את הכרטיס.

## Done when
אחרי reset, כל אחת מהבקשות האלה מחזירה 201 עם `"priority":"low"`:
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא כזה דחוף"}'`
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא באמת דחוף"}'`
- `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא בדחיפות"}'`
ואף בקשה עם שלילה של מילת דחיפות לא מחזירה `"priority":"high"`.

## Do not change
- "דחוף"/"בדחיפות"/"בהקדם"/"מיידי"/"קריטי"/"ASAP" בלי שלילה → high; "לא דחוף"/"לא ממש דחוף"/"לא כל כך דחוף"/"כשיש זמן" → low; "עדיפות בינונית" → medium; בלי ציון → null.
- את זיהוי המועד והתוצר.
- את qa/business-rules.md.
