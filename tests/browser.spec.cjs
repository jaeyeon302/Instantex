import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => { await page.goto('/Instantex/'); await expect(page.locator('#preview svg')).toBeVisible(); });
test('shows a compact wordmark without a separate logo or marketing intro', async ({page}) => {
  await expect(page).toHaveTitle('InstanTex');
  await expect(page.locator('.brand')).toHaveText('InstanTex');
  await expect(page.locator('.brand')).toHaveAttribute('aria-label', 'InstanTex home');
  await expect(page.locator('.brand .tex-wordmark')).toHaveText('Tex');
  await expect(page.locator('.brand-mark, .intro')).toHaveCount(0);
  await expect(page.locator('#editor')).toBeVisible();
});
test('renders live and keeps last valid preview for malformed input', async ({page}) => {
  await page.locator('#editor').fill('\\frac{1}{2}'); await expect(page.locator('#preview svg')).toBeVisible(); await expect(page.locator('#render-status')).toBeEmpty();
  await page.locator('#editor').fill('\\frac{'); await expect(page.locator('#render-status')).toContainText('Invalid'); await expect(page.locator('#preview svg')).toBeVisible(); await expect(page.locator('#copy')).toBeDisabled();
});
test('repeated edits of a labeled equation remain valid', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{equation}x\\label{eq1}\\end{equation}');
  await expect(page.locator('#copy')).toBeEnabled();
  await editor.fill('\\begin{equation}xy\\label{eq1}\\end{equation}');
  await expect(page.locator('#render-status')).toBeEmpty();
  await expect(page.locator('#copy')).toBeEnabled();
});
test('completes by Tab and allows touching a suggestion', async ({page}) => {
  const editor = page.locator('#editor'); await editor.fill('\\sqr'); await expect(page.getByRole('option',{name:'\\sqrt'})).toBeVisible(); await editor.press('Tab'); await expect(editor).toHaveValue('\\sqrt');
  await editor.fill('\\alp'); await page.getByRole('option',{name:'\\alpha'}).click(); await expect(editor).toHaveValue('\\alpha');
});
test('environment completion works with Tab and touch and preserves braces', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat}');
  await editor.evaluate(el => el.setSelectionRange(10, 10));
  await editor.click();
  await editor.evaluate(el => {el.setSelectionRange(10, 10); el.dispatchEvent(new Event('click'));});
  await expect(page.getByRole('option',{name:'matrix', exact:true})).toBeVisible();
  await editor.press('Tab'); await expect(editor).toHaveValue('\\begin{matrix}\n\n\\end{matrix}');
  await page.setViewportSize({width:320,height:812});
  await editor.fill('\\end{mat');
  await page.getByRole('option',{name:'matrix',exact:true}).click();
  await expect(editor).toHaveValue('\\end{matrix}');
});
test('Tab leaves closed complete environments unchanged and moves focus', async ({page}) => {
  const editor = page.locator('#editor');
  for (const name of ['align', 'matrix']) {
    const value = `\\begin{${name} }`;
    await editor.fill(value);
    await editor.evaluate((el, cursor) => { el.setSelectionRange(cursor, cursor); el.dispatchEvent(new Event('click')); }, 7 + name.length);
    await expect(page.locator('#suggestions')).toBeHidden();
    await editor.press('Tab');
    await expect(editor).toHaveValue(value);
    await expect(editor).not.toBeFocused();
  }
});
test('touchscreen selects an environment suggestion', async ({browser}) => {
  const context = await browser.newContext({baseURL:'http://127.0.0.1:8173', viewport:{width:320,height:812}, hasTouch:true, isMobile:true});
  try {
    const page = await context.newPage(); await page.goto('/Instantex/');
    const editor = page.locator('#editor'); await editor.fill('\\begin{mat');
    const option = page.getByRole('option',{name:'matrix',exact:true});
    await expect(option).toHaveCSS('color','rgb(255, 0, 0)');
    await option.tap(); await expect(editor).toHaveValue('\\begin{matrix}\n\n\\end{matrix}');
  } finally {await context.close();}
});
test('selection changes and IME composition dismiss suggestions without changing text', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  await expect(page.getByRole('option',{name:'matrix',exact:true})).toBeVisible();
  await editor.evaluate(el => el.setSelectionRange(7, 10));
  await expect(page.locator('#suggestions')).toBeHidden();
  await expect(editor).toHaveValue('\\begin{mat');
  await editor.evaluate(el => {el.setSelectionRange(10, 10); el.dispatchEvent(new CompositionEvent('compositionstart', {bubbles:true})); el.dispatchEvent(new Event('input', {bubbles:true}));});
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.evaluate(el => el.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true})));
  await expect(page.getByRole('option',{name:'matrix',exact:true})).toBeVisible();
});
test('moving Home dismisses stale suggestions and Tab moves focus', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  await expect(page.getByRole('option',{name:'matrix',exact:true})).toBeVisible();
  await editor.press('Home');
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.press('Tab');
  await expect(editor).not.toBeFocused();
  await expect(editor).toHaveValue('\\begin{mat');
});
test('Tab checks the current cursor before an asynchronous selectionchange', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  const prevented = await editor.evaluate(el => {
    el.setSelectionRange(0, 0);
    return !el.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab', bubbles:true, cancelable:true}));
  });
  expect(prevented).toBe(false);
  await expect(editor).toHaveValue('\\begin{mat');
});
test('moving back into an environment argument reopens suggestions', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{');
  await expect(page.getByRole('option', {name:'matrix', exact:true})).toBeVisible();
  await editor.press('ArrowLeft');
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.press('ArrowRight');
  await expect(page.getByRole('option', {name:'matrix', exact:true})).toBeVisible();
});
test('Escape stays dismissed until an input edit and Tab is not trapped', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{');
  await editor.press('Escape');
  await editor.press('ArrowLeft'); await editor.press('ArrowRight');
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.press('Tab'); await expect(editor).not.toBeFocused();
  await editor.focus(); await editor.press('m');
  await expect(page.getByRole('option', {name:'matrix', exact:true})).toBeVisible();
});
test('an autocorrection input after blur does not reopen suggestions', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  await page.getByRole('button', {name:'EN', exact:true}).focus();
  await editor.evaluate(el => {el.value = '\\begin{mat'; el.setSelectionRange(el.value.length, el.value.length); el.dispatchEvent(new InputEvent('input', {bubbles:true, inputType:'insertReplacementText'}));});
  await expect(page.locator('#suggestions')).toBeHidden();
});
test('selection events while blurred do not reopen suggestions', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\begin{mat');
  await page.getByRole('button', {name:'EN', exact:true}).focus();
  await editor.evaluate(el => {el.setSelectionRange(7, 7); el.dispatchEvent(new Event('selectionchange')); el.dispatchEvent(new Event('select'));});
  await expect(page.locator('#suggestions')).toBeHidden();
});
test('horizontal cursor keys refresh or dismiss the visible list', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\sqr + \\alp');
  await expect(page.getByRole('option',{name:'\\alpha'})).toBeVisible();
  await editor.press('ArrowLeft');
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.press('End');
  await editor.evaluate(el => el.dispatchEvent(new Event('click')));
  await expect(page.getByRole('option',{name:'\\alpha'})).toBeVisible();
  await editor.press('Home');
  await expect(page.locator('#suggestions')).toBeHidden();
  await editor.press('ArrowRight');
  await expect(page.locator('#suggestions')).toBeHidden();
});
test('unchanged selection events retain the active suggestion for Tab', async ({page}) => {
  const editor = page.locator('#editor');
  await editor.fill('\\s');
  await editor.press('ArrowDown');
  const selected = page.locator('#suggestions [aria-selected="true"]');
  const command = await selected.textContent();
  await editor.evaluate(el => el.dispatchEvent(new Event('selectionchange')));
  await expect(selected).toHaveText(command);
  await editor.press('Tab');
  await expect(editor).toHaveValue(command);
});
test('English input label uses the requested casing', async ({page}) => {
  await expect(page.locator('label[for=editor]')).toHaveText('Latex Input');
});
test('first suggestion stays red while arrow keys move selection', async ({page}) => {
  const editor = page.locator('#editor'); await editor.fill('\\s');
  const options = page.getByRole('option'); expect(await options.count()).toBeGreaterThan(1);
  await expect(options.nth(0)).toHaveCSS('color','rgb(255, 0, 0)');
  await expect(options.nth(1)).toHaveCSS('color','rgb(0, 0, 0)');
  await editor.press('ArrowDown'); await expect(options.nth(1)).toHaveAttribute('aria-selected','true');
  await expect(options.nth(0)).toHaveCSS('color','rgb(255, 0, 0)'); await expect(options.nth(1)).toHaveCSS('color','rgb(0, 0, 0)');
  await editor.press('ArrowUp'); await expect(options.nth(0)).toHaveAttribute('aria-selected','true');
});
test('preview heading is localized without live indicators', async ({page}) => {
  const heading = page.locator('.preview-pane .pane-heading');
  await expect(heading).toHaveText('Preview');
  await expect(heading.locator('[data-i18n=preview]')).toHaveCSS('font-weight','700');
  await page.getByRole('button',{name:'한국어'}).click();
  await expect(heading).toHaveText('미리보기');
});
test('persists language and format', async ({page}) => {
  const en = page.getByRole('button', {name:'EN', exact:true});
  const ko = page.getByRole('button', {name:'한국어', exact:true});
  await expect(en).toHaveAttribute('aria-pressed','true');
  await ko.click(); await expect(ko).toHaveAttribute('aria-pressed','true');
  await page.locator('input[value=svg]').check(); await page.reload(); await expect(page.locator('label[for=editor]')).toHaveText('LATEX 입력'); await expect(ko).toHaveAttribute('aria-pressed','true'); await expect(page.locator('input[value=svg]')).toBeChecked();
  await en.click(); await expect(page.locator('html')).toHaveAttribute('lang','en');
});
test('exports self-contained SVG and transparent PNG', async ({page}) => {
  await page.locator('input[value=svg]').check(); let downloadPromise = page.waitForEvent('download'); await page.locator('#download').click(); let download = await downloadPromise; const svg = await (await download.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString()); expect(svg).toContain('<defs>'); expect(svg).not.toMatch(/https?:\/\/(?!www.w3.org)/); expect(svg).toContain('<path');
  await page.locator('input[value=png]').check(); downloadPromise = page.waitForEvent('download'); await page.locator('#download').click(); download = await downloadPromise; const data = await (await download.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString('base64')); const pixel = await page.evaluate(async data => {const img = new Image(); img.src='data:image/png;base64,'+data; await img.decode(); const c=document.createElement('canvas'); c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return [img.width,img.height,ctx.getImageData(0,0,1,1).data[3]];}, data); expect(pixel[0]).toBeGreaterThan(0); expect(pixel[1]).toBeGreaterThan(0); expect(pixel[2]).toBe(0);
});
test('SVG unsupported falls back to PNG without changing selection', async ({page}) => {
  await page.evaluate(() => {window.copiedType = ''; window.ClipboardItem = class {static supports(type) {return type !== 'image/svg+xml';} constructor(items) {window.copiedType = Object.keys(items)[0];}}; Object.defineProperty(navigator, 'clipboard', {value:{write: async () => {}}});});
  await page.locator('input[value=svg]').check(); await page.locator('#copy').click(); await expect(page.locator('#toast')).toContainText('copied as PNG'); await expect(page.locator('input[value=svg]')).toBeChecked(); expect(await page.evaluate(() => window.copiedType)).toBe('image/png');
});
test('SVG copy rejection explains how to retry PNG with a fresh gesture', async ({page}) => {
  await page.evaluate(() => {window.ClipboardItem = class {static supports() {return true;} constructor(items) {this.type = Object.keys(items)[0];}}; Object.defineProperty(navigator, 'clipboard', {value:{write: async () => {throw new Error('denied');}}});});
  await page.locator('input[value=svg]').check(); await page.locator('#copy').click();
  await expect(page.locator('#toast')).toContainText('Select PNG and copy again');
});
test('download keeps the format selected when generation started', async ({page}) => {
  await page.evaluate(() => {const original = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function(callback, ...args) {original.call(this, blob => {window.releasePng = () => callback(blob);}, ...args);};});
  await page.locator('input[value=png]').check();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download').click();
  await expect.poll(() => page.evaluate(() => typeof window.releasePng)).toBe('function');
  await page.locator('input[value=svg]').check();
  await page.evaluate(() => window.releasePng());
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('instantex.png');
  const data = Buffer.concat(await (await download.createReadStream()).toArray());
  expect(data.subarray(0, 8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));
});
test('assistive MathML is visually hidden but remains in the accessibility tree', async ({page}) => {
  const mathml = page.locator('#preview mjx-assistive-mml');
  await expect(mathml).toHaveCount(1);
  expect(await mathml.evaluate(el => ({position: getComputedStyle(el).position, ariaHidden: el.getAttribute('aria-hidden')}))).toEqual({position:'absolute', ariaHidden:null});
});
test('language labels are smaller than the wordmark with usable touch targets', async ({page}) => {
  for (const width of [1280, 320]) {
    await page.setViewportSize({width, height: 812});
    const brandSize = await page.locator('.brand').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    for (const button of await page.locator('.lang button').all()) {
      const size = await button.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      const box = await button.boundingBox();
      expect(size).toBeLessThan(brandSize);
      expect(size).toBeGreaterThanOrEqual(12);
      expect(size).toBeLessThanOrEqual(13);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }
});
test('preview heading remains visible at mobile widths', async ({page}) => {
  for (const width of [320,375,390]) {
    await page.setViewportSize({width, height:812});
    await expect(page.locator('.preview-pane .pane-heading [data-i18n=preview]')).toBeVisible();
  }
});
test('mobile viewport keeps language buttons visible without horizontal overflow', async ({page}) => {
  await page.setViewportSize({width:320,height:812});
  const en = page.getByRole('button',{name:'EN',exact:true}), ko = page.getByRole('button',{name:'한국어',exact:true});
  await expect(en).toBeVisible(); await expect(ko).toBeVisible();
  const box = await ko.boundingBox(); expect(box.x + box.width).toBeLessThanOrEqual(320);
  await ko.click(); await expect(page.locator('.preview-pane .pane-heading')).toHaveText('미리보기');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
