const {test, expect, devices} = require('@playwright/test');

test('touch completion preserves the caret before following text', async ({browser}) => {
  const context = await browser.newContext({...devices['iPhone 13'], baseURL:'http://127.0.0.1:8173'});
  try {
    const page = await context.newPage();
    await page.goto('/Instantex/');
    const editor = page.locator('#editor');
    await editor.fill('prefix \\beg suffix');
    await editor.evaluate(el => {el.setSelectionRange(11, 11); el.dispatchEvent(new Event('click'));});
    const option = page.getByRole('option', {name:'\\begin', exact:true});
    await expect(option).toBeVisible();
    await page.evaluate(() => { window.editorClicks = 0; document.querySelector('#editor').addEventListener('click', () => window.editorClicks++); });
    const box = await option.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    expect(await page.evaluate(() => window.editorClicks)).toBe(0);
    await expect(editor).toHaveValue('prefix \\begin suffix');
    await expect(editor).toBeFocused();
    await expect.poll(() => editor.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([13, 13]);
  } finally {await context.close();}
});
