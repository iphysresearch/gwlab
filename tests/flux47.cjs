'use strict'
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],layouts:[],tracks:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=b.version()
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1450,height:960}})
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>report.errors.push(e.message))
  const el=k=>p.locator('#f47'+k)
  const ready=()=>p.waitForSelector('#flux47[data-state=ready]')
  const save=async()=>{
   const [d]=await Promise.all([p.waitForEvent('download'),el('Save').click()])
   const data=JSON.parse(fs.readFileSync(await d.path(),'utf8'))
   assert(data.rows.length===241&&data.schema==='gwlab.flux47.v1')
   return data
  }
  const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  await p.goto(new URL('network/flux47.html?track=inner&day=1461',base).href)
  await ready()
  await shot('inner')
  const original=await save()
  assert(Math.abs(original.current.delta+137.53937030391535)<1e-6)
  const box=await el('Graph').boundingBox()
  await p.mouse.click(box.x+box.width*.51,box.y+box.height/2)
  const clicked=+await el('Day').inputValue()
  assert(clicked>590&&clicked<795)
  await el('Day').press('ArrowLeft')
  assert(Math.abs(+await el('Day').inputValue()-clicked+.1)<1e-6)
  await el('End').click()
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#flux47 h1').textContent.includes('Spin'))
  assert.deepEqual(await save(),original)
  for(const t of ['inner','outer','retro']){
   await el('Track').selectOption(t)
   const now=(await save()).current
   assert(now.track===t&&now.day===1461)
   assert(el('Whole')&&Math.abs(now.delta)>1)
   assert.equal((await el('Control').getAttribute('href')).includes('orbit='+t),true)
   assert(Math.abs(now.delta-now.whole-now.remainder)<1e-9)
   report.tracks.push([t,now.self.cycles,now.delta,now.cutShift])
  }
  for(const i of ['1','2','3']){
   await el('Mass').selectOption(i)
   const row=(await save()).current
   assert(row.baseDay<1461)
  }
  for(const k of ['frequency','p','cut','cycles']){
   await el('Metric').selectOption(k)
   assert(!/NaN|Infinity/.test(await el('Delta').innerText()))
  }
  await p.reload();await ready()
  assert.equal(await el('Track').inputValue(),'retro')
  assert.equal(await el('Mass').inputValue(),'3')
  for(const width of [1430,921,780,390,320]){
   await p.setViewportSize({width,height:890})
   await p.waitForTimeout(150)
   const meta=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,
     left:document.getElementById('f47Wheel').getBoundingClientRect().left,
     han:/[\u3400-\u9fff]/.test(document.querySelector('#flux47').innerText),
     pixels:document.getElementById('f47Graph').width}))
   report.layouts.push({width,...meta})
   assert(!meta.han&&meta.overflow<1.1&&meta.left>=0&&meta.pixels>=225)
   if(width===390)await shot('retro-en')
  }
  await el('Reset').click();assert.deepEqual(await save(),original)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
