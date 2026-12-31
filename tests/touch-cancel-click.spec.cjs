const {test, expect} = require('@playwright/test');

test('first mouse click completes after a touch is cancelled while editor stays focused', async ({page}) => {
  await page.goto('/Instantex/');
  const editor = page.locator('#editor');
  await editor.fill('\\beg');
  const option = page.getByRole('option', {name:'\\begin', exact:true});
  await expect(option).toBeVisible();
  await option.evaluate(button => {
    const r = button.getBoundingClientRect();
    const opts = {bubbles:true, cancelable:true, pointerType:'touch', pointerId:9, isPrimary:true, clientX:r.left + r.width / 2, clientY:r.top + r.height / 2};
    button.dispatchEvent(new PointerEvent('pointerdown', opts));
    button.dispatchEvent(new PointerEvent('pointercancel', opts));
  });
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('\\beg');
  await option.click();
  await expect(editor).toHaveValue('\\begin');
});
