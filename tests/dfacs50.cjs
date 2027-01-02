'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),pw=require('playwright')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],layouts:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=b.version()
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1410,height:950}})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.setDefaultTimeout(60000)
  await p.goto(new URL('instruments/?lab=free#lab50',base).href,{waitUntil:'domcontentloaded'})
  const root=p.locator('#dfacs50'),q=id=>p.locator('#jet50-'+id),state=()=>root.evaluate(n=>({...n.dataset}))
  await p.locator('#dfacs50[data-ready=true]').waitFor()
  const baseline=await state()
  assert.equal(+baseline.clip,0)
  assert.equal(+baseline.time,5.5)
  assert(Math.abs(+baseline.x-5.823467012789004e-10)<1e-19)
  await q('preset').click()
  const low=await state()
  assert.equal(+low.clip,47.5)
  assert.equal(+low.time,20)
  assert.equal(await q('status').getAttribute('data-high'),'true')
  assert.notEqual(low.yaw,baseline.yaw)
  await q('delay').press('End')
  assert(+(await state()).margin < +low.margin)
  await q('preset').click()
  assert.equal((await state()).x,low.x)
  const params=new URL(p.url()).searchParams.get('twin50')
  assert(params&&new URL(await p.locator('#tour48').getAttribute('href')).searchParams.get('twin50')===params)
  await p.reload({waitUntil:'domcontentloaded'})
  await p.locator('#dfacs50[data-ready=true]').waitFor()
  assert.deepEqual(await state(),low)
  await q('time').press('ArrowRight')
  assert.equal(+(await state()).time,20.5)
  await q('plot').click({position:{x:59,y:115}})
  assert.equal(+(await state()).time,0)
  for(const button of await q('pairs').locator('button').all()){
   await button.click()
   assert.equal(await button.getAttribute('aria-pressed'),'true')
  }
  await q('pairs').locator('button').first().click()
  await q('preset').click()
  for(const lang of ['zh','en']){
   if(lang==='en')await p.locator('#gw-language').click()
   await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang)
   const txt=await root.innerText()
   assert.equal(/[㐀-鿿]/.test(txt),lang==='zh')
   for(const width of [1410,1031,800,390,320]){
    await p.setViewportSize({width,height:975})
    const item=await root.evaluate(n=>{
     const c=n.querySelector('canvas'),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data
     let ink=0
     for(let i=3;i<p.length;i+=4)ink+=p[i]>100
     return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,local:n.scrollWidth-n.clientWidth,ink}
    })
    assert(item.overflow<=1&&item.local<=1&&item.ink>300,JSON.stringify(item))
    report.layouts.push({lang,...item})
    if(out&&(width===1410||width===390))await root.screenshot({path:out+'/jets-'+lang+width+'.png'})
   }
  }
  const [dl]=await Promise.all([p.waitForEvent('download'),q('csv').click()])
  const raw=fs.readFileSync(await dl.path(),'utf8'),data=raw.trim().split('\n').slice(1).map(row=>row.split(',').map(Number))
  if(out)fs.writeFileSync(out+'/'+dl.suggestedFilename(),raw)
  assert.equal(data.length,513)
  for(const row of data){
   assert(row.every(Number.isFinite)&&row.length===45)
   assert(Math.abs(row[6]*25e-6-row[7])<1e-22)
   for(let i=0;i<12;i++){
    assert(Math.abs(Math.min(1e-8,row[9+i])-row[21+i])<1e-22)
    assert(row[33+i]>=0&&row[33+i]<=1.00000001e-8)
   }
  }
  assert.equal(data[40][1],+low.x)
  report.csv=[data.length,data[0].length];report.baseline=baseline;report.low=low
  await q('reset').click()
  assert.deepEqual(await state(),baseline)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
