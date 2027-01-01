// Exercise the same calibration seed at two adaptive budgets on the actual site.
'use strict'
const pw=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const rec={engine,errors:[],passed:false,layouts:[]}
;(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 rec.version=browser.version()
 try{
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1460,height:1000}})
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>rec.errors.push(e.message))
  if(out)fs.mkdirSync(out,{recursive:true})
  const el=k=>page.locator('#'+k+'47')
  const ready=()=>page.waitForSelector('#aliases47[data-state=ready] #download47:enabled')
  const shot=async name=>{if(out)await page.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  await page.goto(new URL('network/aliases47.html?orbit=outer&seed=4720010&snr=18&windows=3&stream=paired&reveal=1',base).href)
  await ready()
  assert.equal(await el('stream').inputValue(),'paired')
  assert.equal(await el('diagnosis').getAttribute('data-change'),'yes')
  assert.match(await el('diagnosis').innerText(),/88\.78%.*90\.54%/)
  rec.defaultResolution=await el('resolution').innerText()
  assert.match(rec.defaultResolution,/4096/)
  await shot('boundary')
  await el('zoom').click();await page.waitForSelector('#zoom47[aria-pressed=true]');await shot('detail');await el('density').click();await page.waitForSelector('#zoom47[aria-pressed=false]')
  await el('fine').check();await ready()
  assert.equal(new URL(page.url()).searchParams.get('fine'),'1')
  assert.equal(await el('diagnosis').getAttribute('data-change'),'yes')
  rec.fineResolution=await el('resolution').innerText()
  assert.match(rec.fineResolution,/8192/)
  const [d]=await Promise.all([page.waitForEvent('download'),el('download').click()])
  const obj=JSON.parse(fs.readFileSync(await d.path()))
  if(out)await d.saveAs(out+'/'+d.suggestedFilename())
  assert.equal(obj.schema,'gwlab/aliases48/v2')
  const q=obj.posterior
  assert.equal(q.integration.budget,4194304)
  assert.equal(obj.calibrationBudget,1048576)
  assert(obj.cfg.paired&&obj.cfg.fine&&obj.injection&&obj.observations.length===3)
  assert(obj.rank.pilotHpd<.9&&obj.rank.hpd>.9&&Math.abs(obj.rank.hpd-.90521424)<.001)
  assert.equal(q.probabilities.length,9*256*256)
  assert(Math.abs(q.probabilities.reduce((a,b)=>a+b)-1)<1e-9)
  rec.hpd=obj.rank.hpd;rec.initial=obj.rank.pilotHpd
  await el('truth').uncheck()
  assert(!new URL(page.url()).searchParams.has('reveal'))
  assert.equal(await el('diagnosis').getAttribute('data-change'),'no')
  await page.locator('#gw-language').click()
  await page.waitForFunction(()=>document.documentElement.lang==='en'&&!/[一-龥]/.test(document.querySelector('#aliases47').innerText))
  await el('truth').check()
  assert.match(await el('diagnosis').innerText(),/90% decision changed/)
  assert.equal(await el('stream').inputValue(),'paired')
  for(const w of [1460,960,720,390,320]){
   await page.setViewportSize({width:w,height:910});await page.waitForTimeout(210)
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   rec.layouts.push([w,overflow]);assert(overflow<=1)
   if(w===390)await shot('mobile-en')
  }
  await el('snr').selectOption('6');await ready()
  await page.waitForFunction(()=>document.querySelector('#scope47').textContent.includes('SNR 6'))
  assert.deepEqual(rec.errors,[])
  rec.passed=true
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(rec)))
