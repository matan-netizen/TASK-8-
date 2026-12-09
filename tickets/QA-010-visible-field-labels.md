id: QA-010
title: להציג תווית גלויה לשדה תיאור המשימה, לשדה הצ'אט ולשדות החיפוש במאגר (לא רק placeholder)
rule: U-03
severity: low
agent_ready: yes
status: backlog
triage: accepted · Backlog (low). Not this week.

## What should happen
> **U-03 · לשדות יש שם גלוי** | תווית נשארת על המסך בזמן ההקלדה. placeholder אינו תווית.

## What happens
בשלושה מקומות התווית מוסתרת (`sr-only`, לקוראי מסך בלבד) והשם היחיד שהמשתמש רואה בשדה הוא ה-placeholder, שנעלם ברגע שמתחילים להקליד.

## Evidence (from this run, reproduced twice from clean data)
קריאת קוד:
- `src/app/manager/page.tsx:103-111` — שדה תיאור המשימה:
  ```
  103  <label htmlFor="desc" className="sr-only">
  104    תיאור המשימה
  ...
  111    placeholder='לדוגמה: "תכין דוח מכירות של הרבעון האחרון עד יום חמישי, דחוף"'
  ```
- `src/components/ChatPanel.tsx:151-160` — שדה הצ'אט (מנהל ועובד):
  ```
  151  <label htmlFor={`chat-${taskId}`} className="sr-only">
  152    הודעה
  ...
  160    placeholder="כתבו הודעה..."
  ```
- `src/app/manager/knowledge/page.tsx:139-152` — חיפוש במאגר ובחירת פרויקט:
  ```
  139  <label htmlFor="kb-q" className="sr-only">
  140    חיפוש
  ...
  148    placeholder="לדוגמה: הודעות לקבוצה החיצונית"
  150  <label htmlFor="kb-project" className="sr-only">
  ```
(לעומת זאת, בטופס עריכת המשימה `src/app/manager/tasks/[id]/page.tsx:54-61` יש תוויות גלויות — תקין.)

## Done when
בדף המנהל, בצ'אט ובדף המאגר, מעל/ליד כל אחד מהשדות האלה מופיעה תווית בעברית שנשארת על המסך גם אחרי שמתחילים להקליד.

## Do not change
- את ה-`id`/`htmlFor` (נגישות לקוראי מסך).
- את ה-placeholder כדוגמה (מותר להשאיר בנוסף לתווית).
