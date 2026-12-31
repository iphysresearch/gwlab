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
  const ready=()=>p.waitForSelector('#coherent41[data-ready=true]')
  const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  const check=async en=>{
   for(const w of [320,390,520,740,911,1024,1150,1440]){
    await p.setViewportSize({width:w,height:955})
    await p.waitForTimeout(80)
    const view=await p.evaluate(()=>({
     overflow:document.documentElement.scrollWidth-innerWidth,
     clipped:[...document.querySelectorAll('#coherent41 section,#coherent41 button,#coherent41 label,#coherent41 nav,#coherent41 table')]
      .filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.innerText),
     drawn:[...document.querySelectorAll('#coherent41 canvas')].filter(x=>{
      const rgba=x.getContext('2d').getImageData(0,0,x.width,x.height).data
      for(let i=3;i<rgba.length;i+=4)if(rgba[i])return true
      return false
     }).length
    }))
    assert(!view.clipped.length&&view.overflow<=1&&view.drawn===3,JSON.stringify([en,w,view]))
    const copy=await text('coherent41')
    assert(!/NaN|undefined|Infinity/.test(copy))
    if(en)assert(!/[一-龥]/.test(copy),copy)
    else assert(/多台站相干重建/.test(copy))
    r.layouts.push([en,w])
    if(w===390&&en)await shot('mobile-en')
   }
  }
  await p.goto(base+'events/coherent41.html?event=GW170814')
  await ready()
  r.events=await el('event').locator('option').count()
  assert.equal(r.events,25)
  assert.equal(await text('power'),'2.816')
  assert.equal(await text('ratio'),'1.13 ×')
  assert.equal(await el('rows').locator('tr').count(),3)
  await check(false);await shot('zh')
  const start=await text('sample')
  await el('trace').press('ArrowRight');assert.notEqual(await text('sample'),start)
  await el('trace').press('Home');assert.equal(await text('sample'),start)
  const coords=await text('coords')
  await el('sky').click({position:{x:120,y:84}})
  assert.notEqual(await text('coords'),coords)
  await el('best').click();assert.equal(await text('coords'),coords)
  await p.locator('[data-trace=residual]').click()
  await p.locator('[data-mode=residual]').click()
  const tile=await text('tile')
  await el('tiles').press('ArrowRight');assert.notEqual(await text('tile'),tile)
  await el('peak').click();assert.equal(await text('tile'),tile)
  await el('eps').selectOption('+0.5');await el('psi').selectOption('30')
  await el('window').selectOption('256');await el('center').press('ArrowRight')
  assert.notEqual(await text('power'),'2.816')
  assert.match(await text('bins'),/16 Hz/)
  assert.match(await text('offset'),/7.81/)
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
  assert.equal(rows.length,1024)
  assert(rows.every(r=>r.length===26&&r[0]==='GW170814-v3'&&Math.abs(+r[11]-r[12]-r[13])<1e-9))
  const tiles=await download('tilesCSV')
  assert.equal(tiles.length,32*36)
  assert(tiles.every(r=>r.length===12&&Math.abs(+r[3]*3-r[4]-r[5]*2)<1e-9))
  r.csv=[rows.length,tiles.length]
  async function change(name){
   await el('event').selectOption(name)
   await p.waitForSelector('#coherent41[data-ready=true][data-event="'+name+'"]')
  }
  await change('GW190630_185205')
  assert.match(await text('reference'),/L1/)
  assert.match(await text('interpret'),/dimension of 1/)

  await change('GW191109_010717')
  assert.match(await text('originNote'),/BayesWave/)
  await change('GW200129_065458')
  assert.match(await text('originNote'),/quality/)
  await change('GW150914')
  assert.equal(await el('rows').locator('tr').count(),2)
  await p.route('**/events/GW150914.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await p.waitForSelector('#coherent41 #issue:not([hidden])')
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
