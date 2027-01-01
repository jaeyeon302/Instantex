const {test, expect} = require('@playwright/test');

test('initial example renders the exact voltage equation in the right preview', async ({page}) => {
  await page.goto('/Instantex/');
  const editor = page.locator('#editor');
  const expected = [
    String.raw`\mathbf{v}_{dqs}^e`,
    String.raw`=R_s\mathbf{i}_{dqs}^e`,
    String.raw`+\frac{d}{dt}\mathbf{\lambda}_{dqs}^e`,
    String.raw`+\omega_e\mathbf{J}\mathbf{\lambda}_{dqs}^e`,
  ].join('\n');
  await expect(editor).toHaveValue(expected);
  await expect(page.locator('#preview svg')).toBeVisible();
  await expect(page.locator('#preview [data-mml-node="msubsup"]')).toHaveCount(4);
  await expect(page.locator('#preview [data-mml-node="merror"]')).toHaveCount(0);
  await expect(page.locator('#render-status')).toHaveText('');
  const editorBox = await editor.boundingBox();
  const previewBox = await page.locator('#preview').boundingBox();
  expect(previewBox.x).toBeGreaterThan(editorBox.x + editorBox.width);
});
