const {test, expect, devices} = require('@playwright/test');

test('touch cancellation, movement and changed editor state never complete stale text', async ({browser}) => {
  const context = await browser.newContext({...devices['iPhone 13'], baseURL:'http://127.0.0.1:8173'});
  try {
    const page = await context.newPage(); await page.goto('/Instantex/');
    const editor = page.locator('#editor');
    for (const scenario of ['move', 'cancel', 'value', 'selection']) {
      await editor.fill('\\beg');
      const option = page.getByRole('option', {name:'\\begin', exact:true});
      await expect(option).toBeVisible();
      await option.evaluate((button, scenario) => {
        const editor = document.querySelector('#editor');
        const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const fire = (type, dx = 0) => button.dispatchEvent(new PointerEvent(type, {bubbles:true, cancelable:true, pointerType:'touch', pointerId:9, isPrimary:true, clientX:x + dx, clientY:y}));
        fire('pointerdown'); editor.blur();
        if (scenario === 'move') fire('pointermove', 30);
        if (scenario === 'value') editor.value = '\\beg!';
        if (scenario === 'selection') editor.setSelectionRange(1, 1);
        fire(scenario === 'cancel' ? 'pointercancel' : 'pointerup');
        button.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      }, scenario);
      await expect(editor).toHaveValue(scenario === 'value' ? '\\beg!' : '\\beg');
      await expect(page.locator('#suggestions')).toBeHidden();
    }
  } finally {await context.close();}
});

test('native emulated touch reports event order and completes once', async ({browser}) => {
  const context = await browser.newContext({...devices['iPhone 13'], baseURL:'http://127.0.0.1:8173'});
  try {
    const page = await context.newPage(); await page.goto('/Instantex/');
    await page.evaluate(() => {window.tapTrace = []; for (const type of ['pointerdown','blur','pointerup','click']) document.addEventListener(type, e => window.tapTrace.push(`${type}:${e.target.id}`), true);});
    const editor = page.locator('#editor'); await editor.fill('\\beg');
    await page.getByRole('option', {name:'\\begin', exact:true}).tap();
    await expect(editor).toHaveValue('\\begin');
    console.log('emulated tap event trace:', await page.evaluate(() => window.tapTrace));
  } finally {await context.close();}
});
