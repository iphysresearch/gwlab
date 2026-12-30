'use strict'
// Usage: node tests/tdi-control.cjs http://localhost:8000/ [evidenceDir]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium,firefox}=require('playwright')
const url=new URL('tdi/instrument.html#feedback',process.argv[2]).href
const ff=process.env.BROWSER==='firefox',out=process.argv[3],report={url,errors:[],passed:false}
;(async()=>{
 const browser=await(ff?firefox:chromium).launch({headless:process.env.HEADED!=='1',...ff?{}:{channel:process.env.CHROME_CHANNEL}})
 report.version=browser.version()
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1320,height:910}})
 const ui=k=>page.locator('#'+k)
 const ready=()=>page.locator('#lab[aria-busy=false]').waitFor()
 const set=async(k,v)=>{await ui(k).selectOption(v);await ready()}
 const adjust=async(k,v)=>{await ui(k).evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))},v);await ready()}
 const text=k=>ui(k).innerText()
 const shot=async k=>{if(out)await ui('feedback').screenshot({path:path.join(out,k+'.png')})}
 if(out)fs.mkdirSync(out,{recursive:true})
 page.setDefaultTimeout(110000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
 try{
  await page.goto(url);await ready()
  report.before=parseFloat(await text('clockResult'))
  await set('calibrate','sideband')
  assert(await ui('correction').isDisabled())
  report.after=parseFloat(await text('clockResult'))
  assert(report.after<report.before/100)
  await set('locking','tree')
  assert.match(await text('lockInfo'),/闭环稳定/)
  assert(await ui('sideReadouts').locator('tr').count()===6)
  await set('servo','13')
  assert.match(await text('lockInfo'),/12 → 13/)
  assert.equal(await ui('port').inputValue(),'13')
  await page.locator('#sb31 button').click()
  assert.equal(await ui('servo').inputValue(),'31')
  assert.match(await text('lockInfo'),/13 → 31/)
  await shot('locked')
  await adjust('time',774)
  assert.match(await text('controlTime'),/1548/)
  await adjust('modulation',0);await adjust('sideRead',0)
  assert(parseFloat(await text('clockErr'))<1e-3)
  await adjust('natural',.5);assert.match(await text('lockInfo'),/π/)
  await adjust('natural',8);await adjust('damping',.5)
  assert.match(await text('lockInfo'),/稳定域/)
  await shot('unstable')
  await adjust('damping',.8);await adjust('natural',3)
  for(const w of [1024,768,390,320]){
   await page.setViewportSize({width:w,height:900})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   if(w===390)await shot('mobile')
  }
  const [file]=await Promise.all([page.waitForEvent('download'),ui('exportControl').click()])
  const [header,...rows]=fs.readFileSync(await file.path(),'utf8').trim().split(/\r?\n/)
  const n=header.split(',').length
  assert(rows.length===2048&&n===99)
  assert(rows.every(row=>row.split(',').length===n&&!/NaN|undefined|Infinity/.test(row)))
  const names=header.split(',')
  for(const row of rows.slice(0,48)){
   const fields=row.split(',')
   for(const id of ['12','13','21','23','31','32']){
    const value=s=>Number(fields[names.indexOf(s+'_'+id+'_rad')])
    for(const [up,down,delta] of [['upper','lower','delta'],['refUpper','refLower','refDelta']])
     assert.equal((value(up)-value(down))/2,value(delta))
   }
  }
  report.csv=[rows.length,n]
  await page.locator('nav [data-target=tdi]').click();await ui('timeline').waitFor();await ready()
  await page.locator('nav [data-target=instrument]').click();await ui('clockPlot').waitFor();await ready()
  assert.equal(await ui('locking').inputValue(),'tree')
  assert.equal(await ui('calibrate').inputValue(),'sideband')
  assert.equal(await ui('modulation').inputValue(),'0')
  assert.equal(await ui('servo').inputValue(),'31')
  assert.equal(await ui('time').inputValue(),'774')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'control.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report));await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
