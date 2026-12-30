// node tests/dynamic.cjs https://iphysresearch.github.io/gwlab/
// BROWSER=firefox selects Firefox. Pass FIELD=curved to start at the volume route.
'use strict'
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const base=new URL(process.argv[2].replace(/\/?$/,'/'))
const start=process.env.FIELD||'dynamic'
assert(['dynamic','curved'].includes(start))
const other=start==='dynamic'?'curved':'dynamic'
const url=new URL('workspace.html?view=merger&field='+start+'&frame=773#gw150914',base).href
const fox=process.env.BROWSER==='firefox'
const out=process.argv[3]||path.join(__dirname,/^(localhost|127\.0\.0\.1)$/.test(base.hostname)?'local':'online','dynamic-'+(fox?'firefox':'chrome')+'-'+start)
fs.mkdirSync(out,{recursive:true})
const file=name=>path.join(out,name)
const result={url,started:new Date().toISOString(),frames:[],errors:[],downloads:[],success:false}
const n=s=>Number(s.trim().replaceAll('−','-').replace(/^\+/,''))
;(async()=>{
 const browser=await (fox?firefox:chromium).launch(fox?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{headless:true,channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 result.browser=browser.version()
 const page=await browser.newPage({locale:'zh-CN',viewport:{width:1480,height:1060},deviceScaleFactor:1})
 page.setDefaultTimeout(30000)
 page.on('console',msg=>{if(msg.type()==='error')result.errors.push(msg.text().slice(0,320))})
 page.on('pageerror',err=>result.errors.push(String(err).slice(0,320)))
 page.on('response',resp=>{
   if(resp.status()>=400)result.errors.push([resp.url().slice(0,160),resp.status()])
   if(resp.url().includes('/components/nr/'))result.downloads.push([resp.url(),resp.status()])
 })
 page.on('requestfailed',r=>{if(/^https?:/.test(r.url()))result.errors.push([r.url().slice(0,160),r.failure()?.errorText])})
 const f=page.frameLocator('#gw20-legacy')
 const el=id=>f.locator('#gw-'+id)
 const canvas=el('mcanvas')
 const select=(id,val)=>el(id).selectOption(val)
 const field=k=>select('nrfield',k)
 const seek=j=>el('mindex').evaluate((a,j)=>{a.value=j;a.dispatchEvent(new Event('input',{bubbles:true}))},j)
 async function capture(label,mode,frame,ref=0,status='ready',nr='0305',save=false){
   const by=mode==='dynamic'||mode==='curved'
   const sel='#gw-mcanvas[data-mode="'+mode+'"][data-frame="'+frame+'"][data-ref="'+ref+'"][data-case="'+(by?'BY25':nr)+'"][data-nr-status="'+status+'"]'
   await f.locator(sel).waitFor({timeout:150000})
   const shot=await canvas.evaluate(async c=>{
     const val=k=>document.getElementById('gw-'+k)
     const read=k=>val(k).textContent.trim()
     const data=Object.fromEntries(['mH','mHd','mHp','mL','mLd','mLp','mrow','moffset','mmass','mdistance','mgeo'].map(k=>[k,read(k)]))
     const ds={...c.dataset}
     const {width:w,height:h}=c
     const bytes=c.getContext('2d').getImageData(0,0,w,h).data
     const colors=new Set()
     let min=255,max=0,opaque=0
     for(let k=0;k<bytes.length;k+=28){
       const r=bytes[k],g=bytes[k+1],b=bytes[k+2]
       colors.add((r<<16)|(g<<8)|b)
       min=Math.min(min,r,g,b);max=Math.max(max,r,g,b);if(bytes[k+3])opaque++
     }
     const digest=await crypto.subtle.digest('SHA-256',bytes)
     const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
     return {ds,w,h,hash,colors:colors.size,min,max,opaque,data,index:Number(val('mindex').value),nr:val('nrcase').value,mode:val('nrfield').value,ref:+val('sref').value,angle:read('zangle'),nrReadouts:[read('mHn'),read('mLn')]}
   })
   result.frames.push({label,...shot})
   assert.equal(shot.index,frame)
   assert.equal(shot.ref,ref);assert.equal(shot.mode,mode);assert.equal(shot.nr,nr)
   const d=shot.data
   assert(shot.nrReadouts.every(v=>v&&Number.isFinite(n(v))),'Invalid NR projection: '+shot.nrReadouts.join(','))
   for(const key of ['mH','mHd','mHp','mL','mLd','mLp'])assert(d[key]&&Number.isFinite(n(d[key])),key+' '+d[key])
   for(const key of ['mmass','mgeo','mrow','mdistance','moffset'])assert(/\d/.test(d[key])&&!/NaN|Infinity|undefined/.test(d[key]),key+' '+d[key])
   assert(Math.abs(n(d.mL)-n(d.mH)-n(d.moffset.replace(/\s*ms$/,'')))<.002,'L1−H1 inconsistent with arrival times')
   if(status==='ready'){
     assert(shot.w>80&&shot.h>60&&shot.colors>32&&shot.max-shot.min>14&&shot.opaque>100,JSON.stringify(shot))
     if(by){
       assert(shot.ds.zt&&Number.isFinite(+shot.ds.zt))
       assert(/^\d+×\d+$/.test(shot.ds.resolution))
       assert(!/NaN|Infinity/.test(shot.angle))
     }
   }else assert.equal(shot.ds.zt,'')
   if(save)await canvas.screenshot({path:file(label+'.png')})
   return shot
 }
 try{
   await page.goto(url,{timeout:150000,waitUntil:'domcontentloaded'})
   await page.locator('#gw20-legacy[data-ready=true]').waitFor({timeout:150000})
   const first=await capture('entry',start,773,0,'ready','0305',true)
   await el('zpolar').click()
   const polar=await capture('polar',start,773,0,'ready','0305',true)
   await el('zedge').click()
   const edge=await capture('edge',start,773,0,'ready','0305',true)
   assert.notEqual(polar.hash,edge.hash)
   assert.notEqual(polar.angle,edge.angle)
   for(const v of [polar,edge])assert.deepEqual(v.data,first.data)
   await el('mback').click()
   const prev=await capture('previous',start,772)
   assert.notEqual(prev.hash,edge.hash)
   for(const k of ['mH','mL'])assert(Math.abs(n(first.data[k])-n(prev.data[k])-1000/4096)<.0011)
   await field('ricci')
   const original=await capture('sxs','ricci',772,0,'ready','0305',true)
   await field(other)
   const compare=await capture(other,other,772,0,'ready','0305',true)
   assert.notEqual(prev.hash,compare.hash)
   for(const v of [prev,compare]){
     assert.deepEqual(v.data,original.data)
     assert.deepEqual(v.nrReadouts,original.nrReadouts)
   }
   assert.equal(compare.ds.zt,prev.ds.zt)
   if(other!=='dynamic')await field('dynamic')
   await seek(700)
   await capture('outside','dynamic',700,0,'outside','0305',true)
   await el('zreset').click()
   const reset=await capture('reset','dynamic',773)
   assert.deepEqual(reset.data,first.data)
   await select('sref','1')
   const changed=await capture('ref1','dynamic',773,1)
   assert.notEqual(changed.data.mrow,reset.data.mrow)
   await select('nrcase','0180')
   const fallback=await capture('fallback','ricci',773,1,'ready','0180',true)
   assert.deepEqual(fallback.data,changed.data)
   assert.deepEqual(result.errors,[])
   result.success=true
 }catch(e){
   result.failure=e.stack
   result.current=await canvas.evaluate(c=>({...c.dataset})).catch(()=>null)
   await page.screenshot({path:file('failed.png')}).catch(()=>{})
   throw e
 }finally{
   result.ended=new Date().toISOString()
   fs.writeFileSync(file('browser.json'),JSON.stringify(result,null,2)+'\n')
   await browser.close()
   console.log(JSON.stringify({url,out,success:result.success,frames:result.frames.length,current:result.current,errors:result.errors}))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
