id: DBG-1
title: התראה חדשה לא דורסת עריכות שהמנהל עוד לא שמר
rule: U-08
severity: high
agent_ready: yes
status: closed (done)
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

## Fix report
status: fixed-needs-review
Root cause:   The task page passes its own `load` to `ManagerNav onNew`, and `load` was written for the first load: it always rebuilt the form from the server and set "no changes". So every new notification, about any task, replaced what the manager had typed and greyed out Save.
Changed:      src/app/manager/tasks/[id]/page.tsx
              - :5 `import { ..., useEffect, useState }` -> `import { ..., useEffect, useRef, useState }`
              - :78-82 added `dirtyRef` (a ref kept equal to `dirty` by an effect), so `load` can see unsaved changes without changing its identity
              - :92-93 `setForm(toForm(t.task)); setDirty(false);` -> `if (!dirtyRef.current) setForm(toForm(t.task));`
              `load` still refreshes the task (status, lock, assignee, users, projects) on every notification; it only skips rebuilding the form when there are unsaved changes. `setDirty(false)` was dropped because it was a no-op when not dirty and the bug when dirty.
Test added:   The project has no React unit tests, so the failing check is the browser check `debug/checks/case1-unsaved-edits.cjs` (already in the repo). It failed first, against `next start -p 3021` before the fix:
              `"after": { "title": "להכין מצגת ללקוח חדש", "notes": "", "saveEnabled": false }` / `FAIL: the unsaved edits were wiped`
              Added `debug/checks/case1-completed-open-task.cjs` for the third "Done when" bullet: the manager has task A open with no edits, e1 completes task A, after 7 s the page must show "בוצע! · הושלמה" and the form must be disabled. It PASSED before the fix too (it guards against the wrong fix of removing `onNew`).
Proof:        After rebuild + restart on port 3021:
              - `node debug/checks/case1-unsaved-edits.cjs` -> PASS 5 of 5 (title and notes kept, Save still enabled; the network log still shows `GET /api/tasks/<A>` right after `GET /api/notifications`, so the refresh still happens)
              - `SKIP_COMPLETE=1 node debug/checks/case1-unsaved-edits.cjs` -> PASS
              - `node debug/checks/case1-completed-open-task.cjs` -> PASS (`"after": { "done": 1, "locked": true }`)
              - `npx vitest run` -> 5 files, 41 tests passed; `npx eslint src tests` -> clean; `npx tsc --noEmit` -> clean
Not changed:  - `NotificationsBell`, `ManagerNav`, the polling, the toast, the task list page and the server (ticket: "Do not change").
              - `load` still calls `setAssignee(...)` on every notification, so an assignee picked in the dropdown but not yet assigned is reset. It is a selection, not typing, and the ticket is about the form; left for a separate ticket if wanted.
              - If THIS task is completed while the manager has unsaved edits, the page now shows "בוצע!" and locks the fieldset (Save and Assign are hidden), with the typed text still visible but not saveable. No new lock flow or warning was added (ticket: "Stop and ask"); the server's 409 is unchanged and cannot be reached from the locked page.
              - qa/business-rules.md and qa/ux-checklist.md not touched; no existing test changed.


## Review (person)
reviewer: Claude for the owner · merged into task13-agile-qa-debug (c705328)
Read the page diff. Reviewer worry: with unsaved edits on task A, following the toast to task B could keep A's typing on B's form, and Save would write it into B. Wrote debug/checks/case1-toast-to-other-task.cjs to test that: PASS (Next.js remounts the page for a new id). Re-ran case1-unsaved-edits 3/3 PASS and case1-completed-open-task PASS on a fresh build.
status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. Checked by a person on a clean build: debug/evidence/final-browser-checks.txt.
