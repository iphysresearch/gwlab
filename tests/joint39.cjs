// No local challenge files are used by this browser matrix.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const report={passed:false,engine,errors:[],layouts:[]}
;(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true})
 const browser=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  report.version=browser.version()
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:960}})
  p.setDefaultTimeout(25000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+new URL(r.url()).pathname)})
  const el=id=>p.locator('#j39'+id),click=id=>el(id).click(),run=()=>p.locator('#joint39Run').click()
  const state=s=>p.waitForSelector('#joint39[data-state='+s+']')
  async function save(){
   const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#joint39Save').click()])
   const r=JSON.parse(fs.readFileSync(await d.path(),'utf8'));await d.delete()
   assert.equal(r.schema,'gwlab.coherent/v1')
   assert(r.frames.at(-1).fits.every(f=>Math.abs(f.probability.reduce((s,x)=>s+x,0)-1)<1e-9))
   return r
  }
  async function layout(w,lang){
   await p.setViewportSize({width:w,height:960})
   await p.waitForTimeout(100)
   const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([w,lang,over]);assert(over<=1)
   assert.equal(/[\u3400-\u9fff]/.test(await p.locator('#joint39').innerText()),lang==='zh')
   if(out&&[1440,375].includes(w))await p.locator('#joint39').screenshot({path:path.join(out,'joint39-'+engine+'-'+lang+'-'+w+'.png')})
  }
  await p.goto(base+'network/joint39.html');await state('done')
  const r=await save();assert.equal(r.frames.length,90);assert(r.linked)
  assert.equal(r.truth.amp,3);report.peak=r.frames.at(-1).fits[2].k
  assert(Math.abs(report.peak-490)<8)
  await layout(1440,'zh')
  await el('Time').fill('5');const first=await el('Clock').innerText()
  await el('Response').press('ArrowRight');assert.notEqual(await el('Clock').innerText(),first)
  await el('View').selectOption('power');await el('Zoom').uncheck()
  await click('Play');await p.waitForTimeout(450);await click('Play')
  assert(Number(await el('Time').inputValue())>6)
  for(const key of ['Response','Evidence','Posterior']){
   const colors=await el(key).evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((x,i)=>i%4===3&&x).length)
   assert(colors>200)
  }
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.getElementById('j39Notice').innerText.includes('synthetic binary'))
  for(const width of [320,375,768,1440])await layout(width,'en')
  await el('Days').selectOption('32');await state('idle');assert(await p.locator('#joint39Save').isDisabled())
  await el('Epoch').fill('-18000');await el('Hz').fill('2.7');await run();await state('done')
  const short=await save()
  assert.equal(short.settings.hz,.0027);assert.equal(short.frames.length,8)
  assert.equal(short.series[1][0].physical-short.series[1][0].midpoint,-18000)
  await el('Mode').selectOption('parallel')
  assert(await el('Epoch').isHidden()&&await el('Ack').isHidden());await run();await state('error')
  assert((await el('Status').innerText()).includes('Choose both'))
  await el('Mode').selectOption('shared');await run();await state('error')
  assert((await el('Status').innerText()).includes('epoch'))
  await el('Mode').selectOption('inject');assert(await el('Amp').isVisible())
  await click('Reset');await state('done')
  await p.evaluate(()=>{document.querySelector('#joint39Run').click();document.querySelector('#j39Stop').click()})
  await state('error');assert((await el('Status').innerText()).includes('Stopped'))
  await click('Reset');await state('done')
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'joint39-'+engine+'.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report));await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
