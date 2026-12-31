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
  const ready=()=>p.waitForSelector('#evolution39[data-ready=true]')
  const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
  const check=async en=>{
   for(const w of [320,390,520,740,911,1024,1150,1440]){
    await p.setViewportSize({width:w,height:955})
    await p.waitForTimeout(80)
    const view=await p.evaluate(()=>({
     overflow:document.documentElement.scrollWidth-innerWidth,
     clipped:[...document.querySelectorAll('#evolution39 section,#evolution39 button,#evolution39 label,#evolution39 nav,#evolution39 table')]
      .filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.innerText),
     drawn:[...document.querySelectorAll('#evolution39 canvas')].filter(x=>{
      const rgba=x.getContext('2d').getImageData(0,0,x.width,x.height).data
      for(let i=3;i<rgba.length;i+=4)if(rgba[i])return true
      return false
     }).length
    }))
    assert(!view.clipped.length&&view.overflow<=1&&view.drawn===4,JSON.stringify([en,w,view]))
    const copy=await text('evolution39')
    assert(!/NaN|undefined|Infinity/.test(copy))
    if(en)assert(!/[一-龥]/.test(copy),copy)
    else assert(/联合演化/.test(copy))
    r.layouts.push([en,w])
    if(w===390&&en)await shot('mobile-en')
   }
  }
  await p.goto(base+'events/evolution38.html')
  await p.waitForSelector('#evolution38[data-ready=true]')
  await p.locator('#evolution38 nav a[href="./evolution39.html"]').click()
  await ready()
  r.count=Number(await el('evolution39').getAttribute('data-count'))
  assert.equal(r.count,68)
  assert.match(await text('sample'),/35,676.*128/)
  r.ci=await Promise.all([0,1,2].map(a=>text('stat'+a)))
  assert.deepEqual(r.ci,['14.4% [4.1%, 30.4%]','0.279 [0.178, 0.340]','3.81 [1.06, 15.39]'])
  assert.equal(await text('positive2'),'72.4%')
  await check(false)
  await shot('zh')
  const initial=await text('trajectory')
  await el('jointMap').press('ArrowRight')
  assert.notEqual(await text('trajectory'),initial)
  await el('jointMap').press('Home')
  assert.equal(await text('trajectory'),initial)
  await el('jointMap').click({position:{x:54,y:250}})
  assert.notEqual(await text('trajectory'),initial)
  await el('home').click()
  assert.equal(await text('trajectory'),initial)
  for(const a of ['mass','spin','growth','epoch']){
   await pair(a).click()
   assert.equal(await pair(a).getAttribute('aria-pressed'),'true')
  }
  const here=await text('selected')
  await el('z').press('Home')
  assert.equal(await text('stat2'),'1.00 [1.00, 1.00]')
  assert.notEqual(await text('selected'),here)
  await el('curve0').click({position:{x:158,y:44}})
  assert(Number(await el('z').inputValue())>0)
  await el('z').press('End')
  assert.equal(await text('zValue'),'1.50')
  await el('method').selectOption('plug')
  assert.match(await text('variance'),/未传播/)
  await p.reload();await ready()
  assert.equal(await el('method').inputValue(),'plug')
  assert.equal(await text('zValue'),'1.50')
  assert.equal(await pair('epoch').getAttribute('aria-pressed'),'true')
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#sample').innerText.includes('fixed selection'))
  await check(true);await shot('en')
  const [file]=await Promise.all([p.waitForEvent('download'),el('save').click()])
  const body=fs.readFileSync(await file.path(),'utf8')
  const rows=body.trim().split('\n').slice(1).map(line=>line.split(','))
  assert.equal(rows.length,24576)
  assert(!/NaN|undefined|Infinity/.test(body))
  assert(rows.every(row=>row.length===10&&row[0]==='plug'&&Math.abs(row[5]-row[4]-row[8])<1e-10))
  r.csv=rows.length
  await el('reset').click()
  assert.equal(await text('trajectory'),initial.replace('紫线样本','Violet draw'))
  assert.equal(await text('zValue'),'1.00')
  assert.match(await text('sample'),/128 bootstraps/)
  await p.route('**/events/evolution39.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await p.waitForSelector('#evolution39 #issue:not([hidden])')
  assert(await el('save').isDisabled())
  await el('retry').click();await ready()
  assert.equal(await text('positive2'),'72.4%')
  r.recovery=true
  await p.locator('#evolution39 nav a[href="./evolution38.html"]').click()
  await p.waitForSelector('#evolution38[data-ready=true]')
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
