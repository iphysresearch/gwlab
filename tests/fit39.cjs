'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const engine=process.env.BROWSER||'chromium',base=(process.argv[2]||'http://127.0.0.1:8080/gwlab/').replace(/\/*$/,'/')
const folder=process.argv[3],result={engine,passed:false,errors:[],widths:[]}
const normalized=a=>a.every(v=>v>=0&&v<=1+1e-8)&&Math.abs(a.reduce((s,x)=>s+x,0)-1)<1e-7
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  if(folder)fs.mkdirSync(folder,{recursive:true})
  result.version=b.version()
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:1100},acceptDownloads:true})
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>result.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)result.errors.push(new URL(r.url()).pathname)})
  const el=s=>p.locator('#fit39'+s),state=v=>p.waitForSelector('#fit39[data-state='+v+']')
  const save=async()=>{
   const [d]=await Promise.all([p.waitForEvent('download'),el('Save').click()])
   const fit=JSON.parse(fs.readFileSync(await d.path(),'utf8'))
   assert.equal(fit.schema,'gwlab.fit39/v1')
   assert(normalized(fit.summary.count))
   for(const b of fit.summary.bands)assert(normalized(b.count)&&b.alpha.every(Number.isFinite))
   assert(fit.chains.length===fit.config.ladders)
   for(const c of fit.chains){
    assert.equal(c.length,fit.config.steps-fit.config.burn)
    for(const d of c){
     assert.equal(d.k,d.sources.length)
     assert(d.sources.every(x=>Math.abs(x.f)<=5&&x.frequency_Hz>0&&x.amp.length===4))
    }
   }
   assert(!('truth' in fit)&&!('data' in fit)&&!('path' in fit))
   assert.match(fit.projectionSHA256,/^[0-9a-f]{64}$/)
   return fit
  }
  async function layout(lang){
   for(const width of [320,390,640,810,900,1030,1440]){
    await p.setViewportSize({width,height:width<500?870:1140})
    const dx=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    result.widths.push([lang,width,dx]);assert(dx<=1,lang+' overflow at '+width)
    if(folder&&(width===390||width===1440)){
     const height=await el('').evaluate(e=>e.offsetHeight)
     await p.setViewportSize({width,height:height+240})
     await el('').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
     await el('').screenshot({path:path.join(folder,lang+'-'+width+'.png')})
    }
   }
  }
  const url=base+'network/challenge.html'
  const start=Date.now()
  await p.goto(url+'?fit=39#fit39')
  await state('done')
  result.initial_ms=Date.now()-start
  assert(await el('Prior').isChecked())
  const before=await el('Detail').innerText()
  await el('Bands').locator('button').last().click()
  assert.notEqual(before,await el('Detail').innerText())
  await el('Reveal').check()
  assert((await el('Warning').innerText()).includes('注入'))
  assert(await el('Sky').evaluate(c=>c.toDataURL().length>3000))
  const prior=await save()
  assert.equal(prior.product,'prior')
  assert.equal(prior.observed,null)
  assert.equal(prior.windowSHA256,null)
  assert.equal(prior.summary.retained,768)
  assert(prior.stats.transfer.accepted>0&&prior.stats.swap.accepted>0)
  result.prior={retained:prior.summary.retained,tv:prior.summary.countTV,transfers:prior.stats.transfer.accepted}
  await layout('zh')
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.getElementById('fit39Warning').innerText.includes('Violet'))
  assert(!/[一-鿿]/u.test(await el('').innerText()))
  await layout('en')
  await el('Prior').uncheck()
  await state('idle')
  assert(await el('Save').isDisabled())
  await el('Centers').fill('3, 3.001')
  await el('Run').click();await state('overlap')
  await el('Centers').fill('1.2, 2, 3, 4')
  await p.evaluate(()=>{document.getElementById('fit39Run').click();document.getElementById('fit39Stop').click()})
  await state('cancelled')
  await el('Steps').selectOption('128')
  await el('Ladders').selectOption('4')
  await el('Max').selectOption('8')
  await el('Run').click();await state('done')
  assert(!await el('Reveal').isVisible())
  const demo=await save()
  assert.equal(demo.product,'demo')
  assert.equal(demo.observed.orbit,'LISA-analytic')
  assert.match(demo.windowSHA256,/^[a-f0-9]{64}$/)
  assert.equal(demo.summary.bands.length,4)
  assert.equal(demo.config.maxK,8)
  assert.equal(demo.chains.length,4)
  assert.notEqual(demo.projectionSHA256,prior.projectionSHA256)
  result.demo={n:demo.n,retained:demo.summary.retained,ladders:demo.chains.length}
  await el('Centers').fill('1.2, 2')
  await el('Run').click();await state('done')
  const two=await save()
  assert.equal(two.summary.bands.length,2)
  assert.equal(two.windowSHA256,demo.windowSHA256)
  assert.equal(two.summary.count.length,17)
  await p.locator('#next').click()
  await state('idle')
  assert(await el('Save').isDisabled())
  assert.deepEqual(result.errors,[])
  result.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);result.errors.push(e.message);process.exitCode=1})
.finally(()=>console.log(JSON.stringify(result)))
