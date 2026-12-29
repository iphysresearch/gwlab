// node verify.cjs https://iphysresearch.github.io/gwlab/ /path/to/report
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const base=process.argv[2]||'http://127.0.0.1:8938/preview.html'
const solo=base.endsWith('.html')
const url=solo?base+'#space':new URL('workspace.html#space',base.replace(/\/?$/,'/')).href
const out=process.argv[3]||path.join(__dirname,'test-dws')
fs.mkdirSync(out,{recursive:true})
const log={url,success:false,errors:[],readings:[],views:[]}
;(async()=>{
  const b=await chromium.launch({channel:process.env.GW_CHROME||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  log.browser=b.version()
  const p=await b.newPage({viewport:{width:1350,height:900},hasTouch:true})
  p.setDefaultTimeout(11000)
  p.on('pageerror',e=>log.errors.push(e.stack.slice(0,320)))
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))log.errors.push([r.url().slice(0,160),r.status()])})
  p.on('requestfailed',r=>{if(/^https?:/.test(r.url())&&!r.url().includes('favicon'))log.errors.push([r.url().slice(0,160),r.failure()?.errorText])})
  const f=solo?p:p.frameLocator('#gw20-legacy')
  const el=k=>f.locator('#gw-r-'+k),q=k=>el('dws'+k)
  const set=async(control,n)=>control.evaluate((s,n)=>{s.value=n;s.dispatchEvent(new Event('input',{bubbles:true}))},n)
  const seek=async n=>{
    await set(el('path'),10000*n)
    await el('marks').locator('button.on').filter({hasText:['太阳系','太极编队','单星近景','MOSA','检验质量'][n]}).waitFor()
  }
  const state=()=>el('path').evaluate(()=>{
    const s=window.gwLab.s
    const rows=['va','vb','vc','phase'].map(n=>document.getElementById('gw-r-'+n).textContent)
    return {kind:s.kind,t:s.sec,pair:s.pair,rev:s.rev,rows}
  })
  const shot=async name=>{
    const layout=await q('').evaluate(n=>{
      const {x,y,width,height}=n.getBoundingClientRect()
      return {x,y,width,height,vw:innerWidth,vh:innerHeight,excess:n.scrollWidth-n.clientWidth}
    })
    const v=p.viewportSize()
    assert(layout.x>=0&&layout.y>=0&&layout.width+layout.x<=layout.vw+.1&&layout.height+layout.y<=layout.vh+.1,JSON.stringify(layout))
    assert(layout.excess===0)
    log.views.push({name,...v,layout})
    await p.screenshot({path:path.join(out,name+'.png')})
  }
  async function angles(dx,dy){
    await set(q('X'),dx);await set(q('Y'),dy)
    const rendered=await q('').evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const get=k=>document.getElementById('gw-r-dws'+k)
      return {values:Array.from('ABCDHV',k=>Number(get(k).value.replace('−','-'))),probe:window.probe25}
    })
    const factor=Math.PI/1.064
    const answer=[dx+dy,dx-dy,-dx-dy,-dx+dy,2*dx,2*dy].map(v=>v*factor)
    assert.deepEqual(rendered.values.map((v,i)=>Math.abs(v-answer[i])<=.0501),answer.map(()=>true))
    assert(rendered.probe.webgl2&&rendered.probe.focus>0)
    const tints=Array.from('ABCD',k=>rendered.probe[k])
    assert(tints.every(Number.isFinite))
    assert.equal(new Set(tints).size===1,dx===0&&dy===0)
    log.readings.push({dx,dy,...rendered})
  }
  try{
    await p.goto(url,{timeout:120000})
    if(!solo)await p.locator('iframe[data-ready=true]').waitFor({timeout:120000})
    await el('inspect').waitFor({timeout:60000})
    await el('path').evaluate(async()=>{
      const t=await import('three')
      const old=t.Mesh.prototype.onBeforeRender
      const seen=window.probe25={focus:0,webgl2:false}
      t.Mesh.prototype.onBeforeRender=function(...args){
        if(this.name.startsWith('Taiji-QPD-')){
          seen[this.name.slice(-1)]=this.material.color.getHex()
          seen.webgl2=args[0].getContext() instanceof WebGL2RenderingContext
        }
        if(this.name==='Taiji-DWS-focus')seen.focus++
        return old.apply(this,args)
      }
      window.restore25=()=>{t.Mesh.prototype.onBeforeRender=old}
    })
    assert.equal(await f.getByText('借鉴 LISA 原理',{exact:false}).count(),0)
    await el('open').click()
    await el('source').selectOption('dwd')
    await el('receiver').selectOption('1')
    await el('closeScope').click()
    await seek(2);assert(!await q('Toggle').isVisible())
    await seek(3)
    const event=log.event=await state()
    assert.equal(event.kind,'dwd');assert(event.rev)
    assert(!event.rows.includes('不适用'))
    await q('Toggle').click()
    await q('').waitFor()
    await angles(40,-20);await shot('dws-desktop')
    await angles(-40,20);await angles(100,0);await angles(0,-100);await angles(-100,100)
    await q('Zero').click()
    assert.equal(await q('X').inputValue(),'0')
    assert.equal(await q('Y').inputValue(),'0')
    await angles(0,0)
    await p.keyboard.press('Escape')
    await q('').waitFor({state:'hidden'})
    await q('Toggle').click();await el('open').click()
    await q('').waitFor({state:'hidden'});await el('closeScope').waitFor()
    await q('Toggle').click();await q('').waitFor()
    await el('closeScope').waitFor({state:'hidden'})
    await seek(4);assert(!await q('Toggle').isVisible()&&!await q('').isVisible())
    await seek(3)
    for(const [width,height] of [[390,844],[320,568],[844,390]]){
      await p.setViewportSize({width,height})
      await q('Toggle').tap();await q('').waitFor()
      await angles(30,-35)
      await shot('dws-'+width)
      await q('Close').tap();await q('').waitFor({state:'hidden'})
    }
    log.after=await state()
    assert.deepEqual(log.after,event)
    await el('path').evaluate(()=>window.restore25())
    assert.deepEqual(log.errors,[])
    log.success=true
  }catch(e){
    log.failure=e.stack
    await p.screenshot({path:path.join(out,'failed.png')}).catch(()=>{})
    throw e
  }finally{
    fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(log,null,2)+'\n')
    console.log(JSON.stringify({url,out,success:log.success,angles:log.readings.length,views:log.views.length,errors:log.errors.length}))
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
