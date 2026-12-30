'use strict'
// node tests/emri.cjs http://localhost:8000/ [path to screenshots]
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const url=new URL('emri/',process.argv[2]).href,out=process.argv[3]
if(out)fs.mkdirSync(out,{recursive:true})
const fox=process.env.BROWSER==='firefox'
const report={url,widths:[],errors:[],passed:false}
;(async()=>{
 const b=await (fox?firefox:chromium).launch({headless:process.env.HEADED!=='1',...fox?{}:{channel:process.env.CHROME_CHANNEL}})
 const page=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:1000},reducedMotion:'reduce'})
 report.version=b.version()
 page.on('pageerror',e=>report.errors.push(e.message))
 const el=k=>page.locator('#'+k)
 const tx=k=>el(k).innerText(),click=k=>el(k).click()
 const set=(k,v)=>el(k).evaluate((a,v)=>{a.value=v;a.dispatchEvent(new Event('input',{bubbles:true}))},v)
 const snap=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png'),fullPage:true})}
 const csv=async k=>{
   const promise=page.waitForEvent('download')
   await click(k)
   const file=await promise,rows=fs.readFileSync(await file.path(),'utf8').trim().split('\n')
   assert(!/NaN|Infinity|undefined/.test(rows.join(',')))
   return rows.slice(1).map(row=>row.split(',').map(Number))
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  await el('lab').waitFor({timeout:90000})
  assert.equal(await tx('shift'),'217.6°')
  assert.match(await tx('period'),/38\.79/)
  await snap('emri')
  if(out)await el('orbitView').screenshot({path:path.join(out,'orbit.png')})
  report.csv=await csv('save').then(a=>[a.length,a[0].length])
  assert.deepEqual(report.csv,[4097,15])
  const first=await csv('save')
  await set('distance',500)
  const second=await csv('save')
  for(let j=0;j<second.length;j++){
   assert.deepEqual(first[j].slice(6,13),second[j].slice(6,13))
   assert.equal(first[j][13]*2,second[j][13]);assert.equal(first[j][14]*2,second[j][14])
  }
  const hist=await csv('history')
  assert(Math.abs(hist.at(-1)[9]-.25)<1e-7)
  assert(hist.at(-1)[7]<hist[0][7])
  report.endDay=hist.at(-1)[6]/86400
  await set('epoch',1000);assert.match(await tx('pNow'),/6\.993/)
  await click('fft');assert.match(await tx('waveNote'),/Hann/)
  await el('strain').click()
  await click('kepler')
  assert(await el('keyOrbit').isVisible())
  await click('view');assert.equal(await tx('view'),'斜视')
  await el('orbitView').press('ArrowDown')
  await click('play');await page.waitForTimeout(300);await click('play')
  assert(+await el('cursor').inputValue()>0)
  await click('next');assert.match(await tx('radius'),/^5\.10/)
  await click('back');assert.equal(await el('cursor').inputValue(),'0')
  await snap('end')
  for(const key of ['whirl','wide','flower']){
   await page.locator('[data-lesson='+key+']').click()
   assert.equal(await page.locator('[data-preset='+key+']').getAttribute('aria-pressed'),'true')
  }
  await set('p',6);await set('e',.65)
  assert(+await el('p').inputValue()>=7.75)
  await set('epoch',1000);await set('inclination',90)
  assert(!/NaN|undefined|Infinity/.test(await tx('lab')))
  await click('reset')
  for(const w of [1440,1100,901,768,390,320]){
   await page.setViewportSize({width:w,height:920});await page.waitForTimeout(100)
   const v=await page.evaluate(()=>[document.body.scrollWidth,document.querySelector('#orbitView').width])
   assert(v[0]<=w+1&&v[1]>200,JSON.stringify(v))
   report.widths.push(w)
   if(w===390)await snap('mobile')
  }
  await page.route('**/FluxNewMinusPNScaled_fixed_y_order.dat',r=>r.fulfill({body:'invalid table'}))
  await page.reload({waitUntil:'domcontentloaded',timeout:120000})
  await page.getByText(/通量表校验失败/).waitFor()
  assert(await el('lab').isHidden())
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{
  await b.close()
  if(out)fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
