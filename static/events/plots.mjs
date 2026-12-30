import {anchor,at,offset,freq,spectrogram,stepMS} from './model.mjs'

const transforms=new WeakMap(), backgrounds=new WeakMap()
const axis='#a7c1d3', grid='#203d52', paper='#06131f', white='#f6fbff'
const stops=[
 [-8,[6,19,31]],[0,[26,58,90]],[5,[36,110,138]],[9,[56,185,173]],
 [13,[255,190,101]],[16,[255,250,224]]
]
const clip=(x,a,b)=>Math.max(a,Math.min(b,x))
function color(z){
 z=clip(z,-8,16)
 let i=1
 while(stops[i][0]<z)i++
 const [l,a]=stops[i-1],[r,b]=stops[i]
 return a.map((q,k)=>Math.round(q+(b[k]-q)*(z-l)/(r-l)))
}
function powerImage(series){
 if(transforms.has(series))return transforms.get(series)
 const {frames,lo,hop}=spectrogram(series)
 const img=document.createElement('canvas')
 img.width=frames.length;img.height=freq.length
 const ctx=img.getContext('2d'), data=ctx.createImageData(img.width,img.height)
 for(let i=0;i<frames.length;i++){
   for(let k=0;k<freq.length;k++){
     data.data.set([...color(frames[i][k]),255],((img.height-1-k)*img.width+i)*4)
   }
 }
 ctx.putImageData(data,0,0)
 const record={img,lo,hop}
 transforms.set(series,record)
 return record
}
function path(c,x0,y0,x1,y1,ink,size=1){
 c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1)
 c.strokeStyle=ink;c.lineWidth=size;c.stroke()
}
function dot(c,x,y,ink){
 c.beginPath();c.arc(x,y,3.5,0,Math.PI*2);c.fillStyle=ink;c.fill()
 c.strokeStyle=white;c.lineWidth=1.2;c.stroke()
}
function label(c,s,x,y,align='left',ink=axis){
 c.fillStyle=ink;c.textAlign=align;c.fillText(String(s).replace(/^-/,'−'),x,y)
}
function cache(canvas,draw){
 const w=Math.round(canvas.clientWidth),h=Math.round(canvas.clientHeight)
 if(!w||!h)return
 const d=Math.min(3,devicePixelRatio||1)
 const bg=document.createElement('canvas')
 canvas.width=bg.width=Math.round(w*d)
 canvas.height=bg.height=Math.round(h*d)
 const c=bg.getContext('2d')
 c.scale(d,d);c.fillStyle=paper;c.fillRect(0,0,w,h)
 c.font='12px system-ui,sans-serif';c.textBaseline='middle'
 const narrow=w<370
 const left=narrow?37:43,right=w-(narrow?19:24)
 const content=draw({c,w,h,narrow,left,right})
 backgrounds.set(canvas,{bg,left,right,d,...content})
}
function trace(c,x,y,n,ink,size=1.35){
 c.beginPath()
 for(let i=0;i<n;i++){
   const a=x(i),b=y(i)
   if(i===0)c.moveTo(a,b)
   else c.lineTo(a,b)
 }
 c.strokeStyle=ink;c.lineWidth=size;c.stroke()
}
export function nearest(canvas,clientX){
 const {left,right}=backgrounds.get(canvas)
 return clip((clientX-canvas.getBoundingClientRect().left-left)/(right-left),0,1)
}
export function renderCursor(canvas,value){
 const saved=backgrounds.get(canvas)
 if(!saved)return
 const {bg,d,cursor}=saved
 const c=canvas.getContext('2d')
 c.drawImage(bg,0,0)
 c.save();c.scale(d,d);cursor(c,value);c.restore()
}
export function timePlot(canvas,p,interval,mode,limit,en){
 cache(canvas,({c,h,narrow,left,right})=>{
  const {event,series,ink}=p,[a,b]=interval
  const tx=t=>left+(right-left)*(t-a)/(b-a)
  const x=i=>tx(at(event,i-anchor))
  const top=27,base=Math.round(h*.44),top2=base+36,base2=h-45
  const y=v=>base-(v+limit)*(base-top)/(2*limit)
  const fy=f=>base2-(f-36)*(base2-top2)/312
  const dx=(b-a)>500?200:((b-a)>250||narrow?100:50)
  const ticks=[]
  for(let t=Math.ceil(a/dx)*dx;t<=b;t+=dx)ticks.push(t)
  const yTicks=[-limit,0,limit]
  if(limit>=4&&(base-top)>110)yTicks.push(-limit/2,limit/2)
  for(const v of yTicks){
   path(c,left,y(v),right,y(v),v===0?'#375870':grid)
   label(c,+v.toPrecision(3),left-6,y(v),'right')
  }
  label(c,mode==='white'?(en?'Whitened strain / σ':'白化应变 / σ'):(en?'Strain / 10⁻²¹':'应变 / 10⁻²¹'),left,13)
  label(c,'35–350 Hz',right,13,'right')
  label(c,en?'Whitened STFT / Hz':'白化时频图 / Hz',left,base+19)
  label(c,'62.5 ms',right,base+19,'right')
  const {img,lo,hop}=powerImage(series)
  // Each pixel is centred on the physical time and frequency of one tile.
  const sx=((a-offset(event))/stepMS-lo)/hop+.5
  const sw=(b-a)/(stepMS*hop)
  c.imageSmoothingEnabled=false
  c.drawImage(img,sx,0,sw,img.height,left,top2,right-left,base2-top2)
  for(const f of [50,100,200,300]){
    path(c,left,fy(f),right,fy(f),'#8eabc742')
    label(c,f,left-6,fy(f),'right')
  }
  for(const t of ticks){
    const u=tx(t)
    path(c,u,top,u,base,grid)
    path(c,u,top2,u,base2,'#8eabc738')
    label(c,t,u,base2+17,'center')
  }
  label(c,'Δt / ms',(left+right)/2,h-10,'center')
  c.save()
  c.beginPath();c.rect(left,top,right-left,base-top);c.clip()
  for(const i of [0,1]){
   c.globalAlpha=i?1:.12
   trace(c,x,j=>y(series[mode][j]),series[mode].length,ink,i?1.25:4)
  }
  c.restore()
  return {cursor(ctx,k){
    const u=clip(x(k+anchor),left,right)
    path(ctx,u,top,u,base,white,1.1)
    path(ctx,u,top2,u,base2,white,1.1)
    dot(ctx,u,y(series[mode][k+anchor]),ink)
  }}
 })
}
export function noisePlot(canvas,pair){
 cache(canvas,({c,h,narrow,left,right})=>{
  const top=13,base=h-29
  const asd=pair.map(({series})=>series.psd.map(Math.sqrt))
  const low=Math.floor(Math.log10(Math.min(...asd.flat())))
  const high=Math.ceil(Math.log10(Math.max(...asd.flat())))
  const y=v=>base-(Math.log10(v)-low)*(base-top)/(high-low)
  const x=i=>left+(right-left)*i/630
  const superDigit='⁰¹²³⁴⁵⁶⁷⁸⁹'
  for(let p=low;p<=high;p++){
    const u=y(10**p)
    path(c,left,u,right,u,grid)
    label(c,'10⁻'+String(-p).split('').map(d=>superDigit[d]).join(''),left-4,u,'right')
  }
  const fr=narrow?[50,150,250,350]:[50,100,150,200,250,300,350]
  for(const f of fr){
    const u=x(2*(f-35))
    path(c,u,top,u,base,grid)
    label(c,f===350?f+' Hz':f,u,base+17,f===350?'right':'center')
  }
  pair.forEach((p,i)=>{
    if(i)c.setLineDash([6,2])
    trace(c,x,j=>y(asd[i][j]),631,p.ink,1.4)
  })
  c.setLineDash([])
  return {cursor(ctx,i){
    path(ctx,x(i),top,x(i),base,white,1.1)
    pair.forEach((p,j)=>dot(ctx,x(i),y(asd[j][i]),p.ink))
  }}
 })
}
