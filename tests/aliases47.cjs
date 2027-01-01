'use strict'
// Verify the public controls, URL state, bilingual labels and exported posterior.
const pw=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,errors:[],passed:false,layouts:[],weights:[]}
;(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=browser.version()
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1430,height:930}})
  page.setDefaultTimeout(120000)
  const el=key=>page.locator('#'+key+'47'),ready=()=>page.waitForSelector('#aliases47[data-state=ready] #download47:enabled')
  const shot=async name=>{if(out)await page.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  const save=async()=>{
   const [d]=await Promise.all([page.waitForEvent('download'),el('download').click()])
   const p=await d.path(),json=JSON.parse(fs.readFileSync(p))
   if(out)await d.saveAs(out+'/'+d.suggestedFilename())
   const a=json.posterior
   assert(a.probabilities.length===9*a.stepsPerTurn**2)
   assert(Math.abs(a.probabilities.reduce((x,y)=>x+y)-1)<1e-8)
   assert(a.bins.length===9)
   return json
  }
  page.on('pageerror',err=>report.errors.push(err.message))
  await page.goto(new URL('network/aliases47.html?orbit=inner&windows=2',base).href)
  await ready()
  const plans=el('windows').locator('button'),cells=el('cells').locator('button')
  assert.equal(await plans.count(),3);assert.equal(await cells.count(),9)
  const a=await save()
  assert(!a.injection&&a.observations.length===2&&a.posterior.summary.size===9)
  for(let i=0;i<3;i++){
   await plans.nth(i).click()
   assert.equal(new URL(page.url()).searchParams.get('windows'),String(i+2))
   report.weights.push(parseFloat((await plans.nth(i).locator('span').innerText()).match(/[\d.]+/)[0]))
   await page.waitForTimeout(110)
   if(i===1)await shot('peaks')
  }
  assert(report.weights[0]<12&&report.weights[1]>75&&report.weights[1]<95&&report.weights[2]>98)
  await cells.nth(5).click();assert.equal(await el('inspect').inputValue(),'1')
  await el('inspect').selectOption('-2')
  await el('truth').check()
  assert(await el('inject').isVisible())
  const b=await save()
  assert(Math.round(b.injection.x)===-2&&b.observations.length===4)
  assert.deepEqual(a.observations,[b.observations[0],b.observations[3]])
  report.steps=b.posterior.stepsPerTurn
  await page.locator('#gw-language').click()
  await page.waitForFunction(()=>document.documentElement.lang==='en')
  await page.waitForTimeout(180)
  assert.equal(await el('inspect').inputValue(),'-2')
  assert(!/[一-龥]/.test(await el('aliases').innerText()))
  for(const width of [1430,1024,840,520,390,320]){
   await page.setViewportSize({width,height:930});await page.waitForTimeout(170)
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([width,overflow]);assert(overflow<=1)
   if(width===390)await shot('mobile-en')
  }
  await el('orbit').selectOption('outer');await ready()
  assert.equal(new URL(page.url()).searchParams.get('orbit'),'outer')
  assert((await el('status').innerText()).includes('558'))
  await el('seed').fill('47003');await el('snr').selectOption('6');await ready()
  assert.equal(new URL(page.url()).searchParams.get('seed'),'47003')
  assert.equal(new URL(page.url()).searchParams.get('snr'),'6')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
