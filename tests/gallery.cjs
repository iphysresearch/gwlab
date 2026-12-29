// node tests/gallery.cjs https://example.org/gwlab/ [directory-for-previews]
// Set BROWSER=firefox or CHROME_CHANNEL=chrome when desired.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {chromium, firefox} = require('playwright')

const cases = [
  ['./workspace.html#solar', '#gw.solar #gw-solar'],
  ['./workspace.html?view=mosa#space', '#gw-r-marks button.on:has-text("MOSA")'],
  ['./tdi/', '#lab[aria-busy=false] #constellation'],
  ['./workspace.html?view=merger&field=dynamic&frame=773#gw150914',
   '#gw-mcanvas[data-mode=dynamic][data-frame="773"][data-nr-status=ready]'],
  ['./workspace.html?view=merger&field=curved&frame=754#gw150914',
   '#gw-mcanvas[data-mode=curved][data-frame="754"][data-nr-status=ready]'],
  ['./workspace.html?view=dwd#inference', '#gw-dwd-scale']
]

async function main(){
  const base = new URL(process.argv[2]), out = process.argv[3]
  assert(base.pathname.endsWith('/'), 'Use the site root with a trailing slash')
  if(out) fs.mkdirSync(out,{recursive:true})
  const engine = process.env.BROWSER || 'chromium'
  const type = {chromium,firefox}[engine]
  const browser = await type.launch({
    headless: process.env.HEADED!=='1',
    ...(type===chromium ? {channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']} :
      {firefoxUserPrefs:{'webgl.force-enabled':true}})
  })
  const report = {origin:base.href,engine,version:browser.version(),widths:[],links:[],failures:[]}
  try{
    const page = await browser.newPage()
    page.setDefaultTimeout(120000)
    page.on('pageerror',e=>report.failures.push(e.message.slice(0,240)))
    page.on('response',r=>{
      if(r.status()>=400 && r.url().startsWith(base.href))report.failures.push([r.url(),r.status()])
    })
    const gallery = page.locator('#gallery')
    const links = gallery.getByRole('link')
    await page.goto(base.href)
    assert.equal(await page.locator('.cards a').count(),4)
    assert.equal(await links.count(),cases.length)
    const thumbs = await gallery.locator('img').evaluateAll(async items=>Promise.all(items.map(async img=>{
      await img.decode()
      return {name:img.alt,file:img.src,width:img.naturalWidth,height:img.naturalHeight,lazy:img.loading}
    })))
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
      const link=links.nth(index), destination=new URL(href,base)
      assert.equal(await link.getAttribute('href'),href)
      const label=await link.locator('h3').innerText()
      if(index%2===0)await link.locator('img').click()
      else await link.press('Enter')
      await page.waitForURL(destination.href)
      if(href==='./tdi/'){
        await page.locator(selector).waitFor()
        await page.locator('#paths button').first().waitFor()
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
