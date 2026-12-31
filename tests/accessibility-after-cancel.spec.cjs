const {test, expect} = require('@playwright/test');

test('nonpointer activation works immediately after a cancelled touch', async ({page}) => {
  await page.goto('/Instantex/');
  const editor = page.locator('#editor');
  await editor.fill('\\beg');
  const option = page.getByRole('option', {name:'\\begin', exact:true});
  await option.evaluate(button => {
    const r = button.getBoundingClientRect();
    const options = {bubbles:true, cancelable:true, pointerType:'touch', pointerId:9, isPrimary:true, clientX:r.left + r.width / 2, clientY:r.top + r.height / 2};
    button.dispatchEvent(new PointerEvent('pointerdown', options));
    button.dispatchEvent(new PointerEvent('pointercancel', options));
    button.click();
  });
  await expect(editor).toHaveValue('\\begin');
});

test('a pointer-like compatibility click after cancellation does not complete text', async ({page}) => {
  await page.goto('/Instantex/');
  const editor = page.locator('#editor');
  await editor.fill('\\beg');
  const option = page.getByRole('option', {name:'\\begin', exact:true});
  await option.evaluate(button => {
    const r = button.getBoundingClientRect();
    const options = {bubbles:true, cancelable:true, pointerType:'touch', pointerId:9, isPrimary:true, clientX:r.left + r.width / 2, clientY:r.top + r.height / 2};
    button.dispatchEvent(new PointerEvent('pointerdown', options));
    button.dispatchEvent(new PointerEvent('pointercancel', options));
    button.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, detail:1}));
  });
  await expect(editor).toHaveValue('\\beg');
  await option.evaluate(button => button.click());
  await expect(editor).toHaveValue('\\begin');
});
