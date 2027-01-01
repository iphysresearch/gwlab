'use strict'
// Exercise the delivered application over HTTP. No private model imports.
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const r={engine,passed:false,tracks:0,errors:[],layouts:[],values:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 r.version=b.version()
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1470,height:980}})
  p.setDefaultTimeout(105000)
  if(out)fs.mkdirSync(out,{recursive:true})
  const loc=id=>p.locator('#'+id)
  const ready=()=>p.waitForSelector('#v41[data-state=ready][data-map=ready] #save:enabled')
  const shot=async key=>{if(out)await p.screenshot({path:out+'/'+key+'.png',fullPage:true})}
  p.on('pageerror',e=>r.errors.push(e.message))
  p.on('response',q=>{if(q.status()>=400&&q.url().startsWith(base))r.errors.push(q.url())})
  await p.goto(new URL('network/voyage41.html?source=emri&forecast=classic&orbit=inner&day=1461&sky=continuous',base).href)
  await ready()
  await loc('comparePhase').click()
  await loc('compare43').click()
  for(const ref of ['inner','outer','retro']){
   if(ref!=='inner'){await loc('orbitKind').selectOption(ref);await ready()}
   assert.equal(await loc('phase43').getAttribute('data-ref'),ref)
   assert.equal(await loc('phase43').getAttribute('data-epoch'),'1461')
   assert.equal(await loc('metric').inputValue(),'phase')
   const [f]=await Promise.all([p.waitForEvent('download'),loc('save').click()])
   const d=JSON.parse(fs.readFileSync(await f.path()))
   if(out)await f.saveAs(out+'/GWLab-'+ref+'.json')
   await f.delete()
   const q=d.phaseComparison,s=d.sky.posterior
   assert.equal(q.reference,ref);assert.equal(d.source.flux,'bhpt43')
   assert(Math.abs(q.cycles-d.source.cycles+1/3)<1e-7)
   assert.equal(d.source.frequencies[2]<0,ref==='retro')
   assert(Math.abs(q.medium-q.cycles)<Math.abs(q.coarse-q.cycles))
   assert.equal(d.now.day,d.sky.day);assert.equal(d.now.rows.network.snr,d.sky.snr)
   for(const key of ['taiji','lisa','tianqin']){
    const row=d.constellations[key]
    if(row)for(const k of ['A','E'])assert.equal(row[k][48],d.now.rows[key][k])
    else assert(!d.now.active.includes(key))
   }
   assert(s.count>=1024&&s.ess>0&&s.ess<=s.count+1e-8)
   assert.equal(s.draws.length,s.count);assert.equal(s.columns.length,8)
   assert(s.draws.every(a=>a.length===8&&a.every(Number.isFinite)&&Math.abs(a[1])<=90&&a[6]>=0))
   assert(Math.abs(s.draws.reduce((a,c)=>a+c[6],0)-1)<1e-8)
   assert(await loc('posterior43').isVisible())
   assert(s.status==='ok'&&s.area90>s.area50)
   r.tracks++;r.values.push({ref,drift:q.proxy-q.cycles,medium:q.medium-q.cycles,coarse:q.coarse-q.cycles,snr:d.sky.snr,grid:d.sky.area,area:s.area90,ess:s.ess})
   await shot(ref)
  }
  r.continuous=true
  await p.locator('button[data-camera=lisa]').click()
  assert.equal(await loc('channel').inputValue(),'lisa')
  await loc('compare43').click()
  await loc('gw-language').click()
  await p.waitForSelector('html[lang=en]')
  for(const width of [1220,760,390,320]){
   await p.setViewportSize({width,height:840});await p.waitForTimeout(150)
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   r.layouts.push([width,overflow]);assert(overflow<=1)
   assert(!/[一-龥]/.test(await loc('v41').innerText()))
   if(width===390)await shot('lisa-en')
  }
  await p.setViewportSize({width:1430,height:980})
  await loc('sb-tools').click()
  await p.locator('[data-route29=null43]').click()
  await p.waitForSelector('#coherent41[data-ready=true]')
  assert.equal(await loc('rank').inputValue(),'2')
  assert.equal(await loc('align').inputValue(),'1')
  r.aligned=true
  await shot('null-en')
  assert.deepEqual(r.errors,[]);r.passed=true
 }finally{await b.close()}
})().catch(e=>{r.errors.push(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(r)))
