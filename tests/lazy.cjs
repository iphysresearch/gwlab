// node tests/lazy.cjs https://example.org/gwlab/ [report-directory]
// Exercise the published iframe, including a same-size corrupted response,
// recovery without a reload, concurrent view requests and cold deep links.
'use strict'
const { chromium, firefox } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
const base = new URL(process.argv[2]), dir = process.argv[3]
const name = process.env.BROWSER || 'chromium'
async function main() {
  const browser = await ({chromium,firefox})[name].launch({
    headless:process.env.HEADED!=='1',
    ...(name==='chromium' ? {channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']} :
      {firefoxUserPrefs:{'webgl.force-enabled':true}})
  })
  const report = {browser:name,version:browser.version(),cold:{},errors:[]}
  try {
    async function open(suffix, selector) {
      const page = await browser.newPage({locale:'en-US',viewport:{width:1440,height:972}})
      page.setDefaultTimeout(90000)
      const requests = []
      page.on('request',r=>{
        const match = r.url().match(/\/legacy\/chunks\/([\w-]+)-[a-f0-9]{16}\./)
        if(match) requests.push(match[1])
        const evidence = r.url().match(/\/components\/nr\/evidence\/(amr|run28|long)\.json/)
        if(evidence) requests.push('evidence-'+evidence[1])
      })
      page.on('pageerror',e=>report.errors.push(e.message))
      page.on('response',r=>{if (r.status()>=400) report.errors.push(r.url()+' '+r.status())})
      await page.goto(new URL('workspace.html'+suffix,base).href)
      const app = page.locator('iframe[data-ready=true]')
      await app.waitFor()
      const frame = await (await app.elementHandle()).contentFrame()
      await frame.locator(selector).waitFor()
      const bytes = await frame.evaluate(async ()=>{
        await document.fonts.ready
        const nav = performance.getEntriesByType('navigation')[0]
        const resources = performance.getEntriesByType('resource')
        return {html:nav.decodedBodySize, legacy:resources.filter(e=>e.name.includes('/legacy/chunks/'))
          .reduce((total,e)=>total+e.decodedBodySize,nav.decodedBodySize)}
      })
      assert(bytes.html>0 && bytes.html<840000,JSON.stringify(bytes))
      report.cold[suffix] = {requests:requests.slice(),...bytes}
      return {page,frame,requests,bytes}
    }
    const {page,frame,requests,bytes} = await open('#ground','#gw-r-path')
    assert(bytes.legacy>3000000 && bytes.legacy<4350000,JSON.stringify(bytes))
    assert.deepEqual(await frame.evaluate(()=>GW29.data.earth),require('../src/data/earth.json'))
    report.ephemerisRows = await frame.evaluate(()=>GW29.data.earth.samples.length)
    assert.deepEqual(requests.filter(k=>!k.startsWith('math-')).sort(),['CSS2DRenderer','OrbitControls','earth','solar','three','workspace'])
    const el = k=>frame.locator('#gw-'+k)
    await page.evaluate(()=>{location.hash='gw150914'})
    await el('swhite').waitFor()
    assert(requests.includes('gw150914') && !requests.includes('horizons') && !requests.includes('network'))

    let corrupted = false
    await page.route('**/legacy/chunks/q-*.json', async route=>{
      const response = await route.fetch()
      const body = await response.body()
      body[0] ^= 1
      corrupted = true
      await route.fulfill({status:200,contentType:'application/json',body})
    }, {times:1})
    await el('snet').click()
    const error = frame.locator('[data-gw29=error]')
    await error.waitFor()
    assert(corrupted && (await error.innerText()).includes('SHA-256'))
    assert.equal(await el('event').getAttribute('data-view'),'compare')
    await error.locator('button').click()
    await el('qbefore').waitFor()
    assert.equal(requestCount('q'),2)
    assert.equal(requestCount('network'),1)
    report.recovered = true
    function requestCount(key){return requests.filter(k=>k===key).length}

    let resume, started
    const seen = new Promise(resolve=>{started=resolve})
    const hold = new Promise(resolve=>{resume=resolve})
    await page.route('**/legacy/chunks/horizons-*.json', async route=>{
      started()
      await hold
      await route.continue()
    }, {times:1})
    await el('smerger').click()
    await frame.locator('[data-gw29=loading]').waitFor()
    await seen
    await el('snew').click()
    await frame.waitForFunction(()=>GW29.transfers().cancelled.horizons===1 && !GW29.transfers().pending.includes('horizons'))
    resume()
    report.abandoned=await frame.evaluate(()=>GW29.transfers().cancelled)
    assert(!await frame.evaluate(()=>!!GW29.data.horizons))
    assert.equal(await el('event').getAttribute('data-view'),'compare')
    await el('smerger').click()
    await frame.locator('#gw-mcanvas[data-nr-status=ready]').waitFor()
    await el('mnext').click()
    await el('sold').click()
    await el('record').waitFor()
    await el('smerger').click()
    await frame.locator('#gw-mcanvas[data-nr-status=ready]').waitFor()
    for (const key of ['evidence-amr','evidence-run28','evidence-long','orbit','projection','horizons','propagation','study','volume','gw150914','gw150914-raw','earth','workspace'])
      assert.equal(requestCount(key),1+(report.abandoned[key]||0),key)
    assert(!requests.includes('h5wasm') && !requests.includes('engine'))
    report.shared = requests.slice()
    await page.close()

    const dwd = await open('?view=dwd#inference','#gw-dwd-scale')
    assert(!dwd.requests.some(k=>/^(engine|gw150914|horizons|posterior|h5wasm)/.test(k)))
    await dwd.frame.locator('[data-mode9=real]').first().click()
    await dwd.frame.waitForFunction(()=>!!GW29.data.engine && !!GW29.data['gw150914-records'])
    await dwd.frame.locator('[data-mode9=space]').first().click()
    await dwd.frame.locator('#gw-dwd-scale').waitFor()
    assert.equal(dwd.requests.filter(k=>k==='engine').length,1)
    await dwd.page.close()

    const sun = await open('#solar','#gw.solar #gw-solar')
    await sun.frame.waitForFunction(()=>Object.keys(GW29.data).filter(k=>k.startsWith('2k_')).length===14)
    assert(!sun.requests.some(k=>/^(engine|gw150914|horizons|posterior|h5wasm)/.test(k)))
    report.textures = sun.requests.filter(k=>k.startsWith('2k_')).length
    assert.equal(report.textures,14)
    await sun.frame.waitForFunction(()=>window.__solar.planets.some(p=>p.mesh?.material?.map?.image?.width>=1500))
    await sun.page.close()
    assert.deepEqual(report.errors,[])
  } finally {
    await browser.close()
    const text = JSON.stringify(report,null,2)
    console.log(text)
    if (dir) {
      fs.mkdirSync(dir,{recursive:true})
      fs.writeFileSync(path.join(dir,'lazy-'+name+'.json'),text+'\n')
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
