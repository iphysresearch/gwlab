'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ff=process.env.BROWSER==='firefox',out=process.argv[3],url=new URL('network/',process.argv[2])
const report={passed:false,errors:[],layouts:[],csv:{}}
const close=(x,y)=>assert(Math.abs(x-y)<1e-8*Math.max(Math.abs(y),1e-23),x+' vs '+y)
;(async()=>{
 const b=await (ff?firefox:chromium).launch(ff?{}:{channel:process.env.CHROME_CHANNEL})
 try{
  report.version=b.version()
  if(out)fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:1024}})
  p.setDefaultTimeout(60000)
  const el=id=>p.locator('#'+id)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
  const ready=()=>p.waitForFunction(()=>{
    const block=document.querySelector('#joint'),root=document.querySelector('#array'),map=document.querySelector('#spaceMap')
    return block?.dataset.ready==='true'&&root.dataset.ready==='true'&&root.dataset.epoch===block.dataset.time&&
      root.dataset.frequency===block.dataset.frequency&&map.dataset.epoch===root.dataset.epoch
  })
  const values=async()=>p.locator('#compare tr[data-snr]').evaluateAll(rows=>rows.map(row=>[+row.dataset.snr,+row.dataset.area,+row.dataset.live||0,row.dataset.status]))
  const change=async(id,value)=>{
    await el(id).fill(String(value))
    await el(id).press('Enter')
    await ready()
  }
  const panel=async mode=>{
    await p.locator('button[data-panel="'+mode+'"]').click()
    await ready()
  }
  async function csv(name){
    const [file]=await Promise.all([p.waitForEvent('download'),el('exportPlan').click()])
    const list=fs.readFileSync(await file.path(),'utf8').trim().split(/\r?\n/).map(l=>l.split(','))
    const head=list.shift()
    assert(list.every(a=>a.length===head.length&&!a.includes('NaN')&&!a.includes('Infinity')))
    report.csv[name]=[list.length,head.length]
    return list
  }
  const shot=async name=>{
    if(!out)return
    await p.evaluate(()=>document.activeElement?.blur())
    await el('joint').screenshot({path:path.join(out,name+'.png')})
  }
  const layout=async w=>{
    await p.setViewportSize({width:w,height:946})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
    const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
     ...Array.from(document.querySelectorAll('#joint :is(button,td,th),#localNav'),n=>n.scrollWidth-n.clientWidth)])
    assert(sizes.every(v=>v<=2),w+': '+sizes)
    report.layouts.push(w)
  }
  await p.goto(url.href)
  await ready()
  assert.equal(await el('joint').getAttribute('data-backend'),'worker')
  const original=report.original=await values()
  assert.equal(original.length,4)
  assert(original.every(v=>v[0]>0&&v[1]>0&&v[3]==='ok'))
  close(original[3][0],Math.hypot(...original.slice(0,3).map(v=>v[0])))
  close(original[2][2],182.625)
  assert(original[3][1]<Math.min(...original.slice(0,3).map(v=>v[1])))
  if(out)await p.screenshot({path:path.join(out,'network.png'),fullPage:true})
  await shot('snr')
  const rows=await csv('snr')
  assert(rows.length>=1462)
  for(const [j,row] of rows.entries()){
    if(j)assert(+row[0]>+rows[j-1][0]&&+row[4]>=+rows[j-1][4])
    close(+row[4],Math.hypot(+row[1],+row[2],+row[3]))
  }
  close(+rows.at(-1)[4],original[3][0])
  await el('planGraph').press('End');await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),'31557600')
  await el('planGraph').press('Home');await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),'0')
  await el('key-lisa-plan').click();await el('oneDet').click();await ready()
  const single=await values()
  close(single[3][1],original[1][1]);close(single[3][0],original[1][0])
  await change('up-lisa',25)
  const quarter=await values()
  close(quarter[3][1],4*original[1][1]);close(quarter[3][0],original[1][0]/2)
  await el('allDet').click();await el('seasonal').uncheck();await ready()
  close((await values())[2][2],365.25)
  await el('seasonal').check();await el('duration').selectOption('30');await change('fromDay',105)
  assert.equal((await values())[2][3],'off')
  await el('planGraph').press('Home');await ready()
  assert.equal(await el('array').getAttribute('data-epoch'),String(105*86400))
  await el('reset').click();await ready()
  await panel('noise')
  const dense=await csv('noise')
  assert.equal(dense.length,601)
  for(const row of dense)close(+row[4],1/Math.hypot(1/row[1],1/row[2],1/row[3]))
  await shot('noise')
  await el('adjust').check();await ready()
  const weighted=await csv('weighted')
  close(+weighted[300][3],Math.SQRT2*dense[300][3])
  await el('planGraph').press('End');await ready()
  assert.equal(await el('num-frequency').inputValue(),'100')
  await el('reset').click();await ready()
  await panel('sky');await shot('sky')
  const ell=await csv('sky')
  assert.equal(ell.length,4)
  for(const a of ell)close(+a[2],Math.PI*a[3]*a[4])
  await el('detail').check();await ready()
  await shot('zoom')
  await el('inc-lisa').uncheck();await ready()
  const pair=await values()
  close(pair[3][0],Math.hypot(pair[0][0],pair[2][0]))
  await p.reload();await ready()
  assert.deepEqual(pair,await values())
  assert.equal(await el('joint').getAttribute('data-panel'),'sky')
  assert(await el('detail').isChecked())
  await el('gw-language').click();await ready()
  assert.deepEqual(pair,await values())
  await el('assumptions').locator('summary').click()
  await shot('english')
  assert(!/[一-龥]/.test(await el('joint').innerText()))
  for(const w of [1220,1036,995,867,665,510,390,320]){
    await layout(w)
    if(w===390)await shot('mobile')
  }
  await change('up-taiji',0);await change('up-tianqin',0)
  assert.equal((await values())[3][3],'off')
  await el('reset').click();await ready()
  await el('duration').selectOption('1');await change('num-amplitude',.05)
  assert.equal((await values())[3][3],'weak')
  await el('gw-language').click()
  await ready()
  assert((await el('limits').innerText()).includes('低于'))
  await p.addInitScript(()=>{window.Worker=class{constructor(){throw Error('Test worker fallback')}}})
  await p.goto(url.href+'?panel=noise&up_taiji=540&up_lisa=100&start=-123&include=no')
  await ready()
  assert.equal(await el('joint').getAttribute('data-backend'),'main')
  assert.deepEqual(await values(),original)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{console.log(JSON.stringify(report));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
