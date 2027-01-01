'use strict'
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const r={engine,passed:false,errors:[],layouts:[],tracks:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 r.version=b.version()
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:950}})
  p.setDefaultTimeout(100000)
  if(out)fs.mkdirSync(out,{recursive:true})
  const loc=id=>p.locator('#'+id)
  const ready=async()=>{
   await p.waitForSelector('#v41[data-state=ready][data-map=ready] #save:enabled')
   await p.waitForSelector('#spectrum44[data-checked=true]')
  }
  const shot=async key=>{if(out)await p.screenshot({path:out+'/'+key+'.png',fullPage:true})}
  p.on('pageerror',e=>r.errors.push(e.message))
  p.on('response',q=>{if(q.status()>=400&&q.url().startsWith(base))r.errors.push(q.url())})
  const target=new URL('network/voyage41.html?source=emri&forecast=classic&orbit=inner&day=775.25&compare=1&amp=teuk&cut=0.003#spectrum44',base).href
  const get=async()=>{
   await ready()
   const [f]=await Promise.all([p.waitForEvent('download'),loc('save').click()])
   const d=JSON.parse(fs.readFileSync(await f.path()))
   const a=d.instantaneous
   assert.equal(d.forecast44.modes.length,15)
   assert.equal(a.indices.length,d.source.modes.length)
   assert.equal(a.indices.length,+await loc('spectrum44').getAttribute('data-kept'))
   assert.equal(a.day,+await loc('spectrum44').getAttribute('data-epoch'))
   assert.equal(d.polarizations.plus[48],d.source.plus)
   assert.equal(d.polarizations.cross[48],d.source.cross)
   assert(!a.bankLoadFailed)
   for(const id of ['taiji','lisa','tianqin']){
    const row=d.constellations[id],s=a.stats[id]
    assert.equal(!!s,!!row)
    if(!row)continue
    assert.equal(row.A.length,97)
    for(const k of ['A','E'])assert.equal(row[k][48],d.now.rows[id][k])
    assert(Number.isFinite(s.relative)&&s.n>0)
   }
   r.tracks.push({day:a.day,ref:a.ref,model:a.model,cut:a.tolerance,total:a.count,used:a.indices.length,error:a.stats.taiji.relative})
   return d
  }
  await p.goto(target);await ready()
  const a=await get()
  assert.equal(a.instantaneous.model,'teukolsky')
  assert.equal(a.instantaneous.count,800)
  assert.equal(a.instantaneous.day,775.25)
  await loc('tol44').selectOption('0.03')
  const preview=await get()
  assert(preview.source.modes.length<a.source.modes.length)
  assert(preview.instantaneous.stats.taiji.relative>0)
  assert.deepEqual(preview.forecast44,a.forecast44)
  await shot('preview')
  await loc('tol44').selectOption('0')
  const full=await get()
  assert.equal(full.instantaneous.stats.taiji.max,0)
  for(const id in preview.instantaneous.stats){
   for(const k of ['A','E']){
    const delta=preview.constellations[id][k].map((v,i)=>v===null?null:v-full.constellations[id][k][i])
    assert.deepEqual(delta,preview.instantaneous.stats[id]['residual'+k])
   }
  }
  await loc('amp44').selectOption('legacy')
  assert.equal((await get()).source.modes.length,15)
  await loc('amp44').selectOption('envelope')
  await loc('tol44').selectOption('0.003')
  assert.equal((await get()).instantaneous.count,50)
  await loc('amp44').selectOption('teuk')
  await loc('play').click()
  await loc('orbitKind').selectOption('outer')
  await ready()
  for(const t of ['91.31249','91.31251']){
   await loc('day').fill(t);await loc('day').press('Enter')
   const d=await get()
   assert.equal(d.instantaneous.day,+t)
   assert.equal(d.instantaneous.count,480)
   assert.equal(!!d.constellations.tianqin,+t<91.3125)
   if(d.constellations.tianqin)assert.equal(d.constellations.tianqin.A.at(-1),null)
  }
  await loc('orbitKind').selectOption('retro');await ready()
  await loc('day').fill('775.25');await loc('day').press('Enter')
  await loc('gw-language').click();await p.waitForSelector('html[lang=en]')
  const d=await get()
  assert.equal(d.instantaneous.count,720)
  await p.waitForFunction(()=>location.search.includes('orbit=retro')&&location.search.includes('day=775.25'))
  await p.reload();await ready()
  assert.deepEqual((await get()).instantaneous,d.instantaneous)
  await shot('retro')
  for(const width of [1000,760,390,320]){
   await p.setViewportSize({width,height:840})
   const overflow=await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#spectrum44,#intrinsic44'),s=>s.scrollWidth-s.clientWidth)))
   r.layouts.push([width,overflow])
   assert(overflow<3,JSON.stringify(r.layouts))
   if(width===390)await shot('phone')
  }
  if(engine==='chromium'){
   await p.route('**/teuk44.mjs',route=>route.abort())
   await p.goto(target);await ready()
   assert.equal(await loc('amp44').inputValue(),'envelope')
   assert(await loc('amp44').locator('option[value=teuk]').isDisabled())
   r.fallback=true
  }
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(r)))
