'use strict'
// End-to-end response, interaction, keyboard access and worker fallback.
// BROWSER=firefox node tests/network3.cjs http://localhost:8000/ [screens]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {firefox,chromium}=require('playwright')
const ff=process.env.BROWSER==='firefox',out=process.argv[3],base=new URL(process.argv[2])
const report={passed:false,errors:[],layouts:[],csv:{},channels:[],scenes:[]}
;(async()=>{
 const b=await(ff?firefox:chromium).launch(ff?{}:{channel:process.env.CHROME_CHANNEL})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.version=b.version()
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:1000}})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
  p.setDefaultTimeout(65000)
  const el=id=>p.locator('#'+id)
  const ready=()=>p.waitForFunction(()=>document.querySelector('#array')?.dataset.ready==='true'&&
    document.querySelector('#spaceMap').dataset.epoch===document.querySelector('#graph').dataset.epoch)
  const snap=async name=>{
    if(!out)return
    await p.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0)})
    await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})
  }
  const values=()=>p.locator('#samples tr').evaluateAll(rows=>rows.map(r=>['delay','tau','readout'].map(k=>+r.dataset[k])))
  const layout=async width=>{
    await p.setViewportSize({width,height:920})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const issues=await p.evaluate(()=>{
     const problems=[]
     if(document.documentElement.scrollWidth>innerWidth+1)problems.push('document')
     for(const a of document.querySelectorAll('#array button,#array .edit,#array th,#array td,#sitebar .sb-inner,#array .playrow')){
       if(a.clientWidth&&a.scrollWidth>a.clientWidth+2)problems.push(a.innerText+' '+(a.scrollWidth-a.clientWidth))
     }
     return problems
    })
    assert.deepEqual(issues,[],'layout '+width+' '+issues);report.layouts.push(width)
  }
  async function verify(mode,n,k){
    await ready()
    assert.equal(await el('graph').getAttribute('data-mode'),mode)
    const [d]=await Promise.all([p.waitForEvent('download'),el('download').click()])
    const rows=fs.readFileSync(await d.path(),'utf8').trim().split(/\r?\n/).map(r=>r.split(','))
    const head=rows.shift()
    assert.equal(rows.length,n)
    assert.equal(head.length,k)
    assert(rows.every(row=>row.length===head.length&&row.every(x=>x.length&&Number.isFinite(+x))))
    const col=mode==='scan'?1:0
    assert(rows.slice(1).every((row,i)=>+row[col]>+rows[i][col]))
    if(mode==='trace'){
      const current=await values()
      for(const [i,name] of ['taiji','lisa','tianqin'].entries()){
        const v=+rows[360][head.indexOf(name+'_X2_dnu_over_nu')]
        assert.equal(v,current[i][2])
      }
    }
    report.csv[mode]=[n,head.length]
  }
  await p.goto(base.href)
  await p.locator('.start30 a[href="./network/"]').click()
  await ready()
  assert.equal(await el('array').getAttribute('data-backend'),'worker')
  assert.equal(await el('array').getAttribute('data-epoch'),'43200')
  const init=await values()
  assert(init.every(a=>a.every(Number.isFinite)))
  for(const [i,t] of [10,8.34,.578].entries())assert(Math.abs(init[i][1]-t)<.1)
  await snap('overview')
  await verify('trace',721,49)
  for(const id of ['taiji','lisa','tianqin','all']){
    await p.locator('#targets [data-focus="'+id+'"]').click()
    await el('spaceMap').evaluate((e,id)=>new Promise((resolve,reject)=>{
     const t=performance.now()
     function loop(){if(e.dataset.focus===id)resolve(true);else if(performance.now()-t>5000)reject(Error('focus'));else requestAnimationFrame(loop)}
     loop()
    }),id)
    assert.deepEqual(await values(),init);report.scenes.push(id)
    if(id==='tianqin')await snap('tianqin')
  }
  await el('spaceMap').press('ArrowLeft')
  await el('home').click()
  await el('graph').press('ArrowRight')
  await ready()
  assert(Number(await el('array').getAttribute('data-epoch'))>43200)
  await el('graph').press('ArrowLeft')
  await ready();assert.deepEqual(await values(),init)
  const value=async(k,v)=>{
    await el('num-'+k).fill(String(v))
    await el('num-'+k).press('Enter')
    await ready()
  }
  await value('amplitude',2)
  ;(await values()).forEach(([d,t,x],i)=>{assert.equal(x,2*init[i][2]);assert.equal(d,init[i][0]);assert.equal(t,init[i][1])})
  await el('preset').selectOption('dwd');await ready()
  await el('next').click();await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),'129600')
  assert.notDeepEqual(await values(),init)
  await el('prev').click();await ready()
  assert.deepEqual(await values(),init)
  for(const k of ['12','21','13','31','23','32','X','Y','Z','A','E','T']){
    await el('channel').selectOption(k)
    const x=await values()
    assert(x.every(r=>r.every(Number.isFinite)))
    report.channels.push([k,x.map(r=>r[2])])
  }
  const response=Object.fromEntries(report.channels)
  for(let i=0;i<3;i++){
    const energy=abc=>[...abc].reduce((s,k)=>s+response[k][i]**2,0)
    assert(Math.abs(energy('AET')/energy('XYZ')-1)<1e-13)
  }
  assert(await el('caution').isVisible())
  await el('channel').selectOption('A')
  await el('norm').check()
  const mode=async name=>{await p.locator('#modes [data-mode="'+name+'"]').click();await ready()}
  await mode('year');await verify('year',1462,44)
  await el('graph').press('End');await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),'31557600')
  await el('graph').press('Home')
  await el('graph').press('Shift+ArrowRight');await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),'216000')
  await snap('annual')
  const last=await values()
  await el('gw-language').click()
  await ready();assert.deepEqual(await values(),last)
  assert(!/[一-龥]/.test(await el('array').innerText()))
  await mode('scan');await verify('scan',601,44)
  await el('graph').press('End');await ready()
  assert.equal(+await el('array').getAttribute('data-frequency'),.1)
  await snap('sweep')
  await mode('trace')
  await el('src-lon').evaluate(e=>{for(let i=0;i<35;i++){e.value=String(200+i);e.dispatchEvent(new Event('input'))}e.dispatchEvent(new Event('change'))})
  await ready()
  assert.equal(await el('num-lon').inputValue(),'234')
  await el('speed').selectOption('3600')
  await el('play').click()
  await p.waitForFunction(()=>Number(document.querySelector('#array').dataset.epoch)>216010)
  await el('play').click();await ready()
  const final=await values(),url=p.url()
  assert.equal(new URL(url).searchParams.get('lon'),'234')
  await p.reload()
  await ready();assert.deepEqual(await values(),final)
  for(const w of [1360,1161,1031,998,760,510,390,320]){
    await layout(w)
    if(w===390)await snap('mobile')
  }
  await el('reset').click();await ready();assert.deepEqual(await values(),init)
  await p.addInitScript(()=>{window.Worker=class{constructor(){throw Error('disabled in test')}}})
  await p.goto(new URL('network/?lat=-1000&channel=bad&mode=year',base).href)
  await ready()
  assert.equal(await el('array').getAttribute('data-backend'),'main')
  assert.equal(await el('num-lat').inputValue(),'-90')
  assert.equal(await el('channel').inputValue(),'X')
  await el('reset').click();await ready();assert.deepEqual(await values(),init)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  await b.close()
  console.log(JSON.stringify(report))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
