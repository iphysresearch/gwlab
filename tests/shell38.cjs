'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}:{})
 const log={version:b.version(),engine,passed:false,layouts:[],errors:[]}
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const page=await b.newPage({locale:'zh-CN',viewport:{width:1400,height:900}})
  page.on('pageerror',e=>log.errors.push(e.message))
  page.setDefaultTimeout(65000)
  const at=id=>page.locator('#'+id)
  const shot=async name=>{if(out)await page.screenshot({path:out+'/'+name+'.png'})}
  let hits=0
  await page.route('https://mapmyvisitors.com/**',async route=>{
    hits++
    assert(/map\.js\?/.test(route.request().url()))
    assert(!route.request().url().includes('do-not-share'))
    await route.fulfill({contentType:'text/javascript',body:`
       let protectedDOM=false, protectedStorage=false;
       try { void parent.document.body } catch { protectedDOM=true }
       try { void localStorage.length } catch { protectedStorage=true }
       document.body.dataset.private=String(protectedDOM&&protectedStorage&&!document.referrer)
       document.body.insertAdjacentHTML('beforeend','<a id="mapmyvisitors-widget"><span class="mapmyvisitors-visitors">Preview</span></a>')
    `})
  })
  await page.goto(new URL('?test=do-not-share',base).href)
  const ver=await page.evaluate(async()=> (await (await fetch('./RELEASE.json')).json()).version)
  assert.equal(ver,'v4.3')
  const foot=at('foot38')
  assert.equal(await foot.locator('p').count(),0)
  assert.equal((await at('f38-switch').textContent()).trim(),'')
  assert.equal(await at('f38-switch').getAttribute('aria-label'),'显示访客地图')
  assert.equal(await page.locator('.sb-brand .version38').textContent(),ver)
  assert.deepEqual(await page.locator('.home38 a').evaluateAll(a=>a.map(t=>t.href)),['https://iphysresearch.github.io/','https://iphysresearch.github.io/blog/'])
  for(let l=0;l<2;l++){
   for(const w of [320,360,375,390,414,768,1024,1031,1120,1200,1420]){
    await page.setViewportSize({width:w,height:880})
    const state=await page.evaluate(()=>{
     const bar=document.querySelector('#sitebar .sb-inner')
     const boxes=[...bar.children].map(x=>x.getBoundingClientRect()).filter(b=>b.width>0&&b.y>=0&&b.y<bar.clientHeight)
     return {overflow:document.documentElement.scrollWidth-innerWidth,overlap:boxes.some((b,i)=>boxes.slice(i+1).some(c=>Math.min(b.right,c.right)-Math.max(b.left,c.left)>1)),versionVisible:document.querySelector('.version38').getBoundingClientRect().width>0}
    })
    log.layouts.push([w,l,state.overflow,state.overlap])
    assert(state.overflow<=1&&!state.overlap&&state.versionVisible,JSON.stringify(log.layouts.at(-1)))
   }
   if(l===0)await at('gw-language').click()
  }
  assert.match(await foot.innerText(),/Visitors around the world/)
  assert.equal(hits,0)
  await at('f38-switch').click()
  await page.waitForSelector('#foot38[data-state=ready]')
  assert.equal(await at('f38-switch').getAttribute('aria-label'),'Hide visitor map')
  assert.doesNotMatch(await foot.innerText(),/shares the blog|停用统计|Disable visitor map|与博客共用/)
  const frame=page.frameLocator('#f38-map iframe')
  assert.equal(await frame.locator('body').getAttribute('data-private'),'true')
  assert.equal(hits,1)
  await at('gw-language').click()
  assert.equal(hits,1)
  await at('f38-switch').click()
  await page.goto(new URL('workspace.html#solar',base).href)
  await page.waitForSelector('#gw20-legacy[data-ready=true]')
  assert.equal(await foot.getAttribute('data-state'),'idle')
  const gap=await page.evaluate(()=>document.querySelector('#foot38').getBoundingClientRect().top-innerHeight)
  assert(Math.abs(gap)<=2,'workspace offset '+gap)
  await foot.scrollIntoViewIfNeeded()
  await shot('workspace-footer')
  await at('f38-switch').click()
  await page.waitForSelector('#foot38[data-state=ready]')
  assert.equal(hits,2)
  await at('f38-switch').click()
  await page.route('https://mapmyvisitors.com/**',route=>route.abort())
  await at('f38-switch').click()
  await page.waitForSelector('#foot38[data-state=error]')
  assert.equal(await at('gw20-legacy').getAttribute('data-ready'),'true')
  assert.equal(log.errors.length,0)
  log.passed=true
 }finally{await b.close(); console.log(JSON.stringify(log))}
})().catch(e=>{console.error(e);process.exitCode=1})
