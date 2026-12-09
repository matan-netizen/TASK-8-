id: DBG-1
title: התראה חדשה לא דורסת עריכות שהמנהל עוד לא שמר
rule: U-08
severity: high
agent_ready: yes
status: open
triage: approved · Ready · 2026-12-09
source: Debug Lab, case 1 (debug/case-1-edits-disappeared.md). Found in a real browser; the QA agent marked U-08 as PASS by code reading.

## Why (one sentence)
מנהל שמקליד הערות ומתקן משימה מאבד את כל מה שהקליד, בלי שום הודעה, ברגע שעובד כלשהו מסיים משימה כלשהי.

## What should happen
> **U-08 · מה שהוקלד נשמר** | אחרי שגיאה, הטופס עדיין מחזיק את מה שהמשתמש כתב.
ובאותה רוח: שום אירוע שהמשתמש לא יזם (התראה, רענון) לא מוחק את מה שהוא הקליד.

## What happens
ב-`/manager/tasks/<id>`, כשמגיעה התראה חדשה, `NotificationsBell` קורא ל-`onNew`, שהוא `load` של הדף. `load` מבצע `setForm(toForm(task))` ו-`setDirty(false)`: הטופס חוזר לערכים השמורים, וכפתור השמירה נהיה אפור.

## Evidence
`node debug/checks/case1-unsaved-edits.cjs` against `next start -p 3020`:
```
"before": { "title": "מצגת השקה ללקוח החדש – גרסה מתוקנת", "notes": "לבקש מאבי להוסיף שקף תמחור...", "saveEnabled": true }
"after":  { "title": "להכין מצגת ללקוח חדש", "notes": "", "saveEnabled": false }
FAIL: the unsaved edits were wiped
```
5/5 failures with a completion, 5/5 passes without one. Network: no PATCH; `GET /api/tasks/<A>` fires in the same second as `GET /api/notifications`. Console: empty.
Screenshots: debug/evidence/case1-before.png, debug/evidence/case1-after.png

## Change (from the outside)
When a notification arrives, the task page refreshes the task (status, lock), but keeps the form as typed when there are unsaved changes.

## Done when
- `node debug/checks/case1-unsaved-edits.cjs` prints `PASS` (5 of 5 runs).
- `SKIP_COMPLETE=1 node debug/checks/case1-unsaved-edits.cjs` still prints `PASS`.
- If the completed task IS the open task and there are no unsaved changes, the page shows the completed state ("בוצע!") and the form is locked, as today.
- `npm test`, `npm run lint`, `npx tsc --noEmit` pass.

## Do not change
- The notification polling, the toast, or `NotificationsBell`'s interface for other pages (the task list page must still refresh on a new notification).
- The server.

## Stop and ask
If keeping the typing would let a manager save edits to a task that was completed meanwhile: the server already answers 409 with a Hebrew message. Do not add a new lock flow without asking.
