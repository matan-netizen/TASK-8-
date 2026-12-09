id: QA-005
title: "לא ממש דחוף" לא יסומן כעדיפות גבוהה
rule: R-07
severity: medium
agent_ready: yes
status: closed (done)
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

## Fix report
status: fixed-needs-review
Root cause:   extractPriority recognised a negation of urgency only as the adjacent phrase "לא דחוף", so any word between "לא" and "דחוף" made the low check miss. The next check then matched the bare word "דחוף" anywhere and returned high, the opposite of what the manager wrote.
Changed:      src/lib/demo-ai.ts:30, `/לא\s+דחוף|כשיש\s+זמן|...` -> `/לא\s+(?:ממש\s+|כל\s+כך\s+)?דחוף|כשיש\s+זמן|...` (the rest of the line is unchanged). Covers the words R-07 lists ("לא ממש דחוף") and the "Done when" case "לא כל כך דחוף".
Test added:   tests/priority.test.ts: "QA-005 / R-07: a negation of urgency is low, never high" > '"לא ממש דחוף" and "לא כל כך דחוף" are low' (through createTask in the service layer, demo mode). A second test pins the unchanged cases: "דחוף" high, "לא דחוף" low, "כשיש זמן" low, "עדיפות בינונית" medium, none -> null. It failed first:
              `AssertionError: expected 'high' to be 'low'` (tests/priority.test.ts:25, Tests 1 failed | 1 passed)
Proof:        The "Done when" request ("להכין דוח מכירות רבעוני עד מחר, לא ממש דחוף") and "לא כל כך דחוף" both give priority "low" through createTask (the new test; qa.sh not used, per instructions). Full suite: `npx vitest run` 7 files, 50/50 passed. `npx tsx evals/run.mts`: 14/14 cases, 58/58 checks (100%). `npm run lint`: clean. `npx tsc --noEmit` (after `npx next typegen`): no errors.
Not changed:  - The title still keeps a ", לא ממש" fragment ("להכין דוח מכירות רבעוני , לא ממש"): cleanTitle strips only the urgency word. No rule covers title cleanup of priority phrases, so it is left for the owner/a separate ticket.
              - Other negation wordings (e.g. "לא כזה דחוף", "לא באמת דחוף") are not covered: R-07 lists only "לא דחוף", "לא ממש דחוף" and "כשיש זמן", and the ticket adds "לא כל כך דחוף". A general "any negation" detector would be a bigger change than this ticket.
              - Deadline detection and the high/medium/null patterns are untouched. qa/business-rules.md not edited.

## Review (person, gate 2)
- Read the diff: one regex in `extractPriority` plus a test that pins all the other priorities. It is the smallest change, and the test failed first.
- I agree with the agent's "Not changed" section. "לא כזה דחוף" is outside R-07 as written. It is a question for the owner (should every negation count as low?), not a reason to widen the fix on my own.
- The leftover title fragment ", לא ממש" is real but has no rule. Left in the backlog as an observation.
- status after review: merged, waiting for the QA agent's re-check

## Closed (person) · 2026-12-09
The QA agent re-check passed: tickets/QA-RECHECK-summary.md. The Done when was met, but the variations found more wordings of the same rule. That is **QA-015**. My review was wrong: I called "לא כזה דחוף" out of scope, but R-07 says "כל שלילה". The rule decides, not the reviewer.
