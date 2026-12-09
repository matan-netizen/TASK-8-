/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run with `node`, not part of the app */
/**
 * Debug Lab, case 1, the other side (DBG-1 "Done when", third bullet).
 *
 * A manager has task A open and has typed NOTHING. An employee completes
 * task A itself. When the notification arrives, the page must still refresh:
 * it shows the completed state ("בוצע!") and the form is locked.
 *
 *   npm run build && npx next start -p 3020      (in another terminal)
 *   node debug/checks/case1-completed-open-task.cjs
 *
 * Exit code 0 = the page shows the task as completed and locked, 1 = it does not.
 */
const { chromium, request } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3020';
(async () => {
  const browser = await chromium.launch();
  const mgr = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'he-IL' });
  await mgr.request.post(BASE + '/api/session', { data: { userId: 'm1' } });
  const emp = await request.newContext(); await emp.post(BASE + '/api/session', { data: { userId: 'e1' } });
  const A = (await (await mgr.request.post(BASE + '/api/tasks', { data: { description: 'להכין מצגת ללקוח חדש עד יום ראשון' } })).json()).task;
  await mgr.request.post(BASE + `/api/tasks/${A.id}/assign`, { data: { assigneeId: 'e1' } });
  const page = await mgr.newPage();
  await page.goto(BASE + `/manager/tasks/${A.id}`);
  await page.locator('textarea').nth(5).waitFor();
  await page.waitForTimeout(700);
  const titleInput = page.locator('input').first();
  const before = { done: await page.getByText('בוצע! · הושלמה').count(), locked: await titleInput.isDisabled() };
  await emp.post(BASE + `/api/tasks/${A.id}/complete`, { data: {} });
  await page.waitForTimeout(7000);
  const after = { done: await page.getByText('בוצע! · הושלמה').count(), locked: await titleInput.isDisabled() };
  console.log(JSON.stringify({ before, after }, null, 1));
  await browser.close();
  const ok = before.done === 0 && !before.locked && after.done > 0 && after.locked;
  console.log(ok ? 'PASS: the open task shows as completed and locked' : 'FAIL: the open task did not refresh to completed and locked');
  process.exit(ok ? 0 : 1);
})();
