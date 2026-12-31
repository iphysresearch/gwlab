'use strict'
// Exercise the actual same-origin iframe, WebGL rig and NR evidence in both locales.
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const base=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={site:base.href,errors:[],sections:[],passed:false}
;(async()=>{
 const b=await(ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.browser=b.version()
  const p=await b.newPage({locale:'en-GB',viewport:{width:1450,height:930}})
  p.setDefaultTimeout(55000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))report.errors.push(r.url())})
  const language=p.locator('#gw-language'),f=p.frameLocator('#gw20-legacy'),el=k=>f.locator('#gw-'+k)
  const capture=name=>out&&p.screenshot({path:path.join(out,name+'.png')})
  async function goto(s){
   await p.goto(new URL(s,base).href)
   if(s.startsWith('workspace'))await p.waitForSelector('iframe[data-ready=true]')
  }
  await goto('')
  assert.equal(await language.innerText(),'中文')
  assert.match(await p.locator('h1').innerText(),/Virtual Lab/)
  assert.doesNotMatch(await p.locator('main').innerText(),/[一-鿿]/)
  await capture('home-en')
  await p.setViewportSize({width:375,height:812})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await capture('mobile')
  await language.click()
  assert.equal(await language.innerText(),'English')
  assert.match(await p.locator('h1').innerText(),/虚拟实验室/)
  await p.setViewportSize({width:1450,height:930})
  await p.locator('a[href*="field=enn"]').click()
  const cv=f.locator('#gw-mcanvas[data-mode=enn][data-frame="752"][data-nr-status=ready]')
  await cv.waitFor()
  assert.equal(await language.innerText(),'English')
  await capture('three-horizons')
  await language.click()
  await cv.waitFor()
  assert.equal(await el('smerger').innerText(),'3D merger')
  assert.equal(await el('mindex').inputValue(),'752')
  await capture('merger-en')
  await goto('workspace.html#solar')
  for(const width of [1420,1170,960,768,375,320]){
   await p.setViewportSize({width,height:820})
   const end=await el('header').evaluate(h=>{
    const links=h.querySelector('#gw-nav')
    const clear=Array.from(links.children).every(x=>x.scrollWidth<=x.clientWidth+1)
    return {clear,overflow:links.scrollWidth-links.clientWidth,right:h.querySelector('.r-tool-menu summary').getBoundingClientRect().right}
   })
   assert(end.clear&&end.overflow<=1,JSON.stringify({width,end}))
   const tool=await el('header').locator('.r-tool-menu summary').boundingBox()
   const toggle=await language.boundingBox()
   assert(end.right<=width && (tool.y>=toggle.y+toggle.height || end.right<=toggle.x),JSON.stringify({width,end,tool,toggle}))
   if(width===375)await capture('solar-mobile')
  }
  await p.setViewportSize({width:1450,height:930})
  await goto('workspace.html?view=merger&field=mots&frame=769&study=restart#gw150914')
  const evidence=await p.evaluate(async()=>await(await fetch('components/nr/evidence/run28.json')).json())
  assert.equal(evidence.run.frames.length,31)
  await el('restart').waitFor()
  assert(await el('restart').evaluate(e=>e.getBoundingClientRect().top<innerHeight))
  const nr=k=>el('r28-'+k)
  for(const trial of evidence.replays){
   await nr('branch').selectOption(trial.label)
   assert.equal(await nr('compare').getAttribute('data-exact'),String(trial.exact))
   assert.equal(trial.exact,trial.label!=='nr27')
  }
  for(const mesh of evidence.capacity){
   await nr('mesh').selectOption(String(mesh.n))
   assert(Math.abs(+await nr('budget').getAttribute('data-disk')-mesh.archiveGB)<1e-5)
  }
  await nr('stride').selectOption('250')
  assert.equal(await nr('budget').getAttribute('data-count'),'13')
  await nr('frame').fill('8')
  assert.equal(await nr('plot').getAttribute('data-sha256'),evidence.run.frames[8].sha256)
  await capture('restart')
  await language.click()
  assert.equal(await nr('stride').inputValue(),'250')
  assert.equal(await nr('frame').inputValue(),'8')
  assert.match(await nr('compare').innerText(),/逐位一致/)
  await capture('restart-zh')
  for(const route of ['ground','space']){
    await goto('workspace.html#'+route)
    await el('r-path').waitFor()
    const frames=route==='ground'?[2,2.15,2.3,2.42,2.5,2.6,2.73,2.86,3,3.6,4,2.5,2]:[3,3.5,4]
    for(const v of frames){
     const layers=await el('r-path').evaluate(async(e,v)=>{
       e.value=Math.round(10000*v);e.dispatchEvent(new Event('input'))
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
       return window.gwLab.roam.layers.map(({key,section,assembly})=>({key,section,assembly}))
     },v)
     assert.equal(layers.length,1,route+' '+v)
     const {key,section,assembly}=layers[0]
     assert(assembly.maxError<1e-5&&assembly.count>0)
     if(route==='ground'){
       assert.equal(key,'site')
       assert(Math.abs(section.etm[0]-section.end)<1e-9)
       assert(section.halfSpan>=3.6299)
     }else assert.equal(key,'bench')
     report.sections.push({route,v,key,count:assembly.count,maxError:assembly.maxError,span:section?.halfSpan})
     if([2.42,2.5,2.73,3].includes(v))await capture(route+v)
    }
    await language.click()
    assert.equal(+await el('r-path').inputValue(),frames.at(-1)*10000)
  }
  await goto('emri/?preset=kerr')
  await p.locator('#save:enabled').waitFor()
  await language.click()
  assert.equal(await language.innerText(),'中文')
  await capture('kerr-en')
  const zh=await b.newPage({locale:'zh-TW'})
  await zh.goto(base.href)
  assert.equal(await zh.locator('#gw-language').innerText(),'English')
  assert.equal(report.errors.length,0,JSON.stringify(report.errors))
  report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify({passed:report.passed,browser:report.browser,frames:report.sections.length,errors:report.errors}))
  await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
