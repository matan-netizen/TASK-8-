/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run with `node`, not part of the app */
/**
 * QA-009 (U-04): the manager's task form must stop values the server would refuse.
 * Server limits (src/lib/services.ts updateTaskSchema): objective 2000,
 * instructions 8000, deliverable 2000, steps / clarification questions:
 * up to 20 lines, up to 500 characters per line.
 *
 *   npm run build && npx next start -p 3022      (in another terminal)
 *   BASE=http://localhost:3022 node debug/checks/qa009-task-form-limits.cjs
 *
 * Exit code 0 = the page enforces/shows every limit, 1 = it does not.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3020';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'he-IL' });
  await ctx.request.post(BASE + '/api/session', { data: { userId: 'm1' } });
  const T = (await (await ctx.request.post(BASE + '/api/tasks', { data: { description: 'להכין מצגת ללקוח חדש עד יום ראשון' } })).json()).task;
  const page = await ctx.newPage();
  const patches = [];
  page.on('request', r => { if (r.method() === 'PATCH' && r.url().includes('/api/tasks/')) patches.push(r.url()); });
  await page.goto(BASE + `/manager/tasks/${T.id}`);
  const ta = page.locator('textarea');
  await ta.nth(5).waitFor();
  // textareas in order: objective, instructions, steps, deliverable, clarificationQuestions, managerNotes
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok, detail });

  for (const [i, name, max] of [[0, 'objective', 2000], [1, 'instructions', 8000], [3, 'deliverable', 2000]]) {
    await ta.nth(i).fill('א'.repeat(max + 50));
    const len = (await ta.nth(i).inputValue()).length;
    check(`${name}: cannot hold more than ${max}`, len <= max, `length after fill = ${len}`);
  }
  // put the long fields back to valid values
  for (const i of [0, 1, 3]) await ta.nth(i).fill('ערך תקין');

  const card = await page.locator('fieldset').innerText();
  check('page shows the 20-line / 500-char limit', card.includes('20') && card.includes('500'), 'fieldset text mentions 20 and 500');

  const saveBtn = page.getByRole('button', { name: 'שמירת שינויים' });
  const tryInvalid = async (label, idx, value) => {
    await ta.nth(idx).fill(value);
    const before = patches.length;
    await saveBtn.click();
    await page.waitForTimeout(1200);
    const alert = (await page.locator('[role=alert]').allInnerTexts()).join(' | ');
    const sent = patches.length - before;
    check(`${label}: not sent`, sent === 0, `PATCH requests = ${sent}`);
    check(`${label}: Hebrew message`, /[֐-׿]/.test(alert), `alert = "${alert}"`);
    await ta.nth(idx).fill('');
  };
  await tryInvalid('steps: 21 lines', 2, Array.from({ length: 21 }, (_, k) => `שלב ${k + 1}`).join('\n'));
  await tryInvalid('steps: line of 501', 2, 'ש'.repeat(501));
  await tryInvalid('questions: 21 lines', 4, Array.from({ length: 21 }, (_, k) => `שאלה ${k + 1}?`).join('\n'));
  await tryInvalid('questions: line of 501', 4, 'ש'.repeat(501));

  await browser.close();
  for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name} (${r.detail})`);
  const pass = results.every(r => r.ok);
  console.log(pass ? 'PASS: the form enforces the server limits' : 'FAIL: the form lets through values the server refuses');
  process.exit(pass ? 0 : 1);
})();
