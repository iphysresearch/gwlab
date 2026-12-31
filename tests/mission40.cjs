'use strict'
// Only synthetic simulated sources are needed for the public browser matrix.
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
  const el=id=>p.locator('#m40'+id),click=id=>el(id).click()
  const ready=()=>p.waitForSelector('#mission40[data-state=ready]')
  async function save(){
   const [d]=await Promise.all([p.waitForEvent('download'),click('Save')])
   const r=JSON.parse(fs.readFileSync(await d.path(),'utf8'));await d.delete()
   assert.equal(r.schema,'gwlab.mission/v1')
   assert(Math.abs(Math.hypot(...['taiji','lisa','tianqin'].map(k=>r.now.rows[k].snr))-r.now.rows.network.snr)<1e-8)
   return r
  }
  async function layout(w,lang){
   await p.setViewportSize({width:w,height:960});await p.waitForTimeout(100)
   const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([w,lang,over]);assert(over<=1)
   assert.equal(/[\u3400-\u9fff]/.test(await p.locator('#mission40').innerText()),lang==='zh')
   if(out&&[1440,375].includes(w))await p.locator('#mission40').screenshot({path:path.join(out,'mission40-'+engine+'-'+lang+'-'+w+'.png')})
  }
  const day=async d=>{await el('Day').fill(String(d));await el('Day').press('Enter')}
  const camera=async id=>{await p.locator('[data-camera='+id+']:is(button)').click();assert.equal(await el('Orbit').getAttribute('data-camera'),id)}
  await p.goto(base+'network/mission40.html');await ready()
  await layout(1440,'zh')
  const r=await save();report.default=r.now.rows.network
  assert.equal(r.now.day,775.25);assert.equal(r.wave.id,'taiji');assert.equal(r.wave.A.length,97)
  assert(Math.abs(r.now.rows.network.snr-234.2101008)<1e-5)
  assert(Math.abs(r.now.rows.network.area-.04697604)<1e-6)
  for(const key of ['Growth','Sky','Wave']){
   const colors=await el(key).evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((x,i)=>i%4===3&&x).length)
   assert(colors>200)
  }
  await camera('tianqin');await day(120)
  const gap=await save()
  assert.equal(gap.wave,null);assert.equal(gap.now.rows.tianqin.live,91.3125)
  await click('Next');assert.equal(+await el('Day').inputValue(),182.625)
  await click('Forward');assert.equal(+await el('Day').inputValue(),182.875)
  await click('Prev');await el('Taiji').uncheck();await el('Lisa').uncheck()
  await el('DutyTianqin').press('ArrowLeft')
  const one=await save();assert.equal(one.wave.id,'tianqin')
  assert.equal(one.now.rows.tianqin.snr,one.now.rows.network.snr)
  assert.equal(one.plan.duty.tianqin,.99)
  await el('Tianqin').uncheck();assert.equal(await el('SNR').innerText(),'0')
  await click('All');await day(120);await el('Seasonal').uncheck();await ready()
  assert.equal((await save()).now.rows.tianqin.live,120*.99)
  await el('Curve').selectOption('area');await el('Zoom').uncheck()
  await el('Growth').click();assert(+await el('Day').inputValue()>600)
  await click('Play');await p.waitForTimeout(550);await click('Play')
  assert.equal(await el('Play').getAttribute('aria-pressed'),'false')
  const after=await save();assert(after.now.day>600)
  await camera('sky')
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.getElementById('m40Note').innerText.includes('detector-days'))
  for(const width of [320,375,768,1440])await layout(width,'en')
  await el('Years').selectOption('1');await ready();assert(+await el('Day').inputValue()<=365.25)
  await el('Preset').selectOption('fast');await ready()
  await el('Foreground').selectOption('1');await ready()
  await click('Edit');await el('Frequency').fill('2.7');assert(await el('Save').isDisabled())
  await el('Source').locator('button').click();await ready()
  const custom=await save();report.changed=custom.now.rows.network
  assert.equal(custom.source.frequency,.0027);assert.equal(custom.foregroundYears,1)
  assert.equal(custom.years,1);assert(!custom.seasonal)
  await click('Reset');await ready()
  assert.equal(await el('Time').inputValue(),'775.25')
  assert.deepEqual((await save()).now,r.now)
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{await browser.close()}
})().catch(e=>{report.errors.push(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
