'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),pw=require('playwright')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],events:[],layouts:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 report.version=b.version()
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1420,height:950}})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.setDefaultTimeout(60000)
  const el=k=>p.locator('#g49-'+k)
  const ready=async event=>{
   await p.locator('#ground49[data-state="ready"][data-event="'+event+'"],#ground49[data-state="error"]').waitFor()
   assert.equal(await p.locator('#ground49').getAttribute('data-state'),'ready')
   report.events.push([event,await el('site').inputValue()])
  }
  const shot=async name=>{
   if(out)await p.locator('#ground49').screenshot({path:out+'/'+name+'.png'})
  }
  const summary=()=>el('summary').locator('b').allTextContents()
  await p.goto(new URL('instruments/?lab=cavity#detail49',base).href,{waitUntil:'domcontentloaded'})
  await ready('GW150914')
  assert.equal(await el('event').locator('option').count(),40)
  const first=await summary()
  assert.equal(first[0],'388.9 Hz')
  assert(+first[3]<+first[2])
  await shot('replay')
  await el('bypass').click()
  const arm=await summary()
  assert.equal(arm[0],'41.7 Hz')
  assert.equal(first[2],arm[2]);assert.notEqual(first[1],arm[1])
  await el('power').press('End');assert.notEqual((await summary())[3],arm[3])
  await el('pr').press('End');assert.equal(await el('powerBS').textContent(),'125 W')
  await el('reset').click();assert.deepEqual(await summary(),first)
  await el('field').click()
  await el('plot').click({position:{x:173,y:130}})
  assert.notEqual(await p.locator('#b48f').inputValue(),'100')
  await el('event').selectOption('GW170814');await ready('GW170814')
  await el('site').selectOption('V1')
  assert.equal(await p.locator('#ground49').getAttribute('data-site'),'V1')
  await el('event').selectOption('GW190814');await ready('GW190814')
  assert.equal(await el('site').inputValue(),'L1')
  await el('noise').click()
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#g49-title').textContent.includes('readout'))
  const [d]=await Promise.all([p.waitForEvent('download'),el('export').click()])
  const csv=fs.readFileSync(await d.path(),'utf8'),lines=csv.trim().split('\n')
  assert.equal(lines.length,317);assert(lines[1].startsWith('GW190814,L1,'))
  assert(!/NaN|Infinity|undefined/.test(csv))
  assert.equal(+lines.at(-1).split(',')[9],350)
  report.bins=lines.length-1
  if(out)fs.writeFileSync(out+'/'+d.suggestedFilename(),csv)
  for(const width of [1390,1031,850,390,320]){
   await p.setViewportSize({width,height:900});await p.waitForTimeout(140)
   const data=await p.locator('#ground49').evaluate(root=>{
    const c=root.querySelector('canvas')
    const ink=c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((n,i)=>i%4===3&&n>0).length
    return {overflow:document.documentElement.scrollWidth-innerWidth,ink,han:/[\u3400-\u9fff]/.test(root.innerText)}
   })
   report.layouts.push({width,...data})
   assert(data.overflow<=1&&data.ink>300&&!data.han,JSON.stringify(data))
   if(width===390||width===1390)await shot('noise-'+width)
  }
  await el('event').selectOption('GW170814');await ready('GW170814')
  await el('site').selectOption('V1')
  assert.equal(new URL(p.url()).searchParams.get('station49'),'V1')
  await p.reload({waitUntil:'domcontentloaded'})
  await ready('GW170814')
  assert.equal(await el('site').inputValue(),'V1')
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
