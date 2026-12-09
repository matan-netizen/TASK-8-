/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run with `node`, not part of the app */
/**
 * Debug Lab, case 1, reviewer check for DBG-1: with unsaved edits on task A,
 * the manager follows the "בוצע!" toast to task B. The page must show task B's
 * own values, never A's unsaved typing (otherwise Save would write A's text
 * into B).   node debug/checks/case1-toast-to-other-task.cjs
 */
const { chromium, request } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3020';
(async () => {
  const browser = await chromium.launch();
  const mgr = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await mgr.request.post(BASE + '/api/session', { data: { userId: 'm1' } });
  const emp = await request.newContext(); await emp.post(BASE + '/api/session', { data: { userId: 'e1' } });
  const A = (await (await mgr.request.post(BASE + '/api/tasks', { data: { description: 'להכין מצגת ללקוח חדש עד יום ראשון' } })).json()).task;
  const B = (await (await mgr.request.post(BASE + '/api/tasks', { data: { description: 'תכין דוח מכירות עד יום חמישי' } })).json()).task;
  await mgr.request.post(BASE + `/api/tasks/${B.id}/assign`, { data: { assigneeId: 'e1' } });
  const page = await mgr.newPage();
  await page.goto(BASE + `/manager/tasks/${A.id}`);
  const title = page.locator('input').first();
  await title.waitFor();
  await title.fill('טקסט שהוקלד במשימה A ולא נשמר');
  await emp.post(BASE + `/api/tasks/${B.id}/complete`, { data: {} });
  await page.getByRole('link', { name: 'לצפייה במשימה' }).click({ timeout: 15000 });
  await page.waitForURL(`**/manager/tasks/${B.id}`);
  await page.waitForTimeout(2000);
  const shown = await title.inputValue();
  console.log(JSON.stringify({ taskB: B.title, shownOnBPage: shown }));
  await browser.close();
  const ok = shown === B.title;
  console.log(ok ? 'PASS: task B shows its own values' : 'FAIL: task B shows task A\'s unsaved typing');
  process.exit(ok ? 0 : 1);
})();
