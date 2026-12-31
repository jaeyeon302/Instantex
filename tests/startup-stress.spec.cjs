const {test, expect} = require('@playwright/test');

test('initial render succeeds for concurrent page loads', async ({browser}) => {
  test.setTimeout(30000);
  const contexts = await Promise.all(Array.from({length: 16}, () => browser.newContext()));
  try {
    const pages = await Promise.all(contexts.map(context => context.newPage()));
    await Promise.all(pages.map(async page => {
      const failures = [];
      page.on('requestfailed', request => failures.push(`${request.url()}: ${request.failure()?.errorText}`));
      await page.goto('/Instantex/');
      await expect(page.locator('#preview svg'), failures.join('\n')).toBeAttached({timeout: 10000});
      await expect(page.locator('#copy')).toBeEnabled();
      expect(failures).toEqual([]);
    }));
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
