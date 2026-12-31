import { test, expect, chromium } from '@playwright/test';

test('download uses 12pt at 600dpi with PNG physical density', async ({page}) => {
  await page.goto('/Instantex/');
  await expect(page.locator('#copy')).toBeEnabled();
  const view = await page.locator('#preview svg').getAttribute('viewBox');
  const [, , w, h] = view.trim().split(/[ ,]+/).map(Number);
  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const data = Buffer.concat(await (await (await pending).createReadStream()).toArray());
  expect(data.readUInt32BE(16)).toBe(Math.ceil(w / 10));
  expect(data.readUInt32BE(20)).toBe(Math.ceil(h / 10));
  let phys = null;
  for (let p = 8; p < data.length;) {
    const n = data.readUInt32BE(p), type = data.toString('ascii', p+4, p+8);
    if (type === 'pHYs') phys = [data.readUInt32BE(p+8), data.readUInt32BE(p+12), data[p+16]];
    p += n + 12;
  }
  expect(phys).toEqual([23622,23622,1]);
  for (let p=8; p<data.length;) {
    const n=data.readUInt32BE(p), end=p+8+n;
    let crc=0xffffffff;
    for (const byte of data.subarray(p+4,end)) {crc ^= byte; for (let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    expect(data.readUInt32BE(end)).toBe((crc^0xffffffff)>>>0);
    p=end+4;
  }
  const alpha = await page.evaluate(async data => {
    const img = new Image(); img.src='data:image/png;base64,'+data; await img.decode();
    const c=document.createElement('canvas'); c.width=img.width; c.height=img.height;
    const ctx=c.getContext('2d'); ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;
    let transparent=0, opaque=0; for(let i=3;i<pixels.length;i+=4) {if(pixels[i]===0) transparent++; if(pixels[i]===255) opaque++;}
    return {transparent,opaque};
  },data.toString('base64'));
  expect(alpha.transparent).toBeGreaterThan(0); expect(alpha.opaque).toBeGreaterThan(0);
});

test('oversized dimensions fail cleanly before canvas allocation', async ({page}) => {
  await page.goto('/Instantex/'); await expect(page.locator('#copy')).toBeEnabled();
  await page.locator('#preview svg').evaluate(svg => svg.setAttribute('viewBox','0 0 500000 500000'));
  await page.locator('#download').click();
  await expect(page.locator('#toast')).toContainText('Download failed');
});

test('long equation download measurement', async ({page}) => {
  await page.goto('/Instantex/');
  await page.locator('#editor').fill(Array(100).fill('x').join('+'));
  await expect(page.locator('#copy')).toBeEnabled();
  const view=await page.locator('#preview svg').getAttribute('viewBox');
  const start=Date.now(), pending=page.waitForEvent('download'); await page.locator('#download').click();
  const data=Buffer.concat(await (await (await pending).createReadStream()).toArray());
  console.log('long-equation',JSON.stringify({view,width:data.readUInt32BE(16),height:data.readUInt32BE(20),bytes:data.length,ms:Date.now()-start}));
});

for (const channel of ['chrome','msedge']) {
  test(`real ${channel} clipboard round trip`, async ({baseURL}) => {
    test.skip(!process.env.TEST_SYSTEM_CLIPBOARD, 'Opt-in: overwrites the system clipboard and requires installed browser');
    const browser=await chromium.launch({channel,headless:false});
    try {
      const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
      const page=await context.newPage(); await page.goto(baseURL+'/Instantex/');
      await expect(page.locator('#copy')).toBeEnabled();
      const view=await page.locator('#preview svg').getAttribute('viewBox');
      await page.locator('#copy').click(); await expect(page.locator('#toast')).toContainText('Copied');
      const result=await page.evaluate(async () => {
        const item=(await navigator.clipboard.read())[0];
        const blob=await item.getType('image/png');
        const bytes=new Uint8Array(await blob.arrayBuffer()); const data=new DataView(bytes.buffer);
        let phys=null;
        for(let p=8;p+12<=bytes.length;) {const n=data.getUint32(p); const type=String.fromCharCode(...bytes.slice(p+4,p+8)); if(type==='pHYs') phys=[data.getUint32(p+8),data.getUint32(p+12),bytes[p+16]]; p+=n+12;}
        return {width:data.getUint32(16),height:data.getUint32(20),bytes:bytes.length,phys};
      });
      const [, , w,h]=view.split(/[ ,]+/).map(Number);
      expect(result.width).toBe(Math.ceil(w/10)); expect(result.height).toBe(Math.ceil(h/10));
      console.log(channel+' clipboard',JSON.stringify(result));
    } finally {await browser.close();}
  });
}
