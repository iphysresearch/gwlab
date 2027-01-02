// node tests/gallery.cjs https://example.org/gwlab/ [directory-for-previews]
// Set BROWSER=firefox or CHROME_CHANNEL=chrome when desired.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {chromium, firefox, webkit} = require('playwright')

const cases = [
  ["./instruments/?lab=link", "#bench48[data-ready=link]"],
  ["./instruments/?lab=free", "#bench48[data-ready=free]"],
  ["./instruments/?lab=cavity", "#bench48[data-ready=cavity]"],
  [
    "./emri/?preset=kerr",
    "#lab:not([hidden]) #orbitView"
  ],
  [
    "./events/?view=timing&event=GW170814",
    "#timingPane[data-event=GW170814]"
  ],
  [
    "./network/sky.html?metric=snr",
    "#sky[data-ready=true]"
  ],
  ["./network/transband.html", "#transband[data-ready=true]"],
  ["./events/hierarchy.html", "#hierarchy[data-ready=true]"],
  ["./network/inference.html?case=close&starts=4#coverage37", "#mixture[data-ready=true] #coverage37"],
  ["./network/global.html", "#global[data-ready=true]"],
  ["./network/inference.html?case=short", "#mixture[data-ready=true]"],
  ["./network/challenge.html", "#challenge[data-ready=true]"],
  [
    "./network/blind.html",
    "#blind[data-ready=true]"
  ],
  [
    "./network/joint.html",
    "#joint[data-ready=true]"
  ],
  [
    "./events/populations.html",
    "#populations[data-ready=true]"
  ],
  [
    "./workspace.html#solar",
    "#gw.solar #gw-solar"
  ],
  [
    "./workspace.html?view=mosa#space",
    "#gw-r-marks button.on:has-text(\"MOSA\")"
  ],
  [
    "./tdi/",
    "#lab[aria-busy=false] #constellation"
  ],
  [
    "./workspace.html?view=merger&field=dynamic&frame=773#gw150914",
    "#gw-mcanvas[data-mode=dynamic][data-frame=\"773\"][data-nr-status=ready]"
  ],
  [
    "./workspace.html?view=merger&field=enn&frame=752#gw150914",
    "#gw-mcanvas[data-mode=enn][data-frame=\"752\"][data-nr-status=ready]"
  ],
  [
    "./workspace.html?view=merger&field=curved&frame=754#gw150914",
    "#gw-mcanvas[data-mode=curved][data-frame=\"754\"][data-nr-status=ready]"
  ],
  [
    "./events/gwtc3.html?event=GW190521_074359&site=L1#record",
    "#gwtc3[data-ready=true][data-event=GW190521_074359] #record"
  ],
  [
    "./network/bayes.html",
    "#bayes[data-ready=true]"
  ],
  [
    "./network/sky.html?frequency=0.001&fg=1#budget",
    "#sky[data-ready=true]"
  ],
  [
    "./tdi/instrument.html",
    "#lab[aria-busy=false] #triangle"
  ],
  [
    "./workspace.html?view=dwd#inference",
    "#gw-dwd-scale"
  ],
  [
    "./network/subtract.html",
    "#subtract[data-ready=true]"
  ]
]

