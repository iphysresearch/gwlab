const assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 const report={passed:false,version:b.version(),engine,errors:[],widths:[]}
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({viewport:{width:1420,height:940},locale:'zh-CN'})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.setDefaultTimeout(110000)
  const id=n=>p.locator('#'+n)
  await p.goto(base+'network/inference.html?case=close&starts=4#calibration38')
  await p.waitForSelector('#mixture[data-ready=true]')
  await p.waitForSelector('#calibration38[data-ready=true]')
  const d=await p.evaluate(async()=>await (await fetch('calibration38.json')).json())
  for(const level of d.check){
   await id('level38').selectOption(String(level.p).slice(1))
   const text=await id('score38').innerText()
   assert(text.startsWith(level.hits+' / 256'),text)
  }
  await id('level38').selectOption('.9')
  assert.match(await id('current38').innerText(),/K ∈/)
  for(const lang of ['zh','en']){
   if(lang==='en')await id('gw-language').click()
   for(const width of [320,390,760,930,1320]){
    await p.setViewportSize({width,height:900})
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    assert(overflow<=1)
    report.widths.push([width,lang,overflow])
   }
   if(out)await id('calibration38').screenshot({path:out+'/'+lang+'.png'})
  }
  assert(!/[一-龥]/.test(await id('calibration38').innerText()))
  report.note=await id('score38').innerText()
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{await b.close();console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1})
