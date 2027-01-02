const assert=require('node:assert/strict'),fs=require('node:fs'),pw=require('playwright')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const rec={engine,passed:false,errors:[],layouts:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}:engine==='firefox'?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{})
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1410,height:960}})
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>rec.errors.push(e.message))
  const at=s=>p.locator(s),asd=async()=>Number(await at('#mosa49').getAttribute('data-asd'))
  await p.goto(new URL('instruments/?lab=link#detail49',base).href,{waitUntil:'domcontentloaded'})
  await at('#mosa49[data-asd]').waitFor()
  rec.base=await asd()
  for(const i of [1,2,0]){
   const path=at('.paths49 button').nth(i)
   await path.click()
   assert.equal(await path.getAttribute('aria-pressed'),'true')
   assert.equal(await asd(),rec.base)
  }
  for(const lang of ['zh','en']){
   if(lang==='en')await at('#gw-language').click()
   await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang)
   for(const width of [1410,390,320]){
    await p.setViewportSize({width,height:920})
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    rec.layouts.push({lang,width,overflow})
    assert(overflow<=1)
    if(out&&width!==320)await at('#mosa49').screenshot({path:out+'/'+lang+width+'.png'})
   }
  }
  await p.setViewportSize({width:1410,height:960})
  await at('#op49-contrast').press('Home')
  rec.low=await asd()
  assert(rec.low>rec.base)
  await at('#op49-contrast').press('End')
  rec.high=await asd()
  assert(rec.high<rec.base)
  const snapshot=new URL(await at('#tour48').getAttribute('href')).searchParams.get('twin49')
  assert(snapshot&&snapshot.split('~')[4].startsWith('1,'))
  await at('#tour48').click()
  const t=p.frameLocator('#gw20-legacy').locator('#twin49[data-lab=link]')
  await t.waitFor()
  if(!await t.evaluate(n=>n.open))await t.locator('summary').click()
  rec.before=+await t.getAttribute('data-reading')
  await t.locator('input').press('End')
  rec.after=+await t.getAttribute('data-reading')
  assert(rec.before>rec.after&&rec.after>0)
  if(out)await p.screenshot({path:out+'/tour.png'})
  await t.locator('a').first().click()
  await at('#mosa49[data-asd]').waitFor()
  assert.equal(await at('#op49-contrast').inputValue(),'1')
  assert.equal(await at('#inputs48 input').first().inputValue(),'9')
  const trace=new URL(await at('#propagate49').getAttribute('href')).searchParams.get('twin49')
  assert.equal(trace,'9,'+snapshot.slice(snapshot.indexOf(',')+1))
  await at('#propagate49').click()
  await at('#lab[aria-busy=false] #export49:enabled').waitFor()
  assert.equal(new URL(p.url()).searchParams.get('twin49'),trace)
  rec.roundtrip=trace
  assert.deepEqual(rec.errors,[])
  rec.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(rec)))
