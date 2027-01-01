const {test, expect} = require('@playwright/test');

test.beforeEach(async ({page}) => { await page.goto('/Instantex/'); });

test('environment completion inserts a pair and types on the empty line', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  await expect(page.getByRole('option', {name: 'matrix', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('\\begin{matrix}\n\n\\end{matrix}');
  expect(await editor.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([15, 15]);
  await editor.pressSequentially('x');
  await expect(editor).toHaveValue('\\begin{matrix}\nx\n\\end{matrix}');
});

test('commented begin completes without inserting an active end', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('% \\begin{mat}');
  await editor.evaluate(el => { el.setSelectionRange(12, 12); el.dispatchEvent(new Event('input', {bubbles: true})); });
  await expect(page.getByRole('option', {name: 'matrix', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('% \\begin{matrix}');
  expect(await editor.evaluate(el => el.selectionStart)).toBe(16);
});

test('spaced nested closing commands are reused', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat}\n\\begin{cases}\nx\n\\end {cases}\n\\end {matrix}');
  await editor.evaluate(el => { el.setSelectionRange(10, 10); el.dispatchEvent(new Event('input', {bubbles: true})); });
  await expect(page.getByRole('option', {name: 'matrix', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('\\begin{matrix}\n\n\\begin{cases}\nx\n\\end {cases}\n\\end {matrix}');
  expect(await editor.evaluate(el => el.selectionStart)).toBe(15);
});

for (const [name, input, cursor, option, expected] of [
  ['array column specification', '\\begin{arr}{cc}', 10, 'array', '\\begin{array}{cc}\n\n\\end{array}'],
  ['unclosed existing body', '\\begin{mat}\na & b', 10, 'matrix', '\\begin{matrix}\na & b'],
  ['enclosing same-name environment', '\\begin{matrix}\n\\begin{mat}\nx\n\\end{matrix}', 25, 'matrix', '\\begin{matrix}\n\\begin{matrix}\nx\n\\end{matrix}']
]) {
  test(`completion preserves ${name}`, async ({page}) => {
    const editor = page.locator('#editor');
    await editor.fill(input);
    await editor.evaluate((el, pos) => { el.setSelectionRange(pos, pos); el.dispatchEvent(new Event('input', {bubbles: true})); }, cursor);
    await expect(page.getByRole('option', {name: option, exact: true})).toBeVisible();
    await editor.press('Tab');
    await expect(editor).toHaveValue(expected);
  });
}

for (const [outer, input, cursor, expected, caret] of [
  ['different-name', '\\begin{aligned}\n\\begin{mat}\n\\end{aligned} tail', 26, '\\begin{aligned}\n\\begin{matrix}\n\n\\end{matrix}\n\\end{aligned} tail', 31],
  ['same-name', '\\begin{matrix}\n\\begin{mat}\n\\end{matrix} tail', 25, '\\begin{matrix}\n\\begin{matrix}\n\n\\end{matrix}\n\\end{matrix} tail', 30]
]) {
  test(`fresh nested ${outer} environment inserts before outer end`, async ({page}) => {
    const editor = page.locator('#editor');
    await editor.fill(input);
    await editor.evaluate((el, pos) => { el.setSelectionRange(pos, pos); el.dispatchEvent(new Event('input', {bubbles: true})); }, cursor);
    await expect(page.getByRole('option', {name: 'matrix', exact: true})).toBeVisible();
    await editor.press('Tab');
    await expect(editor).toHaveValue(expected);
    expect(await editor.evaluate(el => el.selectionStart)).toBe(caret);
  });
}

test('fresh array completion places the cursor inside the pair', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{arr');
  await expect(page.getByRole('option', {name: 'array', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('\\begin{array}\n\n\\end{array}');
  expect(await editor.evaluate(el => el.selectionStart)).toBe(14);
});

test('whitespace-separated array columns keep subsequent typing in the body', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{arr}\n{cc}\na & b\n\\end{array}');
  await editor.evaluate(el => { el.setSelectionRange(10, 10); el.dispatchEvent(new Event('input', {bubbles: true})); });
  await expect(page.getByRole('option', {name: 'array', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('\\begin{array}\n{cc}\n\na & b\n\\end{array}');
  expect(await editor.evaluate(el => el.selectionStart)).toBe(19);
  await editor.pressSequentially('x');
  await expect(editor).toHaveValue('\\begin{array}\n{cc}\nx\na & b\n\\end{array}');
});

test('existing closing environment is reused', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat}\n\n\\end{matrix}');
  await editor.evaluate(el => { el.setSelectionRange(10, 10); el.dispatchEvent(new Event('input', {bubbles: true})); });
  await expect(page.getByRole('option', {name: 'matrix', exact: true})).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveValue('\\begin{matrix}\n\n\\end{matrix}');
  expect(await editor.evaluate(el => el.selectionStart)).toBe(15);
});
