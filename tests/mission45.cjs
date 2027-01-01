'use strict'
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const r={engine,passed:false,errors:[],layouts:[],epochs:[]}
;(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 r.version=browser.version()
 try{
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:960}})
  p.setDefaultTimeout(120000)
  if(out)fs.mkdirSync(out,{recursive:true})
  const el=id=>p.locator('#'+id)
  const ready=()=>p.waitForSelector('#v41[data-state=ready][data-map=ready] #save:enabled')
  const shot=async key=>{if(out)await p.screenshot({path:out+'/'+key+'.png'})}
  p.on('pageerror',e=>r.errors.push(e.message))
  p.on('response',q=>{if(q.status()>=400&&q.url().startsWith(base))r.errors.push(q.url())})
  const url=new URL('network/voyage41.html?source=emri&orbit=inner&years=4&day=1461&sky=marginal&compare=1#mission45',base)
  const download=async()=>{
   await ready()
   const [file]=await Promise.all([p.waitForEvent('download'),el('save').click()])
   const x=JSON.parse(fs.readFileSync(await file.path()))
   const now=x.now,a=x.forecast45
   for(const c of ['trace','track','spectrum44','m40Orbit'])assert.equal(+await el(c).getAttribute('data-epoch'),now.day)
   assert.equal(now.day,x.sky.day)
   if(a){
    assert.deepEqual(a.indices,x.instantaneous.indices)
    assert.equal(x.source.modes.length,a.indices.length)
    assert.equal(x.polarizations.plus[48],now.source.plus)
    if(x.constellations)for(const [k,v] of Object.entries(x.constellations)){
     assert.equal(now.rows[k].A,v?.A[48]??null)
     assert.equal(now.rows[k].E,v?.E[48]??null)
    }
   }
   r.epochs.push({day:now.day,kept:a?.indices.length,area:x.sky.area,snr:now.rows.network.snr})
   return x
  }
  await p.goto(url.href);await ready();await shot('network')
  const d=await download()
  assert.equal(d.forecast45.theta,57)
  assert(Math.abs(d.now.rows.network.snr-63.60865093)<1e-4)
  assert(d.sky.area>1&&d.sky.area<1.6)
  await el('distance45').fill('1600');await el('distance45').press('Enter')
  const half=await download()
  assert.equal(half.now.rows.network.snr*2,d.now.rows.network.snr)
  assert.equal(half.source.cycles,d.source.cycles)
  assert(half.sky.area>d.sky.area)
  await el('theta45').selectOption('115')
  await el('scale45').selectOption('2')
  await el('tol44').selectOption('0.03')
  await el('phi45').fill('45');await el('phi45').press('Enter')
  const t=await download()
  assert.equal(t.source.m1,2e6);assert.equal(t.forecast45.phi,45)
  assert.equal(t.source.inclination,115);assert(t.forecast45.count>800)
  assert(t.forecast45.indices.length<t.forecast45.count)
  await el('trace').press('2')
  assert.equal(await el('channel').inputValue(),'lisa')
  await el('metric').selectOption('snr')
  await el('track').press('ArrowLeft')
  const prev=await download()
  assert(prev.now.day<t.now.day&&prev.now.rows.network.snr<t.now.rows.network.snr)
  await el('gw-language').click();await p.waitForSelector('html[lang=en]')
  assert(!/[一-龥]/.test(await el('mission45').innerText()))
  await el('mission45').scrollIntoViewIfNeeded();await shot('scaled')
  for(const width of [890,390,320]){
   await p.setViewportSize({width,height:880})
   const overflow=await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#mission45,#workspace'),s=>s.scrollWidth-s.clientWidth)))
   r.layouts.push([width,overflow]);assert(overflow<3,JSON.stringify(r.layouts))
   if(width===390)await shot('phone')
  }
  await p.waitForFunction(()=>location.search.includes('theta=115')&&location.search.includes('scale=2'))
  await p.reload();const restored=await download()
  assert.deepEqual(restored.forecast45,prev.forecast45)
  assert.equal(restored.now.rows.network.snr,prev.now.rows.network.snr)
  await el('forecast45').selectOption('classic')
  const classic=await download()
  assert.equal(classic.forecast44.modes.length,15)
  assert.equal(classic.source.m1,1e6)
  assert.deepEqual(r.errors,[]);r.passed=true
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(r)))
