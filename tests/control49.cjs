'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),pw=require('playwright')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const r={engine,passed:false,layouts:[],downloads:[],errors:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 r.version=b.version()
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1390,height:975}})
  p.on('pageerror',e=>r.errors.push(e.message));p.setDefaultTimeout(65000)
  await p.goto(new URL('instruments/?lab=free#detail49',base).href,{waitUntil:'domcontentloaded'})
  const id=k=>p.locator('#df'+k+'49'),root=p.locator('#df49')
  const state=()=>root.evaluate(e=>({yaw:+e.dataset.jitter,asd:+e.dataset.pathAsd,mode:e.dataset.mode}))
  async function csv(mode){
   const [d]=await Promise.all([p.waitForEvent('download'),id('Save').click()])
   const raw=fs.readFileSync(await d.path(),'utf8')
   const a=raw.trim().split('\n').slice(1).map(l=>l.split(',').map(Number))
   assert.equal(d.suggestedFilename(),'GWLab-DFACS-'+mode+'.csv')
   assert.equal(a.length,513)
   assert(a.every(t=>t.length===8&&t.every(Number.isFinite)))
   assert(a.every(t=>Math.abs(t[7]-t[6]*25e-6)<1e-24))
   if(out)fs.writeFileSync(out+'/'+d.suggestedFilename(),raw)
   r.downloads.push([mode,a.length,Math.max(...a.map(t=>Math.abs(t[7])))])
   return a
  }
  await p.locator('#df49[data-mode=steady]').waitFor()
  const ref=await state()
  assert(Math.abs(ref.yaw-9.776197155288293e-9)<1e-17)
  assert(Math.abs(ref.asd-2.7055372604663805e-13)<1e-22)
  const steady=await csv('steady')
  assert(Math.abs(steady[512][0]-2000/3)<1e-9)
  await id('torque').press('Home')
  assert((await state()).yaw<ref.yaw)
  const change=async(k,v)=>id(k).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v)
  await change('lever',0)
  assert.equal((await state()).yaw,0)
  await id('read').press('Home');assert.equal((await state()).asd,0)
  await id('Reset').click()
  assert.deepEqual(await state(),ref)
  await change('ttl',0)
  const nul=await state()
  assert.equal(nul.asd,0);assert.equal(nul.yaw,ref.yaw)
  await id('Reset').click()
  await p.locator('#b48f').press('End')
  assert.notEqual((await state()).yaw,ref.yaw)
  await p.locator('#reset48').click()
  assert.deepEqual(await state(),ref)
  await id('Pulse').click()
  const pulse=await csv('pulse')
  assert.equal(pulse[512][0],256)
  assert(pulse[0].every(a=>a===0))
  await id('Seek').press('ArrowRight')
  assert.equal(await id('Seek').inputValue(),'11')
  assert.match(await id('Now').innerText(),/5\.5 s/)
  const txt=await id('Moment').innerText()
  await id('read').press('End')
  assert.equal(await id('Moment').innerText(),txt)
  assert((await state()).asd>ref.asd)
  await id('Reset').click()
  for(const lang of ['zh','en']){
   if(lang==='en'){
    await p.locator('#gw-language').click()
    await p.waitForFunction(()=>document.querySelector('#dfTitle49').textContent.includes('thrust'))
    assert(!/[\u3400-\u9fff]/.test(await root.innerText()))
    await id('Steady').click()
   }
   for(const width of [1390,1031,768,390,320]){
    await p.setViewportSize({width,height:1000});await p.waitForTimeout(135)
    await id('Trace').scrollIntoViewIfNeeded()
    const v=await root.evaluate(el=>{
     const canvas=el.querySelector('canvas'),c=canvas.getContext('2d')
     const rgba=c.getImageData(0,0,canvas.width,canvas.height).data
     let colored=0
     for(let i=3;i<rgba.length;i+=4)colored+=rgba[i]>120
     return {density:colored/(canvas.width*canvas.height),width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,local:el.scrollWidth-el.clientWidth,colored}
    })
    r.layouts.push({lang,...v})
    assert(v.overflow<=1&&v.local<=1&&v.density>0.007,JSON.stringify(v))
    if(out&&((width===1390&&lang==='zh')||(width===390&&lang==='en'))){
     await p.evaluate(()=>window.scrollTo(0,0))
     await root.screenshot({path:out+'/control-'+lang+'.png'})
    }
   }
  }
  assert.equal((await state()).mode,'steady')
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(r)))