async function main(){
  const base = new URL(process.argv[2]), out = process.argv[3]
  assert(base.pathname.endsWith('/'), 'Use the site root with a trailing slash')
  if(out) fs.mkdirSync(out,{recursive:true})
  const engine = process.env.BROWSER || 'chromium'
  const type = {chromium,firefox,webkit}[engine]
  const browser = await type.launch({
    headless: process.env.HEADED!=='1',
    ...(type===chromium ? {channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']} :
      type===firefox?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{})
  })
  const report = {origin:base.href,engine,version:browser.version(),widths:[],links:[],failures:[]}
  try{
    const page = await browser.newPage({locale:'zh-CN'})
    page.setDefaultTimeout(120000)
    page.on('pageerror',e=>report.failures.push(e.message.slice(0,240)))
    page.on('response',r=>{
      if(r.status()>=400 && r.url().startsWith(base.href))report.failures.push([r.url(),r.status()])
    })
    const gallery = page.locator('#gallery')
    const links = gallery.getByRole('link')
    await page.goto(base.href)
    assert.equal(await page.locator('.cards a').count(),4)
    for(const href of ['./sources/','./sources/SOURCES.json','https://gwosc.org/eventapi/html/']){
      assert.equal(await page.locator(`footer a[href="${href}"]`).count(),1)
    }
    assert.equal(await links.count(),cases.length)
    assert.deepEqual(await links.evaluateAll(anchors=>anchors.slice(0,3).map(a=>a.getAttribute('href'))),cases.slice(0,3).map(([href])=>href))
    for(const topic of ['gravity','ground','wave','detector','all']){
      const button=gallery.locator('[data-filter="'+topic+'"]')
      await button.click()
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      const shown=await gallery.locator('a[data-topic]:visible').evaluateAll(links=>links.map(a=>a.dataset.topic))
      assert.equal(shown.length,Number(await button.locator('small').textContent()))
      assert(shown.length>0 && shown.every(t=>topic==='all'||t===topic))
    }
    // Firefox defers lazy requests until the image enters the viewport.
    for(const thumb of await gallery.locator('img').all())await thumb.scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('#gallery img')).every(img=>img.complete))
    const thumbs = await gallery.locator('img').evaluateAll(async items=>Promise.all(items.map(async img=>{
      await img.decode()
      if(+img.getAttribute('width')!==img.naturalWidth || +img.getAttribute('height')!==img.naturalHeight)
        throw new Error('Wrong thumbnail dimensions for '+img.src)
      return {name:img.alt,file:img.src,width:img.naturalWidth,height:img.naturalHeight,lazy:img.loading}
    })))
    await page.evaluate(()=>window.scrollTo(0,0))
    assert.equal(new Set(thumbs.map(t=>t.file)).size,cases.length)
    for(const t of thumbs){
      assert(t.name && t.lazy==='lazy' && t.width>=512 && t.width*9===t.height*16,JSON.stringify(t))
    }
    for(const width of [320,390,620,621,768,1010,1011,1332]){
      await page.setViewportSize({width,height:900})
      const info=await gallery.evaluate(g=>{
        const items=Array.from(g.querySelectorAll('a'))
        return {
          width:innerWidth,
          columns:new Set(items.map(a=>a.getBoundingClientRect().left)).size,
          fits:document.documentElement.scrollWidth<=innerWidth && items.every(a=>{
            const title=a.querySelector('h3')
            return a.scrollWidth<=a.clientWidth+1 && title.offsetHeight<1.5*parseFloat(getComputedStyle(title).lineHeight)
          })
        }
      })
      assert(info.fits,JSON.stringify(info))
      assert.equal(info.columns,width<=620?1:width<=1010?2:3)
      if(out && [390,1332].includes(width))await page.screenshot({path:path.join(out,'home-'+width+'.png'),fullPage:true})
      report.widths.push(info)
    }
    if(out)await gallery.screenshot({path:path.join(out,'gallery.png')})
    const frame=page.frameLocator('#gw20-legacy')
    for(const [index,[href,selector]] of cases.entries()){
      const link=gallery.locator('a[href="'+href+'"]'), destination=new URL(href,base)
      assert.equal(await link.getAttribute('href'),href)
      const label=await link.locator('h3').innerText()
      if(index%2===0)await link.locator('img').click()
      else await link.press('Enter')
      const target=/\/(global|inference|challenge|transband|hierarchy)\.html/.test(href)||href.includes('populations.html')||href.includes('/joint.html')||href.includes('/blind.html')||href.includes('gwtc3.html')||href.includes('subtract.html')
      if(href.startsWith('./instruments/?lab=')){
        // The bench writes the current tab's settings before the load event.
        await page.waitForURL(u=>{
          const canonical=new URL(u.href)
          canonical.searchParams.delete('twin49')
          canonical.searchParams.delete('twin50')
          return canonical.href===destination.href
        })
        await page.locator('#detail49[data-active="'+destination.searchParams.get('lab')+'"]').waitFor({state:'attached'})
        const params=new URL(page.url()).searchParams.get('twin49')
        assert(params&&params.split('~').map(g=>g.split(',').length).join()==='5,5,3,6,4,3')
        assert(params.split(/[,~]/).every(v=>v!==''&&Number.isFinite(+v)))
      }else await page.waitForURL(target?u=>u.origin===destination.origin&&u.pathname===destination.pathname:destination.href)
      if(!href.startsWith('./workspace.html')){
        await page.locator(selector).waitFor()
        if(href==='./tdi/')await page.locator('#paths button').first().waitFor()
        if(href==='./tdi/instrument.html')assert.equal(await page.locator('#measurements tr').count(),6)
        if(href==='./emri/?preset=kerr')await page.locator('#save:enabled').waitFor()
      }else{
        await page.locator('iframe[data-ready=true]').waitFor()
        await frame.locator(selector).waitFor()
        if(href.includes('mosa'))await frame.locator('#gw-r-dwsToggle').waitFor()
        if(href.includes('dwd'))assert.equal(await frame.locator(selector).inputValue(),'log')
      }
      report.links.push({label,href})
      await page.goBack()
      await gallery.waitFor()
      assert.equal(page.url(),base.href)
    }
    assert.deepEqual(report.failures,[])
    report.ok=true
  }finally{
    if(out)fs.writeFileSync(path.join(out,'gallery.json'),JSON.stringify(report,null,2)+'\n')
    console.log(JSON.stringify(report))
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
