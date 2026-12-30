// node tests/amr.cjs https://iphysresearch.github.io/gwlab/ [output directory]
'use strict'
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const base=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const url=new URL('workspace.html?view=merger&field=mots&frame=768#gw150914',base).href
const evidence=fs.readFileSync(path.join(__dirname,'../nr/amr27/results.json'))
const data=JSON.parse(evidence),runs=Object.fromEntries([...data.runs,data.stress].map(a=>[a.id,a.frames]))
const nearest=(rows,t)=>rows.reduce((x,y)=>Math.abs(x.t-t)<=Math.abs(y.t-t)?x:y)
const report={url,passed:false,verified:{},snapshots:{},checks:[],layouts:[],errors:[]}
const set=(locator,value)=>locator.evaluate((e,x)=>{
 e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))
},value)
;(async()=>{
 const browser=await (ff?firefox:chromium).launch({
  headless:process.env.HEADED!=='1',
  ...ff?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}
 })
 if(out)fs.mkdirSync(out,{recursive:true})
 report.browser=browser.version()
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1460,height:1080},reducedMotion:'reduce'})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,220)))
 page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
 const f=page.frameLocator('#gw20-legacy'),el=k=>f.locator('#gw-'+k),ui=k=>el('amr-'+k)
 const panel=el('amr')
 const snap=async(name,part=panel)=>{if(out)await part.screenshot({path:path.join(out,'amr-'+name+'.png')})}
 const values=async()=>ui('values').locator('span').allTextContents()
 const signal=()=>el('mcanvas').evaluate(c=>[c.dataset.frame,c.dataset.zt,...['mHd','mLd','mHp','mLp'].map(k=>document.getElementById('gw-'+k).textContent)])
 async function verifyRun(name){
  await ui('run').selectOption(name)
  const rows=runs[name]
  assert.equal(await ui('slice').inputValue(),String(rows.length-1))
  assert.equal(await ui('map').getAttribute('data-run'),name)
  assert.equal(await ui('metric').isVisible(),name==='by24'||name==='by32')
  assert.equal(await ui('match').isDisabled(),name==='orbit')
  // Read the rendered frame after every range-input event, including the first and last.
  const frames=await ui('slice').evaluate(e=>{
   const list=[],get=k=>document.getElementById('gw-amr-'+k)
   for(let i=0;i<=Number(e.max);i++){
    e.value=i;e.dispatchEvent(new Event('input',{bubbles:true}))
    list.push([get('map').dataset.snapshot,get('clock').textContent,get('fine').textContent,get('surface').textContent])
   }
   return list
  })
  assert.equal(frames.length,rows.length)
  rows.forEach((r,i)=>{
   const [sha,stamp,mesh,surface]=frames[i],tag=name+'['+i+']'
   assert.equal(sha,r.sha256,tag)
   assert(stamp.includes(r.t.toFixed(3)+' M')&&stamp.includes('第 '+r.cycle+' 步')&&stamp.includes('网格块 '+r.blocks),tag+stamp)
   assert(mesh.includes(r.fineBlocks+' 块')&&mesh.includes(r.minBuffer.toFixed(3)+' M'),tag+mesh)
   if(name==='orbit')assert.match(surface,/未开展共同面搜索/)
   else if(r.mots){
    assert(surface.includes(r.mots.area.toFixed(3)+' M²'),tag+surface)
    assert(surface.includes(r.mots.checkRms.toExponential(2)),tag+surface)
   }else if(r.searched===false)assert.match(surface,/未搜索/,tag)
   else assert.match(surface,/未获得通过检验/,tag)
  })
  report.verified[name]=frames.length
  report.snapshots[name]=frames.map(([sha])=>sha)
  for(const key of ['map','graph']){
   const colors=await ui(key).evaluate(c=>{
    const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    return new Set(new Uint32Array(p.buffer)).size
   })
   assert(colors>20,name+' '+key+' canvas')
  }
  assert(!/NaN|Infinity|undefined/.test(await panel.innerText()))
 }
 async function compare(name,idx,metric){
  await set(ui('slice'),idx)
  await ui('metric').selectOption(metric)
  const sample=runs[name][idx],row=nearest(data.comparison,sample.t),area=metric==='area'
  const labels=await values()
  const printed=[name,name==='by32'?'static32':'static24'].map(k=>row[k][metric]?.toFixed(area?2:5)??'—')
  assert.equal(labels.length,2)
  labels.forEach((label,i)=>assert(label.endsWith(' '+printed[i]),name+' '+metric+' '+label+' vs '+printed[i]))
  const mask=await ui('mask').innerText()
  if(area)assert.match(mask,/插值/)
  else assert(mask.includes(row.t+' M')&&mask.includes(row.count+' 点')&&mask.includes('0.35')&&mask.includes('0.27'),mask)
  report.checks.push({name,metric,t:sample.t,compareT:row.t,labels})
 }
 async function layout(mobile){
  const size=await panel.evaluate(p=>{
   const articles=[...p.querySelectorAll('article')].map(x=>x.getBoundingClientRect())
   const box=x=>[x.clientWidth,x.scrollWidth]
   return {panel:box(p),event:box(document.getElementById('gw-event')),stacked:articles[1].top>=articles[0].bottom-1,
    overflow:[...p.querySelectorAll('article,header,.mesh-seek,canvas,select,button')].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.tagName)}
  })
  report.layouts.push(size)
  for(const [w,s] of [size.panel,size.event])assert(s<=w+2&&w>250,JSON.stringify(size))
  assert.equal(size.stacked,mobile)
  assert.deepEqual(size.overflow,[])
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  await page.locator('#gw20-legacy[data-ready=true]').waitFor()
  await f.locator('#gw-mcanvas[data-frame="768"][data-mode="mots"]').waitFor()
  await el('zstudy').click();await ui('jump').click()
  await ui('map').waitFor()
  const original=await signal()
  assert(original.every(x=>/\d/.test(x)),JSON.stringify(original))
  const evidenceURL=await panel.locator('a[download]').evaluate(e=>e.href)
  const response=await page.request.get(evidenceURL)
  assert(response.ok(),evidenceURL)
  assert((await response.body()).equals(evidence),'Published AMR evidence differs from nr/amr27/results.json')
  assert.equal(await ui('run').inputValue(),'by32')
  await verifyRun('by32')
  await compare('by32',32,'H90')
  await snap('constraints');await layout(false)
  await compare('by32',23,'M90')
  await compare('by32',16,'area') // AMR candidate, no valid static comparison yet
  await compare('by32',0,'area')
  await verifyRun('by24')
  await compare('by24',24,'H90');await compare('by24',32,'M90');await compare('by24',32,'area')
  await verifyRun('by16')
  const labels=await values()
  assert.deepEqual(labels.map(s=>s.split(' ').at(-1)),['by16','by24','by32'].map(k=>runs[k].at(-1).mots.area.toFixed(2)))
  await snap('surfaces')
  await verifyRun('orbit')
  assert.match(await ui('note').innerText(),/18 M.*3000 M.*预检/)
  assert((await values())[0].endsWith(' '+runs.orbit.at(-1).blocks))
  await snap('orbit')
  await ui('play').click()
  assert.equal(await ui('play').getAttribute('aria-pressed'),'true')
  // Allow delayed polling to miss an interval on slower CI runners.
  await f.locator('#gw-amr-map[data-run="orbit"]:not([data-snapshot=""]):not([data-snapshot="'+runs.orbit[0].sha256+'"]):not([data-snapshot="'+runs.orbit.at(-1).sha256+'"])').waitFor()
  await ui('play').click()
  assert.equal(await ui('play').getAttribute('aria-pressed'),'false')
  const stopped=await ui('map').getAttribute('data-snapshot')
  assert.equal(stopped,runs.orbit[+await ui('slice').inputValue()].sha256)
  await page.waitForTimeout(550) // Two timer intervals must elapse without a new frame.
  assert.equal(await ui('map').getAttribute('data-snapshot'),stopped)
  assert.deepEqual(await signal(),original,'AMR playback must not move detector or posterior samples')
  await ui('run').selectOption('by32')
  await ui('match').check()
  assert.equal(await ui('map').getAttribute('data-snapshot'),nearest(runs.by32,+original[1]).sha256)
  for(const j of [769,700,760]){
   await set(el('mindex'),j)
   await f.locator('#gw-mcanvas[data-frame="'+j+'"]').waitFor()
   const t=+(await signal())[1],inside=t>=0&&t<=16
   assert.equal(await ui('map').getAttribute('data-snapshot'),inside?nearest(runs.by32,t).sha256:'')
   if(!inside){
    assert.match(await ui('clock').innerText(),/之外/)
    assert.equal(await ui('surface').textContent(),'')
    assert((await values()).every(v=>!/\d/.test(v)))
   }
  }
  const graph=ui('graph'),width=await graph.evaluate(c=>c.clientWidth)
  await graph.click({position:{x:38+(width-50)/2,y:50}})
  assert.equal(await ui('match').isChecked(),false)
  assert.equal(await ui('map').getAttribute('data-snapshot'),nearest(runs.by32,8).sha256)
  await page.setViewportSize({width:390,height:844})
  await ui('jump').click()
  await compare('by32',32,'H90')
  await snap('mobile-grid',panel.locator('article').first())
  await snap('mobile-plot',panel.locator('article').last())
  await layout(true)
  await ui('run').selectOption('orbit')
  await layout(true)
  await snap('mobile-orbit',panel.locator('article').first())

  // Independent SpEC time coordinates, with Lev6 as the common reference.
  const long=el('long'),lx=k=>el('long-'+k)
  const raw=fs.readFileSync(path.join(__dirname,'../nr/long27/long.json')),sxs=JSON.parse(raw)
  const lateStart=sxs.area.findIndex(r=>r[0]>=sxs.area[0][0]+100)
  const fixed=x=>Math.abs(x)<.001&&x!==0?x.toExponential(3):x.toFixed(5)
  const baseline=await signal(),meshFrame=await ui('map').getAttribute('data-snapshot')
  report.long=[]
  await lx('jump').click()
  const link=await long.locator('a[download]').evaluate(e=>e.href)
  const publicData=await page.request.get(link)
  assert(publicData.ok()&&(await publicData.body()).equals(raw),link)
  assert.equal(sxs.referenceLevel,6)
  assert.deepEqual(sxs.levels,[0,1,2,3,4,5,6])
  assert.equal(await long.locator('a[href="https://doi.org/'+sxs.doi+'"]').count(),1)
  assert.equal(await lx('level').inputValue(),'5')
  async function checkLong(name,level,index,late=false){
   const phase=name==='phase',row=sxs[name][index],stat=sxs.stats[level]
   const value=row[2+level]*(phase?1:100)
   const state=await lx(name).evaluate(c=>({...c.dataset}))
   assert.equal(await lx(name+'-time').inputValue(),String(index))
   assert.equal(+state.t,row[0])
   assert.equal(+state.level,level)
   assert.equal(+state.reference,row[1])
   assert.equal(+state.value,value)
   const now=await lx(name+'-now').innerText(),detail=await lx(name+'-detail').innerText()
   assert(now.includes(row[0].toFixed(2)+' M')&&now.includes('Lev'+level+' − Lev6')&&now.includes(fixed(value)+(phase?' rad':'%')),now)
   const peak=phase?stat.maxAbsPhase:100*(late?stat.maxAbsAreaLate:stat.maxAbsArea)
   assert(detail.includes(phase?(row[1]/(2*Math.PI)).toFixed(4)+' 圈':row[1].toFixed(4)+' M²'),detail)
   assert(detail.includes(fixed(peak)+(phase?' rad':'%')),detail)
   if(!phase)assert(detail.includes(late?'晚期':'公共时段'),detail)
   report.long.push({name,level,index,t:row[0],value,late})
  }
  const phaseEnd=sxs.phase.length-1
  await checkLong('phase',5,phaseEnd)
  await checkLong('area',5,0)
  await snap('long-mobile-phase',long.locator('article').first())
  await snap('long-mobile-area',long.locator('article').last())
  assert(await long.evaluate(e=>e.scrollWidth<=e.clientWidth+2))
  await page.setViewportSize({width:1460,height:1080})
  await lx('jump').click()
  for(const level of sxs.levels.slice(0,6)){
   await lx('level').selectOption(String(level))
   await checkLong('phase',level,phaseEnd)
   await checkLong('area',level,0)
  }
  await snap('long',long)
  await set(lx('phase-time'),0)
  await checkLong('phase',5,0)
  await set(lx('area-time'),sxs.area.length-1)
  await checkLong('area',5,sxs.area.length-1)
  await lx('late').click()
  assert.equal(await lx('late').getAttribute('aria-pressed'),'true')
  assert.equal(await lx('area-time').getAttribute('min'),String(lateStart))
  await checkLong('area',5,lateStart,true)
  await lx('level').selectOption('3')
  for(const name of ['phase','area']){
   const plot=lx(name),w=await plot.evaluate(c=>c.clientWidth)
   const rows=sxs[name],start=name==='phase'?0:lateStart
   const x=Math.round(55+(w-67)*.6)
   await plot.click({position:{x,y:65}})
   const selected=+await lx(name+'-time').inputValue()
   const fraction=(rows[selected][0]-rows[start][0])/(rows.at(-1)[0]-rows[start][0])
   assert(Math.abs(fraction-.6)<.02,name+' click selected time outside expected interval')
   await checkLong(name,3,selected,name==='area')
  }
  await snap('long-late',long)
  await lx('late').click()
  assert.equal(await lx('late').getAttribute('aria-pressed'),'false')
  assert.equal(await lx('area-time').getAttribute('min'),'0')
  await checkLong('area',3,0)
  assert.deepEqual(await signal(),baseline)
  assert.equal(await ui('map').getAttribute('data-snapshot'),meshFrame)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  await browser.close()
  if(out)fs.writeFileSync(path.join(out,'amr.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify({url,passed:report.passed,verified:report.verified,errors:report.errors}))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
