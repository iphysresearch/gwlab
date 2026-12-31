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
  const el=s=>p.locator('#fit38'+s),state=v=>p.waitForSelector('#fit38[data-state='+v+']')
  const save=async()=>{
   const [d]=await Promise.all([p.waitForEvent('download'),el('Save').click()])
   const fit=JSON.parse(fs.readFileSync(await d.path(),'utf8'))
   assert.equal(fit.schema,'gwlab.fit38/v1')
   assert(normalized(fit.total)&&normalized(fit.noise.map(q=>q.p)))
   for(const z of fit.bands){
    assert(normalized(z.count))
    assert(z.cells.every(c=>c.p>=0&&c.p<1.0000001))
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
  await p.goto(url+'?fit=prior#fit38')
  await state('done')
  result.initial_ms=Date.now()-start
  assert(await el('Prior').isChecked())
  const before=await el('Detail').innerText()
  await el('Sky').press('ArrowRight')
  assert.notEqual(before,await el('Detail').innerText())
  const bin=await el('Bin').inputValue()
  await el('Map').press('ArrowLeft')
  assert.notEqual(bin,await el('Bin').inputValue())
  await el('Bands').locator('button').last().click()
  await el('Reveal').check()
  assert((await el('Warning').innerText()).includes('注入'))
  const prior=await save()
  assert.equal(prior.product,'prior')
  assert.equal(prior.observed,null)
  assert.equal(prior.windowSHA256,null)
  assert.equal(prior.samples.length,512)
  assert.equal(prior.statesPerBand,8779)
  result.prior={mode:prior.mode,tv:prior.totalTV}
  await layout('zh')
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.getElementById('fit38Warning').innerText.includes('Violet'))
  assert(!/[\u4e00-\u9fff]/u.test(await el('').innerText()))
  await layout('en')
  await el('Prior').uncheck()
  await state('idle')
  assert(await el('Save').isDisabled())
  await el('Centers').fill('3, 3.001')
  await el('Run').click();await state('overlap')
  await el('Centers').fill('1.2, 2, 3, 4')
  await p.evaluate(()=>{document.getElementById('fit38Run').click();document.getElementById('fit38Stop').click()})
  await state('cancelled')
  await el('Run').click();await state('done')
  assert(!await el('Reveal').isVisible())
  const demo=await save()
  assert.equal(demo.product,'demo')
  assert.equal(demo.observed.orbit,'LISA-analytic')
  assert.match(demo.windowSHA256,/^[a-f0-9]{64}$/)
  assert.equal(demo.bands.length,4)
  assert.notEqual(demo.projectionSHA256,prior.projectionSHA256)
  result.demo={n:demo.n,mode:demo.mode,logBF:demo.logBF}
  await el('Centers').fill('2, 3')
  await el('Grid').selectOption('quick')
  await el('Draws').selectOption('128')
  await el('Rate').selectOption('2')
  await el('Wide').check()
  await el('Run').click();await state('done')
  const two=await save()
  assert.equal(two.samples.length,128)
  assert.equal(two.bands.length,2)
  assert.equal(two.windowSHA256,demo.windowSHA256)
  assert.equal(two.config.rate,2)
  assert.equal(two.config.noisePrior,'wide')
  assert.equal(two.noise.at(-1).eta,512)
  assert.equal(two.noise.length,44)
  assert.equal(await el('Noise').locator('tr').count(),11)
  assert.equal(two.statesPerBand,3917)
  await p.locator('#next').click()
  await state('idle')
  assert(await el('Save').isDisabled())
  assert.deepEqual(result.errors,[])
  result.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);result.errors.push(e.message);process.exitCode=1})
.finally(()=>console.log(JSON.stringify(result)))
