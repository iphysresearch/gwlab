'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={passed:false,engine,errors:[],layouts:[]}
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const page=async locale=>{
   const p=await b.newPage({locale,viewport:{width:1410,height:970}})
   p.setDefaultTimeout(45000)
   p.on('pageerror',e=>report.errors.push(e.message))
   return p
  }
  const p=await page('zh-CN'),panel=p.locator('#dws50'),q=k=>panel.locator('#dw-'+k)
  const snap=async name=>{if(out)await panel.screenshot({path:out+'/dws-'+name+'.png'})}
  const ready=async tab=>tab.locator('#lab50[data-active="link"] #dws50[data-noise]').waitFor()
  const state=tab=>tab.locator('#dws50').evaluate(el=>({
   ...Object.fromEntries(Object.entries(el.dataset).map(([k,v])=>[k,Number(v)])),
   inputs:Object.fromEntries([...el.querySelectorAll('input')].map(e=>[e.id.slice(3),Number(e.value)])),
   power:parseFloat(el.querySelectorAll('dd')[3].textContent)
  }))
  async function read(){
   const s=await state(p)
   assert([s.yaw,s.pitch,s.noise,s.overlap,s.power].every(Number.isFinite))
   assert(s.noise>0&&s.power>0&&s.overlap>0&&s.overlap<=1)
   return s
  }
  // Capture the app's copy action without changing the system clipboard.
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
   writeText:async text=>{window.__dwsSetup=text}
  }}))
  await p.goto(new URL('instruments/?lab=link#lab50',base).href,{waitUntil:'domcontentloaded'})
  await ready(p)
  assert.equal(await panel.locator('input[type=range]').count(),7)
  const initial=report.initial=await read()
  assert(initial.yaw>0&&initial.pitch<0&&initial.overlap<1)
  await snap('phase')
  const mode=panel.locator('.dw-head button'),detector=()=>panel.locator('canvas').evaluate(c=>{
   const rgba=c.getContext('2d').getImageData(640,160,198,124).data
   let red=0,bright=0
   for(let i=0;i<rgba.length;i+=4){red+=rgba[i];if(rgba[i+1]>90)bright++}
   return {red,bright}
  })
  const phase=await detector()
  await mode.last().click()
  const amplitude=await detector()
  assert.equal(await mode.last().getAttribute('aria-pressed'),'true')
  assert(amplitude.bright>1000&&phase.bright>1000&&phase.red!==amplitude.red)
  assert.deepEqual(await read(),initial)
  await mode.first().click()
  assert.deepEqual(await detector(),phase)
  await p.locator('#align50').click()
  const matched=await read()
  assert.equal(matched.yaw,0);assert.equal(matched.pitch,0)
  assert(Math.abs(matched.overlap-1)<1e-12)
  await q('gap').press('Home')
  const gapless=await read()
  assert(gapless.power>matched.power)
  await q('yaw').press('End')
  const yaw=await read()
  assert(yaw.yaw>0&&yaw.pitch===0&&yaw.overlap<1)
  await q('pitch').press('Home')
  const tilted=await read()
  assert(Math.abs(tilted.yaw+tilted.pitch)<1e-10&&tilted.yaw===yaw.yaw)
  await q('dx').press('End')
  await q('dy').press('Home')
  const offset=await read()
  assert(offset.overlap<tilted.overlap&&offset.power<tilted.power)
  await q('z').press('End')
  const curved=await read()
  assert(Math.abs(curved.yaw-offset.yaw)>1e-3)
  await q('waist').press('End')
  const wide=await read()
  assert.notEqual(wide.noise,curved.noise)
  await q('gap').press('End')
  const masked=await read()
  assert(masked.power<wide.power)
  await p.locator('#b48P').press('End')
  const final=report.changed=await read()
  assert(Math.abs(final.power/masked.power-4)<.005&&Math.abs(final.noise/masked.noise-.5)<.001)
  assert.equal(final.yaw,masked.yaw)
  await p.locator('#share49').click()
  const shared=await p.evaluate(()=>window.__dwsSetup)
  assert.equal(shared,p.url())
  const config=new URL(shared).searchParams
  assert.equal(config.get('twin50').split('~')[0],'180,-180,450,-450,650,80,250')
  assert.equal(config.get('twin49').split('~')[0].split(',')[3],'4')
  for(const id of ['tour48','orbit50']){
   const target=new URL(await p.locator('#'+id).getAttribute('href'))
   for(const key of ['twin49','twin50'])assert.equal(target.searchParams.get(key),config.get(key))
  }
  report.snapshot=true
  await p.reload({waitUntil:'domcontentloaded'});await ready(p)
  assert.deepEqual(await read(),final)
  const other=await page('en-US')
  await other.goto(shared,{waitUntil:'domcontentloaded'});await ready(other)
  assert.deepEqual(await state(other),final)
  await other.close()
  report.freshContext=true
  for(const lang of ['zh','en']){
   if(lang==='en'){
    await p.locator('#gw-language').click()
    await panel.locator('h2',{hasText:/wavefront/i}).waitFor()
    assert.deepEqual(await read(),final)
    await mode.last().click()
   }
   for(const width of [1410,1031,850,390,320]){
    await p.setViewportSize({width,height:930})
    const layout=await panel.evaluate(el=>({
     overflow:document.documentElement.scrollWidth-innerWidth,local:el.scrollWidth-el.clientWidth,
     han:/[㐀-鿿]/.test(el.textContent),labels:el.querySelectorAll('label output').length,
     stale:[...el.querySelectorAll('input')].some(i=>parseFloat(i.labels[0].querySelector('output').textContent)!==+i.value)
    }))
    report.layouts.push({lang,width,...layout})
    assert(layout.overflow<=1&&layout.local<=1&&layout.han===(lang==='zh')&&layout.labels===7&&!layout.stale)
    if(width===390||lang==='en'&&width===1410)await snap(lang+width)
   }
  }
  await p.locator('#align50').click()
  assert.equal((await read()).inputs.gap,80)
  assert.equal((await read()).yaw,0)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
