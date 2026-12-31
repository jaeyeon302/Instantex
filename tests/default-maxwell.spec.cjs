const {test, expect} = require('@playwright/test');

test('initial example renders all four Maxwell equations', async ({page}) => {
  await page.goto('/Instantex/');
  const editor = page.locator('#editor');
  const input = await editor.inputValue();
  expect(input).toContain('\\nabla \\cdot \\mathbf{E} &= \\frac{\\rho}{\\varepsilon_0}');
  expect(input).toContain('\\nabla \\cdot \\mathbf{B} &= 0');
  expect(input).toContain('\\nabla \\times \\mathbf{E} &= -\\frac{\\partial \\mathbf{B}}{\\partial t}');
  expect(input).toContain('\\nabla \\times \\mathbf{B} &= \\mu_0 \\mathbf{J} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\mathbf{E}}{\\partial t}');
  await expect(page.locator('#preview svg')).toBeVisible();
  await expect(page.locator('#preview [data-mml-node="merror"]')).toHaveCount(0);
  await expect(page.locator('#render-status')).toHaveText('');
});
