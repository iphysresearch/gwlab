'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium,firefox}=require('playwright')
const ff=process.env.BROWSER==='firefox',out=process.argv[3]
const report={passed:false,errors:[],widths:[]}
;(async()=>{
 const b=await(ff?firefox:chromium).launch(ff?{}:{channel:process.env.CHROME_CHANNEL})
 try{
  const p=await b.newPage({locale:'en-GB',viewport:{width:1440,height:950}})
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
  const $=s=>p.locator(s),shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')})}
  const ready=async()=>{await $('#events[aria-busy=false] .plot').first().waitFor()}
  const layout=async w=>{
   await p.setViewportSize({width:w,height:900})
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   const diff=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert(diff<=1,'Overflow at '+w+' px')
   report.widths.push(w)
  }
  report.browser=b.version()
  await p.goto(new URL('events/',process.argv[2]).href,{waitUntil:'domcontentloaded'})
  await ready()
  assert(!/[一-龥]/.test(await $('#events').innerText()))
  assert.equal(await $('.value').first().innerText(),'+0.987 σ')
  assert.equal(await $('#ratio').innerText(),'A / B +3.1 dB')
  await shot('events-en')
  const plot=$('.plot').first(),last=$('.plot').last()
  await plot.press('ArrowRight');await plot.press('Shift+ArrowRight')
  assert.equal(await $('#epoch').inputValue(),'11')
  assert.equal(await last.getAttribute('aria-valuenow'),'11')
  await $('#gw-language').click()
  assert.equal(await $('#epoch').inputValue(),'11')
  assert.match(await $('h1').innerText(),/事件对比/)
  await $('#dual').click();await ready()
  assert.equal(await $('.slice').last().getAttribute('data-event'),'GW150914')
  assert.equal(await $('.delta').first().innerText(),await $('.delta').last().innerText())
  await last.click({position:{x:128,y:150}})
  assert(Number(await $('#epoch').inputValue())<0)
  await $('#zero').click()
  await $('#strain').click()
  await $('#window').selectOption('1')
  await plot.press('End')
  assert.equal(await last.getAttribute('aria-valuenow'),'307')
  for(const name of ['GW170104','GW170809','GW170818']){
   await $('.pick').last().selectOption(name);await ready()
   assert.equal(await $('.slice').last().getAttribute('data-event'),name)
  }
  await $('.sites button[data-site=V1]').click();await ready()
  assert.equal(await $('.slice').last().getAttribute('data-site'),'V1')
  await $('#noise').press('End')
  assert.equal(await $('#hz').innerText(),'350.0 Hz')
  await $('#noise').press('Home')
  assert.equal(await $('#hz').innerText(),'35.0 Hz')
  await shot('events-zh')
  for(const id of ['save','saveNoise']){
    const dl=p.waitForEvent('download')
    await $('#'+id).click()
    const file=await dl
    const text=fs.readFileSync(await file.path(),'utf8')
    assert(text.split('\n')[0].includes('GW170818_V1'))
    assert.equal(text.trim().split('\n').length,id==='save'?821:632)
  }
  const url=p.url()
  await p.reload({waitUntil:'domcontentloaded'});await ready()
  assert.equal(await $('.slice').last().getAttribute('data-site'),'V1')
  assert.equal(await $('#epoch').inputValue(),'307')
  assert.equal(p.url(),url)
  await $('#reset').click();await ready()
  await $('#gw-language').click()
  for(const w of [320,375,680,781,1031,1440]){
    await layout(w)
    if(w===375)await shot('events-mobile')
  }
  assert(!/[一-龥]/.test(await $('#events').innerText()))
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'events3.json'),JSON.stringify(report,null,2))}
  console.log(JSON.stringify(report));await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
