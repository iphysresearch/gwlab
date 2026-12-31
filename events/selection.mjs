import {reflectURL} from './location.mjs'
import {verify} from './gwtc3-model.mjs'
import {verifySelection,readSettings,selectBins,forecast,csv} from './selection-model.mjs'

const $=id=>document.getElementById(id),root=$('selection'),canvas=$('shape')
const fixed=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const tr=(zh,en)=>window.GWEnglish?.lang==='en'?en:zh
const num=x=>Math.round(x).toLocaleString('en-US')
const pct=x=>(x*100).toFixed(2)+'%'
let settings=readSettings(new URLSearchParams(location.search))
let events,data,sample,result,hit

function draw(){
 if(!result)return
 const {width:w,height:h}=canvas.getBoundingClientRect()
 if(!w||!h)return
 const dpr=Math.min(devicePixelRatio||1,3),ctx=canvas.getContext('2d')
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 ctx.scale(canvas.width/w,canvas.height/h)
 const L=w<420?36:45,R=w-12,dx=(R-L)/12,x=i=>L+i*dx
 hit=px=>Math.max(0,Math.min(11,Math.floor((px-L)/dx)))
 const rows=result.rows
 const line=(x0,y0,x1,y1,c,b=1)=>{
   ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=b
   ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()
 }
 const label=(t,x,y,a='left',c='#adcadf')=>{ctx.fillStyle=c;ctx.textAlign=a;ctx.fillText(t,x,y)}
 const yScale=(top,bottom,max,nt,caption)=>{
   const y=v=>bottom-v*(bottom-top)/max
   ctx.fillStyle='#061522';ctx.fillRect(L,top,R-L,bottom-top)
   ctx.fillStyle='#143045';ctx.fillRect(x(settings.bin),top,dx,bottom-top)
   label(caption,0,top-15,'left','#e1edf7')
   for(let i=0;i<=nt;i++){
    const v=i*max/nt
    line(L,y(v),R,y(v),'#233d53')
    label(Math.round(v*100)+'%',L-5,y(v)+4,'right')
   }
   return y
 }
 ctx.font=(w<420?'11px':'12px')+' system-ui,sans-serif'
 const bottom=h-46,split=Math.round(.52*h)
 const max=Math.ceil(Math.max(...rows.flatMap(r=>[r.intrinsic,r.detected,r.observed]))/.08)*.08
 const y=yScale(35,split,max,4,tr('质量分箱占比','Share of binaries per bin'))
 const y2=yScale(split+48,bottom,.15,3,tr('探测效率','Detection efficiency'))
 for(const [i,row] of rows.entries()){
  ctx.fillStyle=i===settings.bin?'#8fbcff':'#537faf'
  ctx.fillRect(x(i+.14),y(row.observed),dx*.72,split-y(row.observed))
 }
 for(const [key,tone] of [['intrinsic','#ffbf79'],['detected','#78f2d7']]){
  ctx.strokeStyle=tone;ctx.lineWidth=2.2;ctx.beginPath()
  ctx.setLineDash(key==='intrinsic'?[5,3]:[])
  rows.forEach((r,i)=>{
   ctx.lineTo(x(i),y(r[key]));ctx.lineTo(x(i+1),y(r[key]))
  })
  ctx.stroke()
 }
 ctx.setLineDash([])
 ctx.beginPath()
 rows.forEach((r,i)=>ctx.lineTo(x(i+.5),y2(r.efficiency)))
 ctx.strokeStyle='#66cdd3';ctx.lineWidth=1.5;ctx.stroke()
 rows.forEach((row,i)=>{
  const cx=x(i+.5),v=row.efficiency,err=v/Math.sqrt(row.ess)
  const top=y2(v+err),end=y2(v-err)
  line(cx,top,cx,end,'#edf6ff')
  for(const y of [top,end])line(cx-3,y,cx+3,y,'#edf6ff')
  ctx.fillStyle=i===settings.bin?'#fff':'#77e7db';ctx.beginPath()
  ctx.arc(cx,y2(v),i===settings.bin?4:2.6,0,2*Math.PI);ctx.fill()
 })
 for(let i=0;i<=12;i+=(dx>29?1:2))label(10+5*i,x(i),bottom+19,'center')
 label(tr('源系主星质量','Source-frame primary mass')+'  m₁ / M☉',(L+R)/2,h-3,'center','#deedf6')
}

