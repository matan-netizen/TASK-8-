id: QA-005
title: "לא ממש דחוף" לא יסומן כעדיפות גבוהה
rule: R-07
severity: medium
agent_ready: yes
status: open
triage: approved · Ready · 2026-12-09 · owner answered: "לא ממש דחוף" = low (questions-for-owner #1)

~~שאלה לבעלים (שורה אחת):~~ נענתה: האם "לא ממש דחוף" (ושלילות דומות כמו "לא כל כך דחוף") הוא `low` או `null`?

## What should happen
> **R-07** | עדיפות נקבעת **רק אם צוינה** במפורש ("דחוף" = high, "לא דחוף" = low, "עדיפות בינונית" = medium). אחרת `null`. "לא דחוף" הוא low ולא high.

## What happens
כשהמנהל כותב "לא ממש דחוף", המשימה נשמרת עם `"priority":"high"` — ההפך ממה שהמנהל אמר. רק הצירוף המדויק "לא דחוף" מזוהה כשלילה.

## Evidence (from this run, reproduced twice from clean data)
ריצה 2 (אחרי `sh qa/qa.sh reset`):
```
$ sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא ממש דחוף"}'
POST /api/tasks as m1 -> status: 201
{"task":{"id":"863e3631-3dd4-4a3e-aeba-6adcf6b83fe0",...,"title":"להכין דוח מכירות רבעוני , לא ממש",...,"deadline":"עד מחר","priority":"high",...}}
```
ריצה 1: אותה בקשה → `"priority":"high"` (משימה faac2381-144c-4694-ad74-29c43e388786).

לשם השוואה (ריצה 1): "…לא דחוף" → `"priority":"low"`; "…דחוף" → `"high"`; "…עדיפות בינונית" → `"medium"`; בלי ציון → `null`. כל אלה תקינים.

מקור בקוד (לעיון בלבד): `src/lib/demo-ai.ts:30-31` — `לא\s+דחוף` נבדק רק כצירוף צמוד, ואחר כך כל הופעה של "דחוף" מחזירה high.

## Done when
אחרי reset, `sh qa/qa.sh call m1 POST /api/tasks '{"description":"להכין דוח מכירות רבעוני עד מחר, לא ממש דחוף"}'` מחזיר 201 עם `"priority":"low"` (הבעלים ענה: שלילה של דחיפות = low. ראו questions-for-owner #1 ו-R-07 המעודכן). גם "לא כל כך דחוף" → `low`.

## Do not change
- "דחוף" → high, "לא דחוף" → low, "עדיפות בינונית" → medium, בלי ציון → null.
- את זיהוי המועד.
