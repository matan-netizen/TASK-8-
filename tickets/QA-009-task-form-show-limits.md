id: QA-009
title: להגביל בטופס עריכת המשימה את אורך המטרה, ההנחיות, השלבים, התוצר ושאלות ההבהרה כמו בשרת
rule: U-04
severity: medium
agent_ready: yes
status: open
triage: approved · Ready · 2026-12-09

## What should happen
> **U-04 · הדף מונע את הטעות** | אם השרת יסרב לערך (למשל טקסט ארוך מדי), הדף לא מאפשר לשלוח אותו או מראה את המגבלה.

## What happens
בטופס המנהל, רק לשדה הכותרת (120), המועד (100) וההערות (4000) יש `maxLength`. לשדות האחרים יש מגבלה בשרת, אבל הדף לא מונע ולא מציג אותה, כך שהמנהל מגלה את המגבלה רק אחרי שמירה שנכשלה (ולשלבים — בהודעה באנגלית, ראו QA-008).

## Evidence (from this run, reproduced twice from clean data)
מגבלות השרת — `src/lib/services.ts:75-81`:
```
75    objective: shortText("מטרה", 2000),
76    instructions: shortText("הנחיות", 8000),
77    steps: z.array(z.string().trim().min(1).max(500)).max(20, "יותר מדי שלבים"),
78    deliverable: shortText("תוצר", 2000),
...
81    clarificationQuestions: z.array(z.string().trim().min(1).max(500)).max(20),
```
השדות בדף בלי מגבלה — `src/app/manager/tasks/[id]/page.tsx`:
```
244  <textarea rows={2} className={inputClass} value={form.objective} ... />
247  <textarea rows={4} className={inputClass} value={form.instructions} ... />
249  <Field label="שלבים מוצעים" hint="שלב אחד בכל שורה">
250  <textarea rows={5} className={inputClass} value={form.steps} ... />
253  <textarea rows={2} className={inputClass} value={form.deliverable} ... />
281  <Field label="שאלות הבהרה פתוחות" hint="גלוי רק למנהל · שאלה בכל שורה">
282  <textarea rows={3} className={inputClass} value={form.clarificationQuestions} ... />
```
(לעומת `241 ... maxLength={120}` לכותרת.)
השרת אכן מסרב: `m1 PATCH .../{"steps":["<501 תווים>"]}` → 400 (בשתי הריצות, ראו QA-008).

## Done when
בדף עריכת המשימה: אי אפשר להקליד יותר מ-2000 תווים במטרה ובתוצר, יותר מ-8000 בהנחיות; ולשלבים ולשאלות ההבהרה הדף מציג את המגבלה (עד 20 שורות, עד 500 תווים לשורה) ולא שולח ערך שחורג ממנה, אלא מציג הודעה בעברית לפני השליחה.

## Do not change
- את המגבלות בשרת.
- את ה-`maxLength` הקיימים (כותרת, מועד, הערות).
