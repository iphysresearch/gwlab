// Standalone Playwright regression against a sealed Pages build.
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
  const wait=()=>p.waitForSelector('#intrinsic44[data-state=ready] #i44Save:visible')
  const shot=async tag=>{
   if(!out)return
   await el('intrinsic44').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
   await p.waitForTimeout(130)
   await el('intrinsic44').screenshot({path:out+'/'+tag+'.png'})
  }
  async function save(tag){
   await wait()
   const [file]=await Promise.all([p.waitForEvent('download'),el('i44Save').click()])
   const r=JSON.parse(fs.readFileSync(await file.path()))
   if(out&&tag)await file.saveAs(out+'/GWLab-'+tag+'.json')
   await file.delete()
   assert.equal(r.schema,'gwlab.intrinsic/1')
   assert.equal(r.status,'ok')
   assert.equal(r.samples.length,r.count)
   assert.equal(r.intervals.length,7)
   assert(r.samples.every(a=>a.length===10&&a.every(Number.isFinite)))
   assert(Math.abs(r.samples.reduce((v,row)=>v+row[7],0)-1)<1e-9)
   return r
  }
  await p.goto(new URL('network/voyage41.html?source=emri&orbit=inner&intrinsic=1#intrinsic44',base).href)
  await wait()
  const first=await save()
  assert.equal(first.truth,undefined)
  assert.equal(first.cfg.p,13)
  await el('i44Reveal').click()
  const known=await save('joint')
  assert.deepEqual(known.samples,first.samples)
  assert.equal(known.truth.length,7)
  assert.equal(await el('i44Rows').locator('.i44-band').count(),7)
  await el('i44Summary').click()
  assert((await el('i44Results').innerText()).includes('89.06%'))
  await shot('orbit')
  await el('i44Pair').selectOption('3')
  assert((await el('i44Canvas').getAttribute('aria-label')).includes('sin β'))
  await el('gw-language').click()
  await p.waitForSelector('html[lang=en]')
  await p.waitForFunction(()=>document.getElementById('i44Title').innerText.includes('Kerr'))
  for(const w of [1430,880,390,320]){
   await p.setViewportSize({width:w,height:w<600?1600:900});await p.waitForTimeout(140)
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([w,overflow]);assert(overflow<=1)
   assert(!/[一-龥]/.test(await el('intrinsic44').innerText()))
   if(w===1430||w===390)await shot('sky-'+w)
  }
  await p.setViewportSize({width:1390,height:980})
  await el('i44Noise').selectOption('2')
  await wait()
  assert.equal(await el('i44Reveal').getAttribute('aria-pressed'),'false')
  await el('i44Reveal').click()
  const noisy=await save('noisy')
  assert.deepEqual(noisy.truth,known.truth)
  assert.equal(noisy.cfg.noise,2)
  assert.notDeepEqual(noisy.obs,known.obs)
  await el('i44Seed').fill('0')
  await el('i44Run').click()
  await p.waitForSelector('#intrinsic44[data-state=error]')
  await el('i44Seed').fill('44002');await el('i44Seed').press('Tab');await wait()
  const newRun=await save()
  assert.equal(newRun.seed,44002)
  await el('orbitKind').selectOption('retro')
  await p.waitForFunction(()=>document.getElementById('intrinsic44').dataset.state==='ready'&&Number(document.querySelector('#i44Rows .i44-band b')?.innerText)>15)
  const retro=await save('retro')
  assert.equal(retro.cfg.x,-.7)
  assert(retro.intervals[2].q[2]<0)
  report.ess=[first.ess,noisy.ess,retro.ess]
  report.counts=[first.count,noisy.count,retro.count]
  await p.locator('button[data-id=gb]').click()
  await el('intrinsic44').waitFor({state:'hidden'})
  report.passed=report.errors.length===0
  assert(report.passed)
 }finally{await b.close()}
})().catch(e=>{report.errors.push(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
