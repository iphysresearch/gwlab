// End-to-end controls on the actual legacy iframe, including trackpad-style
// bursts, line/page units and (on Chromium) touch points from the browser.
'use strict'
const pw=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const [url,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const report={engine,passed:false,errors:[],views:[],layouts:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}:engine==='firefox'?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{})
 report.version=b.version()
 try{
  const p=await b.newPage({locale:'zh-CN',hasTouch:true,viewport:{width:1360,height:870}})
  p.setDefaultTimeout(90000)
  if(out)fs.mkdirSync(out,{recursive:true})
  const frame=p.frameLocator('#gw20-legacy')
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  const shot=async n=>{if(out)await p.screenshot({path:out+'/'+n+'.png'})}
  for(const key of ['solar','ground','space']){
   await p.setViewportSize({width:1360,height:870})
   await p.goto(new URL('workspace.html#'+key,url).href,{waitUntil:'domcontentloaded',timeout:100000})
   const tour=key!=='solar'
   const bar=frame.locator('[data-zoom46='+(tour?'roam':'camera')+']')
   await bar.waitFor()
   const snapshot=()=>bar.evaluate((el,tour)=>{
    const v=window.gwLab,c=window.__solar.controls,r=v.roam.state()
    return {p:r.p,route:r.route,factor:1/(tour?r.zoom:c.getDistance()),sec:v.s.sec,kind:v.s.kind,readout:el.children[1].textContent}
   },tour)
   const act=(dy,mode=0,shift=false,pinch=false,n=1)=>bar.evaluate((el,args)=>{
    const [tour,dy,mode,shift,pinch,n]=args
    const target=tour?document.querySelector('#gw-r-hit'):window.__solar.controls.domElement
    for(let k=0;k<n;k++)target.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:dy,deltaMode:mode,shiftKey:shift,ctrlKey:pinch}))
   },[tour,dy,mode,shift,pinch,n])
   const zero=bar.locator('[data-step=reset]')
   const start=await snapshot(),rel=async()=>(await snapshot()).factor/start.factor
   if(tour)assert.equal(start.route,key)
   if(key==='ground')assert.equal(start.p,2)
   const data={key,start}
   await act(-1);data.pixel=await rel();assert(data.pixel>1&&data.pixel<1.001)
   await act(1);assert(Math.abs(await rel()-1)<1e-6)
   await act(-3,1);data.lines=await rel();assert(data.lines>1.01&&data.lines<1.04)
   await act(3,1);await act(-1,2);data.page=await rel();assert(data.page>1&&data.page<1.08)
   await act(1,2);await act(-100000,0,false,true,9);data.burst=await rel()
   assert(data.burst>1&&data.burst<1.12)
   await act(4);assert(await rel()<data.burst)
   await zero.click()
   assert(Math.abs(await rel()-1)<1e-5)
   await bar.locator('[data-step=in]').click();assert(Math.abs(await rel()-1.06)<1e-5)
   await bar.locator('[data-step=out]').click();assert(Math.abs(await rel()-1)<1e-5)
   if(engine==='chromium'){
    await p.mouse.move(685,411)
    await p.mouse.wheel(0,-100);await p.waitForTimeout(270)
    data.wheel=await rel();assert(data.wheel>1&&data.wheel<1.08)
    await zero.click()
    const session=await p.context().newCDPSession(p)
    const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x:660-x,y:400,id:0},{x:660+x,y:400,id:1}]:[]})
    await touch('touchStart',90)
    for(const x of [94,98,104,108])await touch('touchMove',x)
    await touch('touchEnd');await p.waitForTimeout(240)
    data.pinch=await rel();assert(data.pinch>1&&data.pinch<1.24,JSON.stringify(data))
    await session.detach()
   }
   const end=await snapshot()
   if(tour){
    assert.equal(start.p,end.p);assert.equal(start.route,end.route);assert.equal(start.sec,end.sec)
    assert.equal(start.kind,end.kind)
   }
   if(tour){
    await frame.locator('#gw-r-hit').press('Home');await frame.locator('#gw-r-hit').press('=')
    assert(Math.abs(await rel()-1.06)<1e-5)
   }
   await p.waitForTimeout(220);await shot(key)
   if(tour){
    await act(-100,0,true)
    data.shift=(await snapshot()).p-start.p
    assert(data.shift>0&&data.shift<.05)
    for(const [step,bound] of [['in',1/.55],['out',1/1.85]]){
     await bar.locator('[data-step='+step+']').evaluate(el=>{for(let j=0;j<40;j++)el.click()})
     assert(Math.abs(await rel()-bound)<1e-5)
    }
   }
   await zero.click()
   report.views.push(data)
   for(const width of [390,320]){
    await p.setViewportSize({width,height:844});await p.waitForTimeout(210)
    const right=await bar.evaluate(el=>{
     const {left,right}=el.getBoundingClientRect()
     return left>=0&&right<=innerWidth+1&&Array.from(el.children).every(b=>{
      const {x,y,width:w,height:h}=b.getBoundingClientRect()
      return document.elementFromPoint(x+w/2,y+h/2)===b
     })
    })
    report.layouts.push({width,key,accessible:right})
    assert(right,JSON.stringify(report.layouts))
    if(width===390)await shot(key+'-phone')
   }
  }
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
