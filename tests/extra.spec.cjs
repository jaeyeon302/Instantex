import { test, expect } from '@playwright/test';
test('copies a real PNG to Chromium clipboard', async ({page,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/Instantex/'); await expect(page.locator('#copy')).toBeEnabled();
  await page.locator('#copy').click(); await expect(page.locator('#toast')).toContainText('Copied');
  const types = await page.evaluate(async () => (await navigator.clipboard.read())[0].types);
  expect(types).toContain('image/png');
});
test('untrusted TeX cannot insert executable HTML', async ({page}) => {
  await page.goto('/Instantex/'); await expect(page.locator('#copy')).toBeEnabled();
  await page.locator('#editor').fill('\\htmlClass{test}{x}<img src=x onerror=alert(1)>');
  await expect(page.locator('#render-status')).toContainText('Invalid');
  await expect(page.locator('#preview img')).toHaveCount(0);
});
