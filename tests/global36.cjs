'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const pw=require('playwright')
const engine=process.env.BROWSER||'chromium'
const base=(process.argv[2]||'http://127.0.0.1:8080/gwlab/').replace(/\/*$/,'/')
const folder=process.argv[3],result={engine,passed:false,widths:[],errors:[]}
;(async()=>{
 const browser=await pw[engine].launch({headless:process.env.HEADED!=='1',
  ...(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})})
 try{
  result.version=browser.version()
  if(folder)fs.mkdirSync(folder,{recursive:true})
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:1060},acceptDownloads:true})
  const el=id=>page.locator('#'+id)
  const state=()=>el('global').evaluate(e=>({...e.dataset}))
  const ready=(condition='')=>page.waitForSelector('#global[data-ready=true]'+condition,{timeout:90000})
  const snap=async(name,id)=>{
   if(!folder)return
   const size=page.viewportSize()
   if(!id)await page.setViewportSize({width:size.width,height:await page.evaluate(()=>document.documentElement.scrollHeight)})
   await page.evaluate(async()=>{
    await document.fonts.ready
    window.scrollTo(0,0)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
   })
   await (id?el(id):page).screenshot({path:path.join(folder,name+'.png')})
   if(!id)await page.setViewportSize(size)
  }
  const download=async id=>{
   const [d]=await Promise.all([page.waitForEvent('download'),el(id).click()])
   const text=fs.readFileSync(await d.path(),'utf8')
   if(folder)fs.writeFileSync(path.join(folder,path.basename(d.suggestedFilename())),text)
   return id==='csv'?text:JSON.parse(text)
  }
  const layout=async lang=>{
   for(const width of [320,390,600,890,920,1150,1440]){
    await page.setViewportSize({width,height:width<500?880:1060})
    const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    assert(extra<=1,lang+' '+width+' overflow '+extra)
    result.widths.push([lang,width,extra])
    if(width===390)await snap(lang+'-mobile')
   }
  }
  const upload=x=>el('file').setInputFiles({name:'AE.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))})
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.status()+' '+new URL(r.url()).pathname)})
  await page.goto(base+'network/global.html')
  await ready()
  result.initial=await state()
  assert.equal(result.initial.backend,'worker')
  assert.equal(result.initial.count,'8')
  assert.equal(result.initial.round,'2')
  assert.equal(result.initial.matches,'')
  assert((await el('global').innerText()).includes('双白矮星全局拟合'))
  assert((await el('progress').innerText()).includes('2 / 4'))
  await snap('zh');await snap('spectra','spectrumView');await layout('zh')
  const text=await el('probe').textContent()
  await el('spectra').press('ArrowUp')
  assert.notEqual(text,await el('probe').textContent())
  await el('previous').click();assert.equal((await state()).round,'1')
  await el('next').click();assert.equal((await state()).round,'2')
  await el('step').press('Home');assert.equal((await state()).round,'0')
  await el('last').click()
  const data=await download('save'),center=await download('saveCenter'),report=await download('audit')
  assert.equal(report.frames.length,5)
  assert(!('truth' in report)&&!('matches' in report.frames.at(-1).bands[0]))
  assert.equal(data.schema,'gwlab.dwd-multiband/v1')
  assert.deepEqual(Object.keys(data).sort(),['N','bands','days','schema'])
  for(const band of data.bands){
   assert.deepEqual(Object.keys(band).sort(),['carrier_Hz','data'])
   assert.equal(band.data.length,6144)
  }
  assert.equal(center.schema,'gwlab.dwd-ae/v1')
  assert.deepEqual(center.data,data.bands[2].data)
  await el('reveal').check()
  const final=result.final=await state()
  assert.equal(final.count,'11');assert.equal(final.matches,'11')
  assert(Math.abs(+final.scale-1.056931)<1e-4)
  const csv=(await download('csv')).trim().split('\n').map(x=>x.split(','))
  assert.equal(csv.length,12)
  assert(csv.every(x=>x.length===13))
  await el('gw-language').click()
  await page.waitForFunction(()=>document.querySelector('#global').innerText.includes('Recovered binaries'))
  assert(!/[\u4e00-\u9fff]/.test(await el('global').innerText()))
  await layout('en');await snap('en')
  await el('scene').selectOption('crowded')
  await el('cancel').click();await ready()
  assert.equal((await state()).matches,'11')
  assert.equal(await el('scene').inputValue(),'field')
  await upload({...data,seed:35})
  await page.waitForSelector('#notice:visible')
  assert.equal((await state()).source,'simulation')
  await upload(data);await ready('[data-source=file]')
  assert(!await el('reveal').isVisible())
  assert(await el('copy').isDisabled())
  assert(await el('days').isDisabled())
  await el('last').click()
  result.imported=await state()
  assert.equal(result.imported.matches,'')
  assert.equal(result.imported.loss,final.loss)
  await el('mode').selectOption('free')
  await ready('[data-mode=free]')
  assert.equal(await el('slope').innerText(),'Separate')
  // A disabled session store should leave this page and its download intact.
  await page.evaluate(()=>{
   window.savedStore=Object.getOwnPropertyDescriptor(window,'sessionStorage')
   Object.defineProperty(window,'sessionStorage',{configurable:true,get(){throw Error('blocked')}})
  })
  await el('infer').click()
  assert((await el('notice').textContent()).includes('Storage unavailable'))
  assert(await el('saveCenter').isEnabled())
  await page.evaluate(()=>{
   if(window.savedStore)Object.defineProperty(window,'sessionStorage',window.savedStore)
   else delete window.sessionStorage
   delete window.savedStore
  })
  await el('infer').click()
  await page.waitForSelector('#mixture[data-origin="global"][data-sha256]:not([data-sha256=""])',{timeout:40000})
  result.handoff=await el('mixture').getAttribute('data-sha256')
  assert.equal(result.handoff,createHash('sha256').update(JSON.stringify(center)).digest('hex'))
  await page.addInitScript(()=>Object.defineProperty(window,'Worker',{value:undefined}))
  await page.goto(base+'network/global.html?scene=empty&seed=71')
  await ready()
  result.fallback=await state()
  assert.equal(result.fallback.backend,'main')
  assert.equal(result.fallback.count,'0')
  assert.deepEqual(result.errors,[])
  result.passed=true
 }finally{await browser.close()}
})().catch(e=>{console.error(e);result.errors.push(e.message);process.exitCode=1})
.finally(()=>console.log(JSON.stringify(result)))
