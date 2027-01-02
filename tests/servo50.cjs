'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={passed:false,engine,errors:[],layouts:[],streams:[]}
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1410,height:970}})
  p.setDefaultTimeout(85000)
  p.on('pageerror',e=>report.errors.push(e.message))
  const panel=p.locator('#servo50'),q=k=>p.locator('#s50-'+k),g=k=>p.locator('#g49-'+k)
  const attr=k=>panel.getAttribute('data-'+k)
  async function ready(event,site){
   await p.locator('#servo50[data-state="ready"][data-event="'+event+'"][data-site="'+site+'"]').waitFor()
   assert.equal(await g('event').inputValue(),event)
   assert.equal(await g('site').inputValue(),site)
   report.streams.push([event,site])
  }
  const snap=async name=>{if(out)await panel.screenshot({path:out+'/darm-'+name+'.png'})}
  await p.goto(new URL('instruments/?lab=cavity#lab50',base).href,{waitUntil:'domcontentloaded'})
  await ready('GW150914','H1')
  assert.equal(await q('event').locator('option').count(),40)
  const baseline=report.defaultMargin=+await attr('margin')
  assert(Math.abs(baseline-76.44108)<1e-4)
  assert(+await attr('closure')<1e-13)
  await snap('feedback')
  await q('lag').press('End')
  const changed=+await attr('margin')
  assert(Math.abs(changed-baseline+16.2)<1e-10)
  await q('open').click()
  assert.equal(await attr('suppression'),'1');assert.equal(await attr('closure'),'0')
  await q('open').click()
  assert.equal(+await attr('margin'),changed)
  await q('reset').click()
  assert.equal(+await attr('margin'),baseline)
  await q('plot').click({position:{x:113,y:95}})
  assert.notEqual(await p.locator('#b48f').inputValue(),'100')
  await q('data').click()
  await q('event').selectOption('GW170814');await ready('GW170814','H1')
  await q('site').selectOption('V1');await ready('GW170814','V1')
  await snap('replay')
  await g('event').selectOption('GW190814');await ready('GW190814','L1')
  await q('noise').click()
  await q('force').press('Home')
  assert.equal(await q('force').inputValue(),'0')
  await q('mass').press('End')
  await q('ugf').press('End')
  await q('lag').press('End')
  const [d]=await Promise.all([p.waitForEvent('download'),q('save').click()])
  const csv=fs.readFileSync(await d.path(),'utf8'),rows=csv.trim().split('\n').slice(1).map(r=>r.split(','))
  assert.equal(rows.length,316)
  assert.equal(d.suggestedFilename(),'GWLab-DARM-GW190814-L1.csv')
  report.bins=rows.length
  if(out)fs.writeFileSync(out+'/'+d.suggestedFilename(),csv)
  let peak=0,err=0
  rows.forEach((row,i)=>{
   assert(row[0]==='GW190814'&&row[1]==='L1'&&row[3].length===64)
   const v=row.map(Number)
   assert.equal(row.length,32)
   assert(v.slice(4).every(Number.isFinite))
   assert.deepEqual(v.slice(9,15),[80,.6,120,1000,0,i+35])
   peak=Math.max(peak,Math.hypot(v[15],v[16]))
   err=Math.max(err,Math.hypot(v[15]-v[17]-v[19],v[16]-v[18]-v[20]))
   assert(v[29]===0&&v[28]>0&&v[30]>0&&v[31]>0)
  })
  report.relativeError=err/peak
  assert(report.relativeError<1e-12)
  await p.reload({waitUntil:'domcontentloaded'})
  await ready('GW190814','L1');assert.equal(await q('mass').inputValue(),'80')
  for(const lang of ['zh','en']){
   if(lang==='en'){
    await p.locator('#gw-language').click()
    await p.waitForFunction(()=>document.getElementById('s50-title').textContent.includes('arm readout'))
   }
   for(const width of [1410,1031,850,390,320]){
    await p.setViewportSize({width,height:930})
    await q('noise').click()
    await p.waitForTimeout(100)
    const result=await panel.evaluate(el=>{
     const cv=el.querySelector('canvas'),data=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data
     let n=0
     for(let i=3;i<data.length;i+=4)if(data[i]>64)n++
     return {overflow:document.documentElement.scrollWidth-innerWidth,local:el.scrollWidth-el.clientWidth,
      han:/[㐀-鿿]/.test(el.textContent),ink:n}
    })
    report.layouts.push({lang,width,...result})
    assert(result.overflow<=1&&result.local<=1&&result.ink>1000&&result.han===(lang==='zh'))
    if(lang==='en'&&(width===390||width===1410))await snap('en'+width)
   }
  }
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
