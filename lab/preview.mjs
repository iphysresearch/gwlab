// Daily receive epoch = day * 86400 + 512 + 512 * 2 s, the default TDI cursor.
// The detector preview keeps native samples on the *same* GPS clock. No time
// shifts, sign reversals, per-detector scaling or extra peak fitting.
import {geometry,ephemeris,defaults,dt,orbitSHA} from '../tdi/model.mjs'
const en=()=>window.GWEnglish.lang==='en'
const tr=(a,b)=>en()?b:a
const at=id=>document.getElementById(id)
const colours=['#78e6f6','#ffbd79','#bcabff']
const num=(v,p)=>v.toFixed(p).replace('-','−')
const epoch=512+512*dt
const pairSets=[['12','23','31'],['21','32','13']]
async function load(path){
 const response=await fetch(path)
 if(!response.ok)throw Error(String(response.status))
 return response
}
async function series(space){
 if(!space){
  const {H1,L1,fs,start,zero,epoch}=await (await load('strain.json')).json()
  if(![H1,L1].every(a=>a.length===1126&&a.every(Number.isFinite)))throw Error('Invalid strain')
  return {time:H1.map((_,i)=>1000*((i+start)/fs-zero)),x0:Math.round(fs*zero)-start,
   traces:{H1,L1},epoch}
 }
 const buf=await (await load('../tdi/orbit.bin')).arrayBuffer()
 if(globalThis.crypto?.subtle){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',buf))
  if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==orbitSHA)throw Error('Invalid ephemeris')
 }
 const position=ephemeris(buf),time=Array.from({length:364},(_,i)=>i)
 const traces=Object.fromEntries(pairSets.flat().map(id=>[id,[]]))
 for(const day of time){
  const {leg}=geometry(position,{...defaults,day})
  for(const [id,row] of Object.entries(traces))row.push(leg(+id[0],+id[1],epoch).tau)
 }
 return {time,x0:defaults.day,traces}
}
function preview(el,space){
 el.innerHTML='<div class="panel31"><h2></h2><a class="go31"></a></div><div class="info31"><a></a><button type="button"></button></div><div class="chart31"><canvas aria-hidden="true"></canvas><input type="range" step="1"></div><div class="read31"><output></output><span></span></div>'
 const $=q=>el.querySelector(q)
 const jump=$('.go31'),legend=$('.info31 a'),switcher=$('button'),slider=$('input'),canvas=$('canvas')
 legend.href=space?'../sources/#tdi':'../sources/#gw150914'
 switcher.hidden=!space
 let data,back=false,failed=false
 function render(){
  $('h2').textContent=space?tr('太极单向光行时','Taiji light travel time'):tr('GW150914 双站实测','GW150914 observations')
  jump.textContent=(space?tr('进入 TDI','Open TDI'):tr('分析双站数据','Analyze strain'))+' ↗'
  jump.href=space?'../tdi/':'../workspace.html#gw150914'
  switcher.textContent=tr('反转链路','Reverse links')+' ⇄'
  switcher.setAttribute('aria-pressed',String(back))
  slider.setAttribute('aria-label',space?tr('选择轨道日','Select orbital day'):tr('选择双站样点','Select strain sample'))
  if(!data){
   slider.disabled=switcher.disabled=true
   legend.textContent=failed?tr('数据未载入，点击查看来源','Data unavailable. View source'):tr('读取观测窗口…','Loading data…')
   return
  }
  const {time,traces}=data,i=+slider.value
  slider.disabled=switcher.disabled=false
  legend.textContent=space?tr('仿真星历 · 单位 s','Simulated ephemeris · s'):tr('GWOSC · 白化应变 · 同一 GPS 时刻','GWOSC · Whitened strain · Common GPS time')
  legend.title=space?tr('每日第 1536 秒接收，使用运动臂光行时','Moving arms, received 1,536 s into each day'):
    tr('相对于','Relative to')+' GPS '+data.epoch+tr('，两站均未平移或反相',' s. No shifts or sign changes')
  const ids=space?pairSets[Number(back)]:['H1','L1']
  jump.href=space?'../tdi/?day='+i:'../workspace.html?sample='+i+'#gw150914'
  const output=$('output'),read=$('.read31 span')
  output.value=space?tr('第 '+i+' 天','Day '+i):num(time[i],3)+' ms'
  read.replaceChildren(...ids.map((id,j)=>{
   const s=document.createElement('b')
   s.style.color=colours[j]
   s.textContent=(space?id[0]+'→'+id[1]:id)+' '+num(traces[id][i],space?4:2)+(space?'':' σ')
   return s
  }))
  slider.setAttribute('aria-valuetext',output.value+' '+[...read.children].map(b=>b.textContent).join(', '))
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const ratio=Math.min(2,devicePixelRatio),ctx=canvas.getContext('2d')
  canvas.width=Math.round(w*ratio);canvas.height=h*ratio;ctx.scale(ratio,ratio)
  const all=Object.values(traces).flat()
  const extent=Math.ceil(Math.max(...all.map(Math.abs)))
  const low=space?Math.floor(Math.min(...all)*100)/100:-extent,high=space?Math.ceil(Math.max(...all)*100)/100:extent
  const left=space?43:26,r=w-6,b=h-20
  const x=k=>left+k/(time.length-1)*(r-left),y=n=>6+(high-n)/(high-low)*(b-6)
  const line=(x1,y1,x2,y2,c)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.stroke()}
  ctx.font='11px system-ui';ctx.fillStyle='#8eacbf';ctx.textAlign='right'
  for(const n of [low,(low+high)/2,high]){
   line(left,y(n),r,y(n),'#294257');ctx.fillText(num(n,space?3:0),left-6,y(n)+4)
  }
  for(const n of space?[0,90,180,270,363]:[-200,-150,-100,-50,0,75]){
   const q=(n-time[0])/(time.at(-1)-time[0])*(r-left)+left
   line(q,6,q,b,'#22374b')
   ctx.textAlign=q>r-12?'right':'center';ctx.fillText(String(n).replace('-','−')+(q>r-12?(space?tr(' 天',' d'):' ms'):''),q,h-3)
  }
  ids.forEach((id,k)=>{
   ctx.beginPath()
   traces[id].forEach((v,j)=>ctx.lineTo(x(j),y(v)))
   ctx.strokeStyle=colours[k];ctx.lineWidth=space?1.7:1;ctx.globalAlpha=space?1:.84;ctx.stroke()
  })
  ctx.lineWidth=1;ctx.globalAlpha=1
  line(x(i),1,x(i),b,'#e7f6ff')
  ids.forEach((id,k)=>{
   ctx.beginPath();ctx.arc(x(i),y(traces[id][i]),3.6,0,Math.PI*2)
   ctx.fillStyle=colours[k];ctx.fill();ctx.strokeStyle='#041423';ctx.stroke()
  })
  slider.style.left=(left-8)+'px'
 }
 switcher.onclick=()=>{back=!back;render()}
 slider.oninput=render
 new ResizeObserver(render).observe(canvas)
 window.addEventListener('gw-language',render)
 render()
 return series(space).then(d=>{
  data=d;slider.max=d.time.length-1;slider.value=d.x0;render()
  el.dataset.ready='true'
 }).catch(()=>{failed=true;render()})
}
Promise.all([preview(at('delay31'),true),preview(at('strain31'),false)])
