id: QA-012
title: מועד שנכתב בלי "עד" ("להגיש ביום חמישי") נשמר כמועד היעד
rule: R-06 (updated after questions-for-owner #3)
severity: medium
agent_ready: yes
status: backlog
triage: accepted · Backlog · filed by the owner from QA question #3. Not this week (Ready is full).

## What happens
"להגיש את דוח המכירות ביום חמישי" → `deadline: null` and the question "האם יש מועד יעד?", although the manager said when.
## Done when
`sh qa/qa.sh call m1 POST /api/tasks '{"description":"להגיש את דוח המכירות ביום חמישי"}'` → `"deadline":"ביום חמישי"`, and no deadline question.
