const {test, expect} = require('@playwright/test');

test.beforeEach(async ({page}) => { await page.goto('/Instantex/'); });

test('space completes the first suggestion without inserting a space', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\beg');
  await expect(page.getByRole('option', {name:'\\begin'})).toBeVisible();
  await editor.press('Space');
  await expect(editor).toHaveValue('\\begin');
  await expect(page.locator('#suggestions')).toBeHidden();
});

test('space completes the selected suggestion', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\s');
  await editor.press('ArrowDown');
  const command = await page.locator('#suggestions [aria-selected="true"]').textContent();
  await editor.press('Space');
  await expect(editor).toHaveValue(command);
});

test('space remains a normal space without a visible suggestion', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('plain');
  await editor.press('Space');
  await expect(editor).toHaveValue('plain ');
});

test('space does not trigger autocomplete during IME composition', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\beg');
  const prevented = await editor.evaluate(el => {
    const event = new KeyboardEvent('keydown', {key:' ', isComposing:true, bubbles:true, cancelable:true});
    el.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(editor).toHaveValue('\\beg');
});
