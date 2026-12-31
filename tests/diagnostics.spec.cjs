const {test, expect} = require('@playwright/test');

test('diagnostics are opt-in and capture only sanitized editor state', async ({page}) => {
  const requests = [];
  page.on('request', request => requests.push({url: request.url(), method: request.method()}));
  await page.goto('/Instantex/');
  await expect(page.locator('#diagnostics')).toHaveCount(0);
  expect(requests.some(r => r.url.includes('diagnostics.js'))).toBe(false);
  await page.goto('/Instantex/?diagnose=1');
  const panel = page.locator('#diagnostics');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS('pointer-events', 'none');
  const editor = page.locator('#editor');
  await editor.fill('SECRET_PRIVATE\\begin{');
  await expect(panel.locator('pre')).toContainText('endsWithBegin');
  await expect(panel.locator('pre')).toContainText('true');
  await expect(panel).not.toContainText('SECRET_PRIVATE');
  await expect(panel).not.toContainText('\\begin{');
  await expect(panel.locator('pre')).toContainText('matches');
  await expect(panel.locator('pre')).toContainText('composing');
  await editor.evaluate(el => {
    el.dispatchEvent(new CompositionEvent('compositionstart', {data:'SECRET_PRIVATE'}));
    el.dispatchEvent(new InputEvent('input', {data:'SECRET_PRIVATE', inputType:'insertCompositionText', isComposing:true}));
    el.dispatchEvent(new CompositionEvent('compositionend', {data:'SECRET_PRIVATE'}));
  });
  let entries = (await panel.locator('pre').innerText()).split('\n').map(JSON.parse);
  expect(entries.some(e => e.event === 'input' && e.isComposing && e.composing && e.trackedComposing)).toBe(true);
  expect(entries.some(e => e.event === 'compositionend' && !e.composing && !e.trackedComposing)).toBe(true);
  expect(await panel.innerText()).not.toContain('SECRET_PRIVATE');
  await editor.evaluate(el => { for (let i=0; i<25; i++) el.dispatchEvent(new Event('keyup')); });
  entries = (await panel.locator('pre').innerText()).split('\n').map(JSON.parse);
  expect(entries).toHaveLength(20);
  expect(requests.filter(r => r.method !== 'GET')).toEqual([]);
});
