'use strict';

const assert = require('node:assert/strict');
const { chromium, firefox } = require('playwright');

async function main() {
  const base = new URL(process.argv[2]);
  assert.ok(base.pathname.endsWith('/'), 'Use the site URL with a trailing slash');
  const browserName = process.env.BROWSER || 'chromium';
  const type = {chromium, firefox}[browserName];
  const browser = await type.launch({
    headless:process.env.HEADED!=='1',
    ...(type===chromium ?
      {channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']} :
      {firefoxUserPrefs:{'webgl.force-enabled':true}})
  });
  try {
    const page = await browser.newPage({locale:'zh-CN',viewport:{width:1400,height:900}});
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    page.on('response', response=>{
      if (response.url().startsWith(base.href) && response.status()>=400)
        errors.push(response.status()+' '+response.url());
    });
    const home = await page.goto(base.href);
    assert.ok(home.ok(), 'Homepage did not load');
    const link = page.locator('a[href$="workspace.html#gw150914"]').first();
    // The GW150914 strain view belongs to the experiment tools menu.
    if (!await link.isVisible()) {
      const tools = page.locator('#sb-tools');
      await tools.click();
      assert.equal(await tools.getAttribute('aria-expanded'), 'true');
    }
    await link.click();
    await page.waitForURL(new URL('workspace.html#gw150914',base).href);
    const app = page.locator('iframe[data-ready="true"]');
    await app.waitFor();
    const frame = await (await app.elementHandle()).contentFrame();
    const route = new URL(frame.url());
    assert.equal(route.origin,base.origin);
    assert.equal(route.pathname,new URL('legacy/gwlab-v1.7.html',base).pathname);
    assert.equal(route.hash,'#gw150914');
    await frame.locator('#gw-event[open] #gw-event-name').waitFor();
    assert.equal(await frame.locator('#gw-event-name').innerText(),'GW150914');
    await frame.waitForFunction(()=>!!window.gwLab);
    await frame.locator('#gw-snew').click();
    const plots = {};
    for (const detector of ['H1','L1']) {
      await frame.locator('[data-det="'+detector+'"]').click();
      await frame.waitForFunction(name=>
        document.querySelector('#gw-sdet')?.textContent.includes(name), detector);
      // Check actual plotted pixels. Canvas dimensions alone also pass on a blank frame.
      const canvas = frame.locator('#gw-swhite');
      await canvas.waitFor();
      plots[detector] = await canvas.evaluate(c=>{
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        const colors=new Set();
        for (let i=0;i<pixels.length && colors.size<16;i+=4)
          colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
        return {width:c.width,height:c.height,colors:colors.size};
      });
      assert.ok(plots[detector].colors>=8,detector+' white strain canvas is blank');
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({browser:browserName,version:browser.version(),
      route:route.pathname+route.hash,plots,errors}));
  } finally {
    await browser.close();
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
