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
  const shot=async name=>{
   if(!out)return
   await p.evaluate(()=>window.scrollTo(0,0))
   await p.waitForTimeout(100)
   await p.screenshot({path:out+'/'+name+'.png',fullPage:true})
  }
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
  const trial=await text('coords')
  await el('rank').selectOption('2')
  assert.equal(await text('coords'),trial)
  assert.equal(new URL(p.url()).searchParams.get('rank'),'2')
  await p.reload();await ready()
  assert.equal(await text('coords'),trial)
  assert.equal(await el('rank').inputValue(),'2')
  assert.match(await text('rankNote'),/零流/)
  assert(await el('eps').isDisabled()&&await el('psi').isDisabled())
  await el('best').click()
  assert.notEqual(await text('coords'),trial)
  assert.equal(new URL(p.url()).searchParams.has('lon'),false)
  assert.equal(await text('power'),'1.955')
  assert.equal(await text('residual'),'0.730')
  assert.equal(await el('bands').locator('tr').count(),4)
  await el('bands').locator('button').first().click()
  assert.match(await text('line'),/零流/)
  assert.match(await text('tile'),/^-31\.25 ms · 128 Hz/)
  await shot('tensor-zh')
  await el('reset').click()
  assert.equal(await el('rank').inputValue(),'1')
  assert.equal(new URL(p.url()).search,'?event=GW170814')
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
  const score=await text('power')
  await p.reload();await ready()
  assert.equal(await text('power'),score)
  assert.equal(await el('window').inputValue(),'256')
  assert.equal(await el('psi').inputValue(),'30')
  assert.equal(await el('eps').inputValue(),'+0.5')
  assert.equal(await el('center').inputValue(),'32')
  r.shared=true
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
  await el('rank').selectOption('2')
  await el('best').click()
  assert.equal(await text('resLabel'),'Null power')
  assert.match(await text('rankNote'),/null stream/)
  assert(!/[一-龥]/.test(await text('coherent41')))
  const free=await download('save')
  const freeTiles=await download('tilesCSV')
  const bands=await download('bandsCSV')
  assert.equal(free.length,1024)
  assert.equal(freeTiles.length,1152)
  assert(free.every(r=>r.length===27&&r[6]===''&&r[26]==='2'&&Math.abs(+r[11]-r[12]-r[13])<1e-9))
  assert(freeTiles.every(r=>r.length===13&&r[9]===''&&r[12]==='2'&&Math.abs(+r[3]*3-2*r[4]-r[5])<1e-9))
  assert(bands.length===4&&bands.every(r=>r.length===24&&r[7]==='2'&&r[8]==='1'&&Math.abs(+r[20]-2*r[18]/(+r[17]+ +r[19]))<1e-9))
  for(const i of [1,2,3]){
   await el('bands').locator('button').nth(i).click()
   assert((await text('tile')).startsWith(Number(bands[i][21]).toFixed(2)+' ms · '+bands[i][22]+' Hz'))
  }
  r.tensorCsv=[free.length,freeTiles.length,bands.length]
  await shot('tensor-en')
  await p.setViewportSize({width:320,height:900})
  await shot('tensor-mobile')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.setViewportSize({width:1440,height:955})
  async function change(name){
   await el('event').selectOption(name)
   await p.waitForSelector('#coherent41[data-ready=true][data-event="'+name+'"]')
  }
  await change('GW190630_185205')
  assert.match(await text('reference'),/L1/)
  assert(await el('rank').isDisabled())
  assert.equal(await el('rank').inputValue(),'1')
  assert.match(await text('rankNote'),/no null stream/)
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
  assert(await el('save').isDisabled()&&await el('bandsCSV').isDisabled())
  await el('retry').click();await ready()
  r.recovery=true
  await p.goto(base+'events/coherent41.html?event=GW150914&rank=2&window=-1&center=500&epsilon=99&psi=66&lat=150&lon=-12')
  await ready()
  assert(await el('rank').isDisabled())
  assert.equal(new URL(p.url()).search,'?event=GW150914')
  r.rankGuard=true
  await el('catalog').click()
  await p.waitForSelector('#gwtc3[data-event=GW150914][data-ready=true]')
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
