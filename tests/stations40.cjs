const engines=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2)
const engine=process.env.BROWSER||'chromium'
;(async()=>{
 const browser=await engines[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 const r={engine,version:browser.version(),passed:false,errors:[],layouts:[]}
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:960},acceptDownloads:true})
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>r.errors.push(e.message))
  p.on('response',e=>{if(e.status()>=400)r.errors.push([e.status(),e.url()])})
  const el=id=>p.locator('#'+id)
  const text=id=>el(id).innerText()
  const ready=()=>p.waitForSelector('#stations40[data-ready=true]')
  const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  const check=async en=>{
   for(const w of [320,390,520,740,911,1024,1150,1440]){
    await p.setViewportSize({width:w,height:955})
    await p.waitForTimeout(80)
    const view=await p.evaluate(()=>({
     overflow:document.documentElement.scrollWidth-innerWidth,
     clipped:[...document.querySelectorAll('#stations40 section,#stations40 button,#stations40 label,#stations40 nav,#stations40 table')]
      .filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.innerText),
     drawn:[...document.querySelectorAll('#stations40 canvas')].filter(x=>{
      const rgba=x.getContext('2d').getImageData(0,0,x.width,x.height).data
      for(let i=3;i<rgba.length;i+=4)if(rgba[i])return true
      return false
     }).length
    }))
    assert(!view.clipped.length&&view.overflow<=1&&view.drawn===3,JSON.stringify([en,w,view]))
    const copy=await text('stations40')
    assert(!/NaN|undefined|Infinity/.test(copy))
    if(en)assert(!/[一-龥]/.test(copy),copy)
    else assert(/多站联合观测/.test(copy))
    r.layouts.push([en,w])
    if(w===390&&en)await shot('mobile-en')
   }
  }
  await p.goto(base+'events/stations40.html?event=GW170814')
  await ready()
  r.events=await el('event').locator('option').count()
  assert.equal(r.events,25)
  r.score=await text('score')
  assert.equal(r.score,'0.334')
  assert.equal(await text('closure'),'-0.732 ms')
  assert.equal(await text('power'),'44.4%')
  assert.equal(await el('lag').inputValue(),'-33')
  assert.equal(await el('rows').locator('tr').count(),3)
  await check(false);await shot('zh')
  const start=await text('clock')
  await el('trace').press('ArrowRight');assert.notEqual(await text('clock'),start)
  await el('trace').press('Home');assert.equal(await text('clock'),start)
  await el('zero').click();assert.equal(await el('lag').inputValue(),'0')
  await el('corr').press('ArrowLeft');assert.equal(await el('lag').inputValue(),'-1')
  await el('peak').click();assert.equal(await el('lag').inputValue(),'-33')
  await el('best').click()
  const solutions=await text('solutions')
  await el('sky').click({position:{x:208,y:110}})
  assert.notEqual(await text('solutions'),solutions)
  await el('best').click()
  assert.equal(await text('solutions'),solutions)
  await el('pair').selectOption('2')
  assert.equal(await el('lag').inputValue(),'58')
  await el('peak').click()
  assert.equal(await el('lag').inputValue(),'56')
  await el('lag').press('ArrowLeft');assert.equal(await el('lag').inputValue(),'55')
  for(const mode of ['aligned','strain','residual']){
   const btn=p.locator('#modes [data-mode="'+mode+'"]')
   await btn.click();assert.equal(await btn.getAttribute('aria-pressed'),'true')
  }
  await el('window').selectOption('410');await el('center').press('ArrowRight')
  assert.equal(await el('center').inputValue(),'1')
  await p.reload();await ready()
  assert.equal(await el('center').inputValue(),'1')
  assert.equal(await el('window').inputValue(),'410')
  assert.equal(await el('pair').inputValue(),'2')
  assert.equal(await p.locator('#modes [data-mode=residual]').getAttribute('aria-pressed'),'true')
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#reference').innerText.includes('Reference'))
  await check(true);await shot('en')
  await el('reset').click()
  const download=async id=>{
   const [file]=await Promise.all([p.waitForEvent('download'),el(id).click()])
   const body=fs.readFileSync(await file.path(),'utf8')
   assert(!/NaN|undefined|Infinity/.test(body))
   return body.trim().split('\n').slice(1).map(x=>x.split(','))
  }
  const rows=await download('save')
  assert.equal(rows.length,820)
  assert(rows.every(row=>row.length===27&&row[0]==='GW170814-v3'&&row[13]==='-33'&&row[20]==='25'))
  const lagRows=await download('lagsCSV')
  assert.equal(lagRows.length,523)
  assert.equal(lagRows.filter(x=>x[9]==='1').length,3)
  r.csv=[rows.length,lagRows.length]
  async function change(name){
   await el('event').selectOption(name)
   await p.waitForSelector('#stations40[data-ready=true][data-event="'+name+'"]')
  }
  await change('GW190630_185205')
  assert.match(await text('reference'),/L1/)
  assert.match(await text('solutions'),/ring/)
  assert.equal(await text('closure'),'—')
  await change('GW191109_010717')
  assert.match(await text('originNote'),/BayesWave/)
  await change('GW200129_065458')
  assert.match(await text('originNote'),/quality/)
  await change('GW150914')
  assert.equal(await el('rows').locator('tr').count(),1)
  await p.route('**/events/GW150914.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await p.waitForSelector('#stations40 #issue:not([hidden])')
  assert(await el('save').isDisabled())
  await el('retry').click();await ready()
  r.recovery=true
  await el('catalog').click()
  await p.waitForSelector('#gwtc3[data-event=GW150914][data-ready=true]')
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
