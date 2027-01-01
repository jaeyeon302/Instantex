const { test, expect } = require('@playwright/test');

for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['mobile', { width: 375, height: 812 }],
]) {
  test(`${name}: editor font is 10pt without changing preview`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/Instantex/');
    const sizes = await page.evaluate(() => ({
      editor: getComputedStyle(document.querySelector('#editor')).fontSize,
      preview: getComputedStyle(document.querySelector('#preview')).fontSize,
      help: getComputedStyle(document.querySelector('#editor-help')).fontSize,
    }));
    console.log(`${name} computed sizes: ${JSON.stringify(sizes)}`);
    expect(parseFloat(sizes.editor)).toBeCloseTo(10 * 4 / 3, 4);
    expect(sizes.preview).toBe('16px');
    expect(sizes.help).toBe('12px');
  });
}
