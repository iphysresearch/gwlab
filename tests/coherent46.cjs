// Playwright. Only the public page and its exported posterior are consumed.
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],layouts:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=b.version()
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1430,height:980}})
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))report.errors.push(r.url())})
  const el=id=>p.locator('#'+id)
  const wait=()=>p.waitForSelector('#coherent46[data-state=ready] #c46Save:visible')
  const shot=async tag=>{
   if(!out)return
   await el('coherent46').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
   await p.waitForTimeout(130)
   await el('coherent46').screenshot({path:out+'/'+tag+'.png'})
  }
  async function save(){
   await wait()
   const [file]=await Promise.all([p.waitForEvent('download'),el('c46Save').click()])
   const r=JSON.parse(fs.readFileSync(await file.path()))
   await file.delete()
   assert.equal(r.schema,'gwlab.coherent/1')
   assert.equal(r.samples.length,r.count)
   assert.equal(r.intervals.length,5)
   assert.equal(r.data.length,1152)
   assert(r.samples.every(a=>a.length===7&&a.every(Number.isFinite)))
   assert(Math.abs(r.samples.reduce((v,row)=>v+row[5],0)-1)<1e-9)
   assert(r.lo.every((v,i)=>v<=r.mid[i]&&r.mid[i]<=r.hi[i]))
   return r
  }
  const stamp=Date.now()
  await p.goto(new URL('network/voyage41.html?source=emri&orbit=inner&years=4&coherent=1#coherent46',base).href)
  await wait()
  report.firstReadyMs=Date.now()-stamp
  const first=await save()
  assert(!first.truth)
  assert.equal(first.cfg.ref,'inner')
  await shot('coherent46-zh')
  const pre=await el('c46Point').innerText()
  await el('c46Epoch').selectOption('1')
  await el('c46Channel').selectOption('5')
  await el('c46Wave').press('ArrowLeft')
  assert.notEqual(await el('c46Point').innerText(),pre)
  await el('c46Noisy').check()
  await el('c46Pair').selectOption('4')
  assert((await el('c46Cloud').getAttribute('aria-label')).includes('χ'))
  await el('c46Reveal').click()
  const known=await save()
  assert(known.truth.check.error<.01)
  assert.deepEqual(known.intervals,first.intervals)
  await p.locator('#c46Calibration summary').click()
  assert.equal(await p.locator('#c46CalRows .c46-row').count(),4)
  await el('gw-language').click()
  await p.waitForFunction(()=>document.getElementById('c46Title').innerText.includes('coherent'))
  for(const w of [1430,880,390,320]){
   await p.setViewportSize({width:w,height:w<600?1500:920});await p.waitForTimeout(150)
   const overflow=await el('coherent46').evaluate(el=>el.scrollWidth-el.clientWidth)
   report.layouts.push([w,overflow]);assert(overflow<=1)
   assert(!/[一-龥]/.test(await el('coherent46').innerText()))
   if(w===1430||w===390)await shot('coherent46-en-'+w)
  }
  await p.setViewportSize({width:1390,height:980})
  await el('c46Seed').fill('0');await el('c46Run').click()
  await p.waitForSelector('#coherent46[data-state=error]')
  await el('c46Seed').fill('46018');await el('c46Seed').press('Enter')
  await wait()
  const next=await save()
  assert.equal(next.seed,46018)
  assert(!next.truth)
  assert.notDeepEqual(first.data,next.data)
  await el('orbitKind').selectOption('retro')
  await p.waitForFunction(()=>document.getElementById('c46Scope').textContent.includes('Retrograde'))
  const retro=await save()
  assert.equal(retro.cfg.ref,'retro')
  assert(retro.phase[3].phiReference<0)
  report.ess=[first.ess,next.ess,retro.ess];report.snr=known.truth.check.snr
  report.peak=first.peak;report.refCycles=first.phase[3].phiReference/(2*Math.PI)
  await p.locator('button[data-id=gb]').click()
  await el('coherent46').waitFor({state:'hidden'})
  report.passed=report.errors.length===0
  assert(report.passed)
 }finally{await b.close()}
})().catch(e=>{report.errors.push(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
