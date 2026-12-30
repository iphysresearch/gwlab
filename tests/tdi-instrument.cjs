'use strict'
// node tests/tdi-instrument.cjs https://HOST/gwlab/ [outputDirectory]
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const url=new URL('tdi/instrument.html',process.argv[2]).href
const out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={url,passed:false,errors:[],views:[]}
;(async()=>{
 const b=await(ff?firefox:chromium).launch({headless:process.env.HEADED!=='1',...ff?{}:{channel:process.env.CHROME_CHANNEL}})
 if(out)fs.mkdirSync(out,{recursive:true})
 report.browser=b.version()
 const page=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:1010},reducedMotion:'reduce'})
 page.setDefaultTimeout(100000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.url(),r.status()])})
 const q=s=>page.locator(s),click=s=>q(s).first().click()
 const ready=()=>q('#lab[aria-busy=false]').waitFor()
 const text=s=>q(s).textContent()
 const shot=async name=>{if(out)await page.screenshot({fullPage:true,path:path.join(out,name+'.png')})}
 const slider=(name,value)=>q('#'+name).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))},value)
 const rms=async()=>{
  await ready()
  return q('#stageTable button').evaluateAll(rows=>rows.map(row=>Array.from(row.children).slice(1).map(n=>+n.textContent)))
 }
 try{
  await page.goto(url);await ready()
  report.initial=await rms()
  assert(report.initial[0][0]>.01&&report.initial[1][0]===0&&report.initial[2][1]<1e-7)
  assert(report.initial.every(row=>row[2]>0))
  assert.equal(await q('#measurements tr').count(),6)
  assert.equal(await q('#triangle [data-port]').count(),6)
  assert.equal(await q('#method math').count(),4)
  await shot('measurement')
  for(const width of [1440,1024,768,390,320]){
   await page.setViewportSize({width,height:960});await page.waitForTimeout(110)
   const dims=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth])
   assert(dims[1]<=width+1,JSON.stringify(dims));report.views.push(dims)
   if(width===390)await shot('mobile')
  }
  await page.setViewportSize({width:1440,height:1010})
  await click('svg [data-port="31"]')
  assert.equal(await q('#port').inputValue(),'31');assert.match(await text('#legname'),/1 → 3/)
  await click('#measurements [data-port="23"]')
  assert.equal(await q('#port').inputValue(),'23')
  for(const stage of ['isi','xi','eta']){
   await click('.stages [data-stage="'+stage+'"]')
   assert.equal(await q('#stageTable [aria-pressed=true]').getAttribute('data-stage'),stage)
  }
  for(const key of 'XYZATE'){
   await click('[data-channel="'+key+'"]')
   assert.match(await text('#noiseTitle'),new RegExp(key+' 通道'))
  }
  await click('[data-view=spectrum]');assert.match(await text('#caption'),/Hann/)
  await shot('spectrum')
  await click('[data-view=time]')
  await slider('time',842);assert.match(await text('#elapsed'),/1684/)
  await click('[data-run=bench]');const bench=await rms()
  assert(bench[0][0]>.01&&bench[2].every(x=>x===0))
  await click('[data-run=clock]');const clock=await rms()
  assert(clock[2][2]>0&&clock[0][0]===0&&clock[2][1]===0)
  await slider('correction',100);assert((await rms()).flat().every(x=>x===0))
  await click('[data-run=laser]');await ready()
  await q('#geometry').selectOption('equal');assert.equal((await rms())[2][1],0)
  await click('#reset');await ready()
  await slider('bias',30);report.biased=await rms()
  assert(report.biased[2][1]>1e-7&&report.biased[2][0]>0)
  const [file]=await Promise.all([page.waitForEvent('download'),click('#export')])
  const [header,...rows]=fs.readFileSync(await file.path(),'utf8').trim().split(/\r?\n/)
  const cols=header.split(',')
  assert.equal(cols.length,176);assert.equal(rows.length,2048)
  assert.equal(cols.filter(s=>/^(isi|rfi|tmi)_\d\d_rad$/.test(s)).length,18)
  assert(rows.every(line=>line.split(',').length===cols.length&&!/NaN|Infinity|undefined/.test(line)))
  report.csv=[rows.length,cols.length]
  await slider('time',720);await click('nav [data-target=tdi]')
  await q('#timeline').waitFor();await ready()
  assert.equal(await q('#time').inputValue(),'720');assert.equal(await q('#bias').inputValue(),'30')
  await click('#timeline');await click('nav [data-target=instrument]')
  await q('#triangle').waitFor();await ready()
  assert.equal(await q('#time').inputValue(),'720');assert.equal(await q('#bias').inputValue(),'30')
  assert.equal((await page.evaluate(()=>window.GWJourney27.read())).timeline,true)
  report.journey=true
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report));await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
