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
  const ready=(s='ready')=>p.waitForSelector('#background44[data-state="'+s+'"]')
  const shot=async name=>{
   if(out)await el('background44').screenshot({path:out+'/'+name+'.png'})
  }
  async function check(hits,n,measure,tail,corrected){
   await ready()
   assert.equal(await text('hits44'),hits+' / '+n)
   assert.equal(await text('tail44'),tail+'%')
   assert.equal(await text('corrected44'),corrected+'%')
   assert((await text('mark44')).endsWith(measure))
   assert.equal(await el('plot44').locator('circle').count(),n)
  }
  await p.goto(base+'events/coherent41.html?event=GW170814&rank=2&align=1#background44')
  await check(29,44,'0.565','66.67','100.00')
  assert.match(await text('background44'),/背景/)
  await el('plot44').press('ArrowRight')
  assert.match(await text('probe44'),/2 \/ 44/)
  await el('plot44').press('End')
  assert.match(await text('probe44'),/44 \/ 44/)
  await el('plot44').press('Home')
  await shot('aligned-zh')
  await el('psd44').selectOption('split')
  await check(24,28,'0.684','86.21','100.00')
  await el('band44').selectOption('1')
  await check(18,28,'0.720','65.52','96.55')
  assert.equal(new URL(p.url()).searchParams.get('noise'),'split')
  assert.equal(new URL(p.url()).searchParams.get('band'),'1')
  const [file]=await Promise.all([p.waitForEvent('download'),el('csv44').click()])
  const csv=fs.readFileSync(await file.path(),'utf8').trim().split('\n').map(x=>x.split(','))
  assert.equal(csv.length,30)
  assert.equal(csv[0].length,19)
  assert(csv.slice(1).every(x=>x.length===19&&x[0]==='GW170814'&&x[2]==='split'&&x[5]==='time_shift'&&x[16]===x[12]))
  assert.equal(+csv[1][12],0.720415614)
  assert.equal(+csv[1][13],19/29)
  assert.equal(+csv[1][14],28/29)
  r.csvRows=csv.length-1
  await p.reload()
  await check(18,28,'0.720','65.52','96.55')
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#reference').innerText.includes('Reference'))
  assert(!/[一-龥]|NaN|undefined|Infinity/.test(await text('background44')))
  await shot('aligned-en')
  for(const w of [320,390,520,740,1024,1440]){
   await p.setViewportSize({width:w,height:930})
   await p.waitForTimeout(100)
   const view=await p.evaluate(()=>{
    const plot=document.querySelector('#plot44'),box=plot.getBoundingClientRect()
    const ticks=[...plot.querySelectorAll('text')].filter(x=>x.textContent.endsWith(' s')).map(t=>t.getBoundingClientRect())
    return {overflow:document.documentElement.scrollWidth-innerWidth,width:box.width,
     overlaps:ticks.some((t,i)=>i&&t.left<ticks[i-1].right-1),outside:ticks.some(t=>t.left<box.left-1||t.right>box.right+1)}
   })
   assert(view.width>=180&&view.overflow<=1&&!view.overlaps&&!view.outside,JSON.stringify([w,view]))
   r.layouts.push(w)
   if(w===390)await shot('mobile-en')
  }
  async function restore(){
   await ready('custom')
   assert(await el('result44').isHidden()&&await el('csv44').isDisabled())
   await el('apply44').click()
   await ready()
  }
  await el('sky').press('ArrowRight');await restore()
  await el('center').press('End');await restore()
  await check(18,28,'0.720','65.52','96.55')
  await el('event').selectOption('GW150914')
  await p.waitForSelector('#coherent41[data-ready=true][data-event=GW150914]')
  await ready()
  await el('eps').selectOption('+0.5');await restore()
  await el('window').selectOption('256')
  await ready()
  assert.match(await text('status44'),/GW150914.+48–80 Hz/)
  r.customRecovery=true
  await p.route('**/events/background44.json',route=>route.fulfill({json:{schema:'invalid'}}),{times:1})
  await p.reload()
  await ready('error')
  assert(await el('save').isEnabled()&&await el('result44').isHidden()&&await el('csv44').isDisabled())
  await el('apply44').click()
  await ready()
  assert.match(await text('status44'),/GW150914.+48–80 Hz/)
  r.hashRecovery=true
  assert.deepEqual(r.errors,[])
  r.passed=true
 }finally{
  console.log(JSON.stringify(r))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
