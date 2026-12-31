'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],widths:[]}
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  report.version=b.version()
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1420,height:1040}})
  p.setDefaultTimeout(75000)
  const id=s=>p.locator('#'+s)
  const ready=()=>p.waitForSelector('#mixture[data-ready=true]')
  const shot=async n=>{if(out)await p.screenshot({path:out+'/'+n+'.png',fullPage:true})}
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))report.errors.push([r.status(),r.url()])})
  await p.goto(base+'network/inference.html?case=close&starts=4#mixAudit')
  await ready()
  await p.waitForSelector('#coverage37[data-ready=true]')
  assert.equal(await p.locator('.chain37').count(),4)
  assert.equal(await p.locator('#rank37 tr').count(),4)
  assert.match(await id('levels37').innerText(),/114\/128/)
  await p.evaluate(()=>window.scrollTo(0,0))
  await shot('chains-zh')
  const sha=await id('mixture').getAttribute('data-sha256')
  await id('metric37').selectOption('0')
  assert.match(await id('levels37').innerText(),/108\/128/)
  await id('duration37').selectOption('90')
  assert.match(await id('levels37').innerText(),/\/64/)
  await id('gw-language').click()
  await p.waitForFunction(()=>document.documentElement.lang==='en')
  assert(!/[一-龥]/.test(await id('mixture').innerText()))
  assert.equal(sha,await id('mixture').getAttribute('data-sha256'))
  await shot('chains-en')
  for(const width of [1024,825,738,390,320]){
   await p.setViewportSize({width,height:870})
   const diff=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.widths.push([width,diff]);assert(diff<=1)
   if(width===390)await shot('mobile')
  }
  await id('ladders').selectOption('2')
  await id('steps').selectOption('160')
  await id('run').click()
  await ready()
  assert.equal(await p.locator('.chain37').count(),2)
  assert.equal(sha,await id('mixture').getAttribute('data-sha256'))
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  await b.close()
  console.log(JSON.stringify(report))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
