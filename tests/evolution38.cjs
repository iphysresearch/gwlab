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
  const pair=name=>p.locator('#pairs [data-pair="'+name+'"]')
  const ready=()=>p.waitForSelector('#evolution38[data-ready=true]')
  const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  const check=async en=>{
   for(const w of [320,390,520,740,911,1024,1150,1440]){
    await p.setViewportSize({width:w,height:955})
    await p.waitForTimeout(80)
    const view=await p.evaluate(()=>({
     overflow:document.documentElement.scrollWidth-innerWidth,
     clipped:[...document.querySelectorAll('#evolution38 section,#evolution38 button,#evolution38 label,#evolution38 nav,#evolution38 table')]
      .filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.innerText),
     drawn:[...document.querySelectorAll('#evolution38 canvas')].filter(x=>{
      const rgba=x.getContext('2d').getImageData(0,0,x.width,x.height).data
      for(let i=3;i<rgba.length;i+=4)if(rgba[i])return true
      return false
     }).length
    }))
    assert(!view.clipped.length&&view.overflow<=1&&view.drawn===5,JSON.stringify([en,w,view]))
    const copy=await text('evolution38')
    assert(!/NaN|undefined|Infinity/.test(copy))
    if(en)assert(!/[一-龥]/.test(copy),copy)
    else assert(/源系并合率演化/.test(copy))
    r.layouts.push([en,w])
    if(w===390&&en)await shot('mobile-en')
   }
  }
  await p.goto(base+'events/hierarchy.html')
  await p.waitForSelector('#hierarchy[data-ready=true]')
  await p.locator('#hierarchy nav a[href="./evolution38.html"]').click()
  await ready()
  r.count=Number(await el('evolution38').getAttribute('data-count'))
  assert.equal(r.count,68)
  assert.match(await text('sample'),/1,589,766.*35,676/)
  r.ci=await Promise.all([0,1,2].map(a=>text('stat'+a)))
  assert.deepEqual(r.ci,['3.22 [2.77, 3.69]','0.246 [0.187, 0.316]','3.01 [1.25, 4.69]'])
  assert.equal(await text('efficiency'),'0.0640%')
  assert.equal(await text('ess'),'4,848')
  assert.equal(await text('minimum'),'251')
  assert.match(await text('correlation'),/0\.612/)
  assert.match(await text('rateText'),/8\.08.*8\.00/)
  await check(false);await shot('zh')
  const initial=await text('cursor')
  await el('jointMap').press('ArrowRight')
  assert.match(await text('cursor'),/α = 3\.35/)
  await el('jointMap').press('ArrowUp')
  assert.match(await text('cursor'),/κ = 3\.375/)
  assert.notEqual(await text('efficiency'),'0.0640%')
  await el('jointMap').press('Home')
  assert.equal(await text('cursor'),initial)
  await el('wide').check()
  assert.match(await text('correlation'),/100%/)
  await el('jointMap').click({position:{x:59,y:53}})
  assert.notEqual(await text('cursor'),initial)
  await el('home').click();assert.equal(await text('cursor'),initial)
  await el('wide').uncheck()
  for(const [a,symbol] of [['am','κ'],['mk','α'],['ak','μ']]){
   await pair(a).click()
   assert.equal(await pair(a).getAttribute('aria-pressed'),'true')
   assert((await text('mapHelp')).includes(symbol))
   await el('jointMap').press('ArrowLeft')
   assert.notEqual(await text('cursor'),initial)
  }
  await el('z').press('Home')
  assert.match(await text('rateText'),/1\.00 \[1\.00, 1\.00\]/)
  await el('rateChart').click({position:{x:160,y:80}})
  assert(Number(await el('z').inputValue())>0)
  await el('z').press('End')
  assert.equal(await el('z').inputValue(),'1.5')
  await el('ratePrior').selectOption('normal')
  await el('spinPrior').selectOption('log')
  await pair('mk').click()
  assert.match(await text('stat2'),/^2\.36/)
  assert.match(await text('stat1'),/^0\.240/)
  await p.reload();await ready()
  assert.equal(await el('ratePrior').inputValue(),'normal')
  assert.equal(await el('spinPrior').inputValue(),'log')
  assert.equal(await el('z').inputValue(),'1.5')
  assert.equal(await pair('mk').getAttribute('aria-pressed'),'true')
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#sample').innerText.includes('PE draws'))
  await check(true);await shot('en')
  const [file]=await Promise.all([p.waitForEvent('download'),el('save').click()])
  const body=fs.readFileSync(await file.path(),'utf8')
  const rows=body.trim().split('\n').slice(1).map(line=>line.split(','))
  assert.equal(rows.length,44880)
  assert(!/NaN|undefined|Infinity/.test(body))
  assert(rows.every(row=>row.length===16&&row[14]==='normal'&&row[15]==='log'&&(+row[2]===0||+row[4]===0)))
  for(const i of [3,4,5,6])assert(Math.abs(rows.reduce((s,row)=>s+Number(row[i]),0)-1)<1e-10)
  r.csv=rows.length
  await el('reset').click()
  assert.equal(await text('cursor'),initial)
  assert.equal(await el('z').inputValue(),'1')
  await p.route('**/events/evolution38.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await p.waitForSelector('#evolution38 #issue:not([hidden])')
  assert(await el('save').isDisabled())
  await el('retry').click();await ready()
  assert.equal(await text('cursor'),initial)
  r.recovery=true
  await el('event').click()
  await p.waitForSelector('#gwtc3[data-event=GW190805_211137][data-ready=true]')
  await p.goBack();await ready()
  await p.locator('#evolution38 nav a[href="./hierarchy.html"]').click()
  await p.waitForSelector('#hierarchy[data-ready=true]')
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
