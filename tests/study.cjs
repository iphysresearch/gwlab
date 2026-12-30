// Public browser regression for NR26. Use FULL_DETAIL=1 for 800 px null rays.
'use strict'
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const base=new URL(process.argv[2]),out=process.argv[3]
const ff=process.env.BROWSER==='firefox'
const url=new URL('workspace.html?view=merger&field=mots&frame=769#gw150914',base).href
const report={url,frames:[],errors:[],passed:false}
;(async()=>{
 const b=await (ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 const page=await b.newPage({locale:'zh-CN',viewport:{width:1460,height:1080}})
 if(out)fs.mkdirSync(out,{recursive:true})
 report.browser=b.version()
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,220)))
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
 const f=page.frameLocator('#gw20-legacy'),el=k=>f.locator('#gw-'+k)
 const shot=async(label,key)=>{if(out)await el(key).screenshot({path:path.join(out,label+'.png')})}
 const seek=j=>el('mindex').evaluate((e,j)=>{e.value=j;e.dispatchEvent(new Event('input',{bubbles:true}))},j)
 async function check(key,mode,frame,status='ready'){
  const q=f.locator('#gw-mcanvas[data-frame="'+frame+'"][data-mode="'+mode+'"][data-case="'+key+'"][data-nr-status="'+status+'"]')
  await q.waitFor()
  const data=await q.evaluate(c=>{
   const get=k=>document.getElementById('gw-'+k)
   const rgb=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   const colors=new Set()
   for(let i=0;i<rgb.length;i+=64)colors.add((rgb[i]<<16)|(rgb[i+1]<<8)|rgb[i+2])
   return {state:{...c.dataset},colors:colors.size,clock:get('zlong').dataset.cursor,
     signals:['mH','mL','mHd','mLd','mHp','mLp','mHn','mLn','mrow','mgeo'].map(id=>get(id).textContent),
     errors:get('zseries').textContent,phase:get('zphase').textContent,surface:get('zsurface').textContent,source:get('zsource').textContent}
  })
  report.frames.push(data)
  assert(!/NaN|Infinity|undefined/.test(JSON.stringify(data)))
  assert(data.signals.every(x=>/\d/.test(x)))
  assert(data.colors>15)
  assert(/1\.267/.test(data.phase))
  return data
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.locator('#gw20-legacy[data-ready=true]').waitFor()
  const first=await check('BY25','mots',769)
  assert.match(first.surface,/独立差分/)
  assert(Math.abs(+first.state.surface-first.state.zt)<.29)
  await shot('candidate','mcanvas')
  await el('zstudy').click()
  await shot('diagnostics','study')
  for(const k of ['momentum','Hrel','alpha','logK']){
   await el('zmetric').selectOption(k)
   assert.match(await el('znorm').innerText(),k==='alpha'||k==='logK'?/表观阶/:/切片/)
  }
  await el('zzoom').click()
  assert.equal(await el('zzoom').getAttribute('aria-pressed'),'true')
  await el('zreturn').click()
  for(const [key,mode] of [['coarse','curved'],['fine','curved'],['target','curved'],['target','mots']]){
   await el('zrun').selectOption(key)
   await el('nrfield').selectOption(mode)
   const curr=await check(key,mode,769)
   assert.deepEqual(curr.signals,first.signals)
   assert.equal(curr.clock,first.clock)
   if(key==='target')assert(Math.abs(curr.state.zt-first.state.zt-4.824)<.00001)
   else assert.equal(curr.state.zt,first.state.zt)
  }
  await el('mnext').click()
  const next=await check('target','mots',770)
  assert(+next.clock>+first.clock)
  await seek(700)
  const gap=await check('target','mots',700,'gap')
  assert.equal(gap.state.surface,'')
  await el('nrfield').selectOption('curved')
  await seek(780)
  const late=await check('target','curved',780)
  assert.match(late.source,/漂移/)
  await seek(773)
  await check('target','curved',773)
  await el('zdetail').click()
  const quality=await check('target','curved',773)
  assert(+quality.state.resolution.split('×')[0]>755)
  await shot('target','mcanvas')
  if(process.env.FULL_DETAIL){
   await el('nrfield').selectOption('dynamic')
   const hires=await check('target','dynamic',773)
   assert.deepEqual(hires.signals,quality.signals)
   assert(+hires.state.resolution.split('×')[0]>755)
   await shot('rays','mcanvas')
  }
  await el('nrfield').selectOption('mots')
  await page.setViewportSize({width:390,height:844})
  await el('zstudy').click()
  await shot('study-mobile','study')
  const bounds=await el('event').evaluate(e=>[e.clientWidth,e.scrollWidth])
  assert(bounds[1]<=bounds[0]+2,bounds.toString())
  await el('nrcase').selectOption('0180')
  await el('study').waitFor({state:'hidden'})
  assert.equal(await el('nrfield').inputValue(),'ricci')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  await b.close()
  if(out)fs.writeFileSync(path.join(out,'study.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify({url,passed:report.passed,frames:report.frames.length,errors:report.errors}))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
