// node tests/emri-kerr.cjs https://iphysresearch.github.io/gwlab/ [screenshot directory]
'use strict'
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const url=new URL('emri/?preset=kerr',process.argv[2]).href,out=process.argv[3]
if(out)fs.mkdirSync(out,{recursive:true})
const fox=process.env.BROWSER==='firefox'
const report={url,errors:[],widths:[],passed:false}
;(async()=>{
 const browser=await (fox?firefox:chromium).launch({headless:true,...fox?{}:{channel:process.env.CHROME_CHANNEL}})
 try{
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:1000},reducedMotion:'reduce'})
  report.version=browser.version()
  page.on('pageerror',e=>report.errors.push(e.message))
  const el=k=>page.locator('#'+k)
  const data=(k='output')=>el(k).evaluate(e=>({...e.dataset}))
  const set=(k,v)=>el(k).evaluate((a,v)=>{a.value=v;a.dispatchEvent(new Event('input',{bubbles:true}))},v)
  const snap=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png'),fullPage:true})}
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#output[data-model="teukolsky"]')
  assert.equal((await data('strain')).model,'teukolsky')
  const orig=await data()
  assert.equal(orig.channel,'12')
  report.peak=+orig.peak
  assert(report.peak>0)
  await snap('kerr-taiji')
  await set('cursor',1221)
  assert.equal((await data()).frame,'1221')
  await el('output').click()
  assert.equal((await data()).frame,await el('cursor').inputValue())
  assert.notEqual((await data()).frame,'1221')
  await set('distance',500)
  assert(Math.abs(+(await data()).peak/report.peak-2)<1e-12)
  const d=page.waitForEvent('download')
  await el('exportPhase').click()
  const rows=fs.readFileSync(await (await d).path(),'utf8').trim().split('\n')
  assert.equal(rows.length,4098)
  assert(rows[0].includes('phase_rad_12'))
  assert(!/NaN|Infinity|undefined/.test(rows.join(',')))
  assert.equal(+rows[1].split(',')[10],1)
  await set('distance',1000)
  for(const [k,v] of [['day',225],['lon',100],['lat',-63],['psi',70],['inclination',27]]){
   const prev=await data()
   await set(k,v)
   assert.notEqual((await data()).peak,prev.peak,k)
   assert.equal((await data()).frame,prev.frame)
  }
  for(const channel of ['21','X','A','E','T']){
   await el('channel').selectOption(channel)
   const stats=await data()
   assert.equal(stats.channel,channel)
   assert(+stats.peak>0&&Number.isFinite(+stats.peak))
  }
  await el('switchModel').click()
  assert.equal((await data()).model,'kludge')
  await el('switchModel').click()
  assert.equal((await data()).model,'teukolsky')
  await set('epoch',500)
  assert.equal((await data()).model,'kludge')
  assert.equal((await data()).frame,'0')
  await set('spin',-.55)
  assert.equal(await el('spin').inputValue(),'-0.55')
  assert(+await el('p').inputValue()>8)
  assert.equal((await data('strain')).model,'kludge')
  await page.locator('[data-preset=kerr]').click()
  assert.equal((await data()).model,'teukolsky')
  const translated=await el('gw-language').count()
  for(const lang of translated?['zh-CN','en']:['zh-CN']){
   if(lang==='en')await el('gw-language').click()
   assert.equal(await page.locator('html').getAttribute('lang'),lang)
   for(const width of [1440,901,390,320]){
    await page.setViewportSize({width,height:850})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    report.widths.push([lang,width,extra])
    if(width===390||width===1440)await snap('kerr-'+lang+width)
    assert(extra<=1,'Overflow '+lang+width+' by '+extra)
   }
   if(lang==='en'){
    report.untranslated=(await page.locator('body').innerText()).split('\n').filter(x=>x.trim()!=='中文'&&/[一-鿿]/.test(x))
    assert.deepEqual(report.untranslated,[])
   }
  }
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  console.log(JSON.stringify(report))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
