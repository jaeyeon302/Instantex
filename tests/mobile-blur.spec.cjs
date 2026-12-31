const {test, expect, devices} = require('@playwright/test');

test('touch completion survives blur before pointerup', async ({browser}) => {
  const context = await browser.newContext({...devices['iPhone 13'], baseURL:'http://127.0.0.1:8173'});
  try {
    const page = await context.newPage();
    await page.goto('/Instantex/?diagnose=1');
    const editor = page.locator('#editor');
    await editor.fill('prefix \\beg suffix');
    await editor.evaluate(el => {el.setSelectionRange(11, 11); el.dispatchEvent(new Event('click'));});
    const option = page.getByRole('option', {name:'\\begin', exact:true});
    await expect(option).toBeVisible();
    const trace = await option.evaluate(button => {
      const editor = document.querySelector('#editor'), events = [];
      for (const type of ['pointerdown','blur','pointerup','click']) document.addEventListener(type, e => events.push(`${type}:${e.target.id}`), true);
      const rect = button.getBoundingClientRect(), x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const pointer = type => new PointerEvent(type, {bubbles:true, cancelable:true, pointerType:'touch', pointerId:42, isPrimary:true, clientX:x, clientY:y});
      button.dispatchEvent(pointer('pointerdown'));
      editor.blur();
      const target = document.elementFromPoint(x, y);
      target.dispatchEvent(pointer('pointerup'));
      target.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, clientX:x, clientY:y}));
      return events;
    });
    console.log('synthetic event trace:', trace);
    await expect(editor).toHaveValue('prefix \\begin suffix');
    expect(await editor.evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([13, 13]);
  } finally { await context.close(); }
});
