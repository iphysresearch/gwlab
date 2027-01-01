'use strict'
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],layouts:[],tracks:[],workers:0}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=b.version()
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1370,height:960}})
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('worker',w=>{if(w.url().includes('flux48-worker'))report.workers++})
  const el=k=>p.locator('#w48'+k),legacy=k=>p.locator('#f47'+k)
  const ready=()=>p.waitForSelector('#wave48[data-state=ready]')
  const shot=async name=>{
   if(!out)return
   await p.locator('#wave48').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}))
   await p.waitForTimeout(150)
   await p.locator('#wave48').screenshot({path:out+'/'+name+'.png'})
  }
  const save=async name=>{
   await ready()
   const [d]=await Promise.all([p.waitForEvent('download'),el('Save').click()])
   const raw=fs.readFileSync(await d.path(),'utf8'),data=JSON.parse(raw)
   assert.equal(data.schema,'gwlab.flux48.v1')
   assert.equal(data.samples.length,129);assert(data.samples.every(r=>r.length===9&&r.every(Number.isFinite)))
   assert.equal(data.samples[data.at][0],0)
   if(out&&name)fs.writeFileSync(out+'/GWLab-wave48-'+name+'.json',raw)
   return data
  }
  const url=new URL('network/flux47.html?track=inner&day=1461#wave48',base)
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  await ready();await shot('wave')
  const initial=await save('inner')
  assert.equal(initial.groups,1190)
  assert(Math.abs(initial.amplitudeDifference-.0014985671577130886)<1e-12)
  assert.equal(initial.at,128)
  const first=await el('Source').innerText()
  await el('Cursor').press('ArrowLeft')
  assert.notEqual(first,await el('Source').innerText())
  await el('Now').click();assert.equal(first,await el('Source').innerText())
  await el('Control').uncheck()
  assert.equal(await el('Source').locator('span').count(),1)
  await el('Control').check()
  await el('Distance').selectOption('1600')
  const far=await save()
  far.samples.forEach((row,i)=>row.slice(1).forEach((value,j)=>assert.equal(value*2,initial.samples[i][j+1])))
  await el('Epoch').press('ArrowLeft')
  assert.equal(await legacy('Day').inputValue(),'1460.9')
  await legacy('Track').selectOption('outer')
  await el('Theta').selectOption('30')
  await el('Detector').selectOption('lisa')
  await el('Pol').selectOption('2');await el('Channel').selectOption('4')
  const outer=await save('outer')
  assert.deepEqual([outer.track,outer.day,outer.groups,outer.theta,outer.detector],['outer',1460.9,558,30,'lisa'])
  await legacy('Track').selectOption('retro')
  await legacy('Mass').selectOption('2')
  await el('Theta').selectOption('105')
  await el('Detector').selectOption('tianqin')
  await legacy('Day').evaluate(day=>{
   for(const value of [123,321,365.2]){
    day.value=String(value);day.dispatchEvent(new Event('input'))
   }
   day.dispatchEvent(new Event('change'))
  })
  const retro=await save('retro')
  assert.deepEqual([retro.track,retro.day,retro.groups,retro.theta,retro.detector,retro.scale,retro.ratio],['retro',365.2,907,105,'tianqin',1.5,.8])
  for(const r of [initial,outer,retro])report.tracks.push([r.track,r.groups,r.amplitudeDifference])
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#w48Title').innerText.includes('radiation'))
  await ready()
  assert.deepEqual(await save(),retro)
  await p.reload({waitUntil:'domcontentloaded'})
  await ready()
  assert.deepEqual(await save(),retro)
  assert.equal(await el('Channel').inputValue(),'4')
  assert((await el('Response').getAttribute('aria-label')).includes('TianQin'))
  for(const width of [1430,921,780,390,320]){
   await p.setViewportSize({width,height:width===390?1450:900})
   await p.waitForTimeout(140)
   const r=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,
    han:/[\u3400-\u9fff]/.test(document.querySelector('#flux47').innerText),
    ink:[...document.querySelectorAll('#wave48 canvas')].map(c=>{
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      let n=0;for(let i=3;i<rgba.length;i+=4)n+=rgba[i]>20
      return n
    })}))
   assert(!r.han&&r.overflow<=1&&r.ink.every(n=>n>350))
   report.layouts.push({width,...r})
   if(width===390)await shot('mobile-en')
  }
  if(engine==='chromium'){
   assert(report.workers>0)
   await p.addInitScript(()=>{Object.defineProperty(window,'Worker',{value:undefined,configurable:true})})
   await p.reload({waitUntil:'domcontentloaded'})
   await ready()
   assert.deepEqual(await save(),retro)
   report.fallback=true
  }
  await legacy('Reset').click();assert.deepEqual(await save(),initial)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await b.close()}
})().catch(e=>{report.errors.push(e.stack.slice(0,500));process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
