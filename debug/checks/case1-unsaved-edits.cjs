/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run with `node`, not part of the app */
/**
 * Debug Lab, case 1: "my edits disappeared". A check that passes or fails.
 *
 * A manager types into task A without saving. An employee completes task B.
 * When the "בוצע!" notification arrives, the manager's typing must still be
 * on screen (UX U-08).
 *
 *   npm run build && npx next start -p 3020      (in another terminal)
 *   node debug/checks/case1-unsaved-edits.cjs [screenshot-folder]
 *
 * Exit code 0 = the edits survived, 1 = they were lost.
 */
const { chromium, request } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3020';
const OUT = process.argv[2] || require('os').tmpdir();
(async () => {
  const browser = await chromium.launch();
  const mgr = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'he-IL' });
  await mgr.request.post(BASE + '/api/session', { data: { userId: 'm1' } });
  const emp = await request.newContext(); await emp.post(BASE + '/api/session', { data: { userId: 'e1' } });
  const A = (await (await mgr.request.post(BASE + '/api/tasks', { data: { description: 'להכין מצגת ללקוח חדש עד יום ראשון' } })).json()).task;
  const B = (await (await mgr.request.post(BASE + '/api/tasks', { data: { description: 'תכין דוח מכירות עד יום חמישי' } })).json()).task;
  await mgr.request.post(BASE + `/api/tasks/${B.id}/assign`, { data: { assigneeId: 'e1' } });
  const page = await mgr.newPage();
  const net = [];
  page.on('request', r => { if (r.url().includes('/api/')) net.push(`${new Date().toISOString().slice(11,19)} ${r.method()} ${r.url().replace(BASE,'')}`); });
  page.on('console', m => net.push('console.' + m.type() + ': ' + m.text()));
  await page.goto(BASE + `/manager/tasks/${A.id}`);
  const notes = page.locator('textarea').nth(5);
  await notes.waitFor();
  await page.locator('input').first().fill('מצגת השקה ללקוח החדש – גרסה מתוקנת');
  await notes.fill('לבקש מאבי להוסיף שקף תמחור. לא לשלוח ללקוח לפני שאני מאשר.');
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/case1-before.png' });
  const before = { title: await page.locator('input').first().inputValue(), notes: await notes.inputValue(), saveEnabled: await page.getByRole('button', { name: 'שמירת שינויים' }).isEnabled() };
  net.push('--- employee e1 completes task B now ---');
  if (!process.env.SKIP_COMPLETE) await emp.post(BASE + `/api/tasks/${B.id}/complete`, { data: {} });
  await page.waitForTimeout(7000);
  await page.screenshot({ path: OUT + '/case1-after.png' });
  const after = { title: await page.locator('input').first().inputValue(), notes: await notes.inputValue(), saveEnabled: await page.getByRole('button', { name: 'שמירת שינויים' }).isEnabled() };
  const server = (await (await mgr.request.get(BASE + `/api/tasks/${A.id}`)).json()).task;
  console.log(JSON.stringify({ before, after, serverStillHas: { title: server.title, managerNotes: server.managerNotes } }, null, 1));
  console.log(net.join('\n'));
  await browser.close();
  const kept = after.title === before.title && after.notes === before.notes;
  console.log(kept ? 'PASS: the unsaved edits are still on screen' : 'FAIL: the unsaved edits were wiped');
  process.exit(kept ? 0 : 1);
})();
