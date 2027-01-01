const engines=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2)
const engine=process.env.BROWSER||'chromium'
;(async()=>{
 const browser=await engines[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 const r={engine,version:browser.version(),passed:false,errors:[],layouts:[]}
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:950},acceptDownloads:true})
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>r.errors.push(e.message))
  p.on('response',e=>{if(e.status()>=400&&new URL(e.url()).origin===new URL(base).origin)r.errors.push([e.status(),e.url()])})
  const el=id=>p.locator('#'+id),text=id=>el(id).innerText()
  const ready=(s='ready')=>p.waitForSelector('#noise45[data-state="'+s+'"]')
  const shot=async name=>{
   if(out)await el('noise45').screenshot({path:out+'/'+name+'.png',style:'#sitebar{position:relative!important}'})
  }
  const test=x=>p.locator('button[data-case='+x+']')
  await p.goto(base+'events/coherent41.html?event=GW170814&rank=2&align=1#noise45')
  await ready()
  assert.match(await text('drift45'),/H1.+0\.13.+L1.+0\.36.+V1.+0\.13/s)
  assert.match(await text('blocks45'),/97\.67%.+100\.00%/)
  assert.match(await test('all').innerText(),/66\.67%\s*100\.00%/)
  await shot('profile')
  await test('near').click()
  assert.equal(await test('near').getAttribute('aria-pressed'),'true')
  assert.match(await text('range45'),/22.+16\/23/)
  assert.equal(new URL(p.url()).searchParams.get('controls'),'near')
  assert.equal(await el('plot45').locator('rect').count(),22)
  await el('plot45').press('End')
  assert.match(await text('probe44'),/44 \/ 44/)
  const last=await text('probe45')
  await el('plot44').press('Home')
  assert.notEqual(await text('probe45'),last)
  await el('psd45').selectOption('split')
  assert.equal(await el('psd44').inputValue(),'split')
  await el('band44').selectOption('1')
  assert.equal(await el('band45').inputValue(),'1')
  assert.match(await test('all').innerText(),/65\.52%\s*96\.55%/)
  const [file]=await Promise.all([p.waitForEvent('download'),el('csv45').click()])
  const csv=fs.readFileSync(await file.path(),'utf8').trim().split('\n').map(x=>x.split(','))
  assert.equal(csv.length,1+28*3+4+14)
  assert(csv.every(x=>x.length===23))
  assert(csv.slice(1).every(x=>x[0]==='GW170814'&&x[1]==='split'&&x[4]==='time_shift'))
  assert.equal(+csv.find(x=>x[7]==='all')[19],28/29)
  r.csvRows=csv.length-1
  await p.reload()
  await ready()
  assert.equal(await test('near').getAttribute('aria-pressed'),'true')
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#range45').innerText.includes('controls'))
  assert(!/[一-龥]|NaN|undefined|Infinity/.test(await text('noise45')))
  await test('early').click()
  await shot('profile-en')
  for(const w of [320,390,520,740,1024,1440]){
   await p.setViewportSize({width:w,height:930})
   await p.waitForFunction(()=>[44,45].every(n=>{
    const plot=document.querySelector('#plot'+n)
    return Math.abs(plot.viewBox.baseVal.width-plot.clientWidth)<1
   }))
   const views=await p.evaluate(()=>[44,45].map(n=>{
    const plot=document.querySelector('#plot'+n),box=plot.getBoundingClientRect()
    const ticks=[...plot.querySelectorAll('text')].filter(x=>x.textContent.endsWith(' s')).map(t=>t.getBoundingClientRect())
    return {overflow:document.documentElement.scrollWidth-innerWidth,width:box.width,
     overlaps:ticks.some((t,i)=>i&&t.left<ticks[i-1].right-1),outside:ticks.some(t=>t.left<box.left-1||t.right>box.right+1)}
   }))
   assert(views.every(v=>v.width>=180&&v.overflow<=1&&!v.overlaps&&!v.outside),JSON.stringify([w,views]))
   r.layouts.push(w)
   if(w===390)await shot('mobile-en')
  }
  await el('event').selectOption('GW150914')
  await p.waitForSelector('#coherent41[data-ready=true][data-event=GW150914]')
  await ready()
  assert(!/V1/.test(await text('drift45')))
  await el('center').press('End')
  await ready('custom')
  assert(await el('result45').isHidden()&&await el('csv45').isDisabled())
  await el('retry45').click()
  await ready()
  r.customRecovery=true
  await p.route('**/events/noise45.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await ready('error')
  assert(await el('csv44').isEnabled()&&await el('result45').isHidden()&&await el('csv45').isDisabled())
  await el('retry45').click()
  await ready()
  assert.match(await text('status45'),/GW150914/)
  r.hashRecovery=true
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