function inspect(bin){
 settings.bin=bin
 const r=result.rows[bin]
 $('bin').textContent=r.lo+' ≤ m₁ / M☉ < '+r.hi
 $('n').textContent=r.events.length
 $('expected').textContent=(r.detected*result.count).toFixed(2)
 $('eff').textContent=pct(r.efficiency)
 $('recovered').textContent=num(r.recovered)
 $('ess').textContent=num(r.ess)
 $('eventLinks').replaceChildren(tr('查看目录事件','Inspect events'),...r.events.map(name=>{
   const a=document.createElement('a')
   a.href='./gwtc3.html?event='+name
   a.textContent=name+' ↗'
   return a
 }))
 if(!r.events.length)$('eventLinks').textContent=tr('此区间无入选事件。','No selected events in this bin.')
 canvas.setAttribute('aria-label',tr('选择质量区间','Select mass bin'))
 canvas.setAttribute('aria-valuenow',bin+1)
 canvas.setAttribute('aria-valuetext',$('bin').textContent+' · '+tr('效率 ','Efficiency ')+pct(r.efficiency))
 const url=new URL(location.href)
 for(const [k,v] of Object.entries(settings))url.searchParams.set(k,v)
 reflectURL(url)
 draw()
}

function render(){
 for(const [el,zh] of fixed)el.textContent=tr(zh,el.dataset.en)
 document.title='GWTC-3 · '+tr('选择效应','Selection effects')+' · GWLab'
 if(!sample)return
 for(const k of ['alpha','early','late'])$(k).value=settings[k]
 result=forecast(sample,settings.alpha)
 $('index').textContent=settings.alpha.toFixed(2)
 $('sampleSize').textContent=tr('目录事件 ','Catalog sample ')+result.count+' / '+events.length
 root.dataset.count=result.count
 for(const k of ['naive','folded']){
  $(k).querySelector('b').textContent='α = '+result[k].toFixed(2)
  $(k).setAttribute('aria-pressed',settings.alpha===result[k])
 }
 $('found').textContent=num(result.recovered)
 $('rate').textContent=pct(result.efficiency)
 $('totalEss').textContent=num(result.ess)
 const ratio=(result.rows[11].efficiency/result.rows[0].efficiency).toFixed(1)
 $('contrast').textContent=tr('在当前阈值下，65–70 M☉ 双黑洞的探测效率是 10–15 M☉ 的 '+ratio+' 倍。这里按主星质量分组。','At these thresholds, a binary with a 65–70 M☉ primary is '+ratio+' times as likely to be detected as one with a 10–15 M☉ primary.')
 $('threshold').textContent=tr('O1、O2 使用半解析最优网络信噪比 ≥ '+settings.early+'。O3 使用五条搜索流水线中最低的误警率 < '+settings.late+' 次/年。','O1 and O2 use semianalytic optimal network SNR ≥ '+settings.early+'. O3 uses the lowest false alarm rate across five searches, below '+settings.late+' per year.')
 root.dataset.ready='true'
 inspect(settings.bin)
}

function recalculate(){
 sample=selectBins(data,events,settings)
 render()
}
for(const k of ['early','late'])$(k).onchange=()=>{settings[k]=+$(k).value;recalculate()}
for(const k of ['naive','folded'])$(k).onclick=()=>{settings.alpha=result[k];render()}
$('alpha').oninput=()=>{settings.alpha=+$('alpha').value;render()}
$('reset').onclick=()=>{settings=readSettings(new URLSearchParams());recalculate()}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv(result,settings)],{type:'text/csv;charset=utf-8'}))
 a.download='GWTC-3-selection.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
canvas.onclick=e=>{if(hit)inspect(hit(e.clientX-canvas.getBoundingClientRect().left))}
canvas.onkeydown=e=>{
 const index={Home:0,End:11,ArrowLeft:settings.bin-1,ArrowRight:settings.bin+1,ArrowUp:settings.bin+1,ArrowDown:settings.bin-1}[e.key]
 if(!Number.isFinite(index))return
 e.preventDefault()
 inspect(Math.min(11,Math.max(0,index)))
}
async function load(){
 render()
 try{
  const [catalog,injections]=await Promise.all(['gwtc3.json','selection36.json'].map(async url=>{
    const res=await fetch(url)
    if(!res.ok)throw Error('Download failed')
    return res.json()
  }))
  events=verify(catalog).events
  data=verifySelection(injections,events)
 }catch{
  $('issue').hidden=false
  return
 }
 $('issue').hidden=true
 recalculate()
}
$('retry').onclick=load
new ResizeObserver(draw).observe(canvas)
window.addEventListener('gw-language',render)
load()
