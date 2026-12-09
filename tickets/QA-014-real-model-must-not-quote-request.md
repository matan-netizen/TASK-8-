id: QA-014
title: במצב AI אמיתי, ההנחיה למודל אוסרת לצטט את הבקשה המקורית בשדות שהעובד רואה
rule: R-14
severity: high
agent_ready: yes
status: backlog
triage: accepted · Backlog · raised by the fix agent in its QA-001 report ("Not changed"). Needs an API key to measure, so it waits for one.

## Why
QA-001 fixed the demo mode only. With ANTHROPIC_API_KEY the model writes `instructions` itself, and ANALYZE_SYSTEM (src/lib/ai.ts) never says not to quote the request.

## Done when
- ANALYZE_SYSTEM says: do not quote the manager's request verbatim in the fields; restate what must be done.
- A new eval case in evals/cases.mts checks that no employee-visible field contains the whole request.
- `ANTHROPIC_API_KEY=... npm run eval` passes at 90% or more, and the new case passes.

## Do not change
The demo mode (fixed in QA-001).
