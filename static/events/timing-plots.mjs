// Plotting never edits stored samples. The optional shift only changes B's lookup.
import {anchor,at,stepMS} from './model.mjs'
const fg='#d6e8f4',muted='#96b4c9',grid='#203c52',cyan='#52e0dc',gold='#ffbe72'
const fixed=t=>t.toFixed(0).replace('-','−')
function axis(el,lo,hi,toLabel,spacing,cursor){
 const {width:w,height:h}=el.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,2)
 const ctx=el.getContext('2d')
 el.width=Math.round(w*scale);el.height=Math.round(h*scale)
 ctx.scale(scale,scale)
 const l=39,r=w-18,t=9,b=h-22
 const x=i=>l+(i-lo)*(r-l)/(hi-lo)
 const text=(s,px,py,color=muted,align='center')=>{
   ctx.font='12px system-ui';ctx.textAlign=align;ctx.fillStyle=color;ctx.textBaseline='middle'
   ctx.fillText(s,px,py)
 }
 const line=(ax,ay,bx,by,color=grid,width=1)=>{
   ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by)
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 const dot=(i,y,color)=>{
   ctx.beginPath();ctx.arc(x(i),y,3.9,0,2*Math.PI);ctx.fillStyle=color;ctx.fill()
   ctx.strokeStyle='#041019';ctx.lineWidth=1.2;ctx.stroke()
 }
 const curve=(f,color,width=1.6)=>{
   ctx.beginPath()
   for(let i=lo;i<=hi;i++)ctx.lineTo(x(i),f(i))
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()
 }
 ctx.fillStyle='#071826';ctx.fillRect(0,0,w,h)
 const step=spacing.find(d=>d*(r-l)/(toLabel(hi)-toLabel(lo))>=43)||spacing.at(-1)
 for(let v=Math.ceil(toLabel(lo)/step)*step;v<=toLabel(hi);v+=step){
   const px=x(lo+(v-toLabel(lo))/stepMS)
   line(px,t,px,b,v===0?'#49647a':grid)
   text(fixed(v),px,b+12)
 }
 text('ms',3,b+12,muted,'left')
 const marker=()=>line(x(cursor),t,x(cursor),b,fg,1.2)
 el.setAttribute('aria-valuemin',lo)
 el.setAttribute('aria-valuemax',hi)
 el.setAttribute('aria-valuenow',cursor)
 el.sampleAt=px=>Math.round(lo+(hi-lo)*(px-l)/(r-l))
 return {b,t,l,r,text,line,dot,curve,marker,ctx,x}
}
export function tracePlot(el,event,n,k,channels,overlay){
 const lo=-n/2,hi=n/2-1
 const {b,t,l,r,text,line,dot,curve,marker}=axis(el,lo,hi,i=>at(event,i),[5,10,20,25,50,100],k)
 const h=(b-t)/(overlay?1:channels.length)
 let limit=1
 for(const {signal} of channels){
   for(let i=lo;i<=hi;i++)limit=Math.max(limit,Math.abs(signal(i)))
 }
 const tick=Math.ceil(limit/2),gain=(h*.46)/Math.max(2*tick,limit)
 const center=j=>t+(overlay ? .5 : j+.5)*h
 for(let j=0;j<(overlay?1:channels.length);j++){
   const mid=center(j)
   if(j)line(l,mid-h/2,r,mid-h/2)
   for(const v of [-tick,0,tick]){
     line(l,mid-v*gain,r,mid-v*gain,v===0?'#3b5265':'#122b3f')
     text(fixed(v),l-7,mid-v*gain,muted,'right')
   }
 }
 marker()
 channels.forEach(({color,signal,id},j)=>{
   const y=i=>center(j)-signal(i)*gain
   curve(y,color,overlay?1.45:1.65)
   dot(k,y(k),color)
   if(!overlay)text(id,l+6,center(j)-h*.39,color,'left')
 })
}
export function lagPlot(el,row,trial){
 const {bound,r,bg,peak}=row
 const {b,t,l,r:right,text,line,curve,dot,marker,ctx,x}=axis(el,-bound,bound,i=>i*stepMS,[1,2,5,10,20],trial)
 const lim=Math.max(.4,Math.ceil(Math.max(...r.map(Math.abs),...bg.high,...bg.low.map(Math.abs))/.2)*.2)
 const y=v=>(t+b)/2-v*(b-t)/2/lim
 for(let j=-2;j<=2;j++){
   const v=j*lim/2
   line(l,y(v),right,y(v),j===0?'#4e6b7f':grid)
   text(v.toFixed(1).replace('-','−'),l-5,y(v),muted,'right')
 }
 ctx.beginPath()
 for(let i=-bound;i<=bound;i++)ctx.lineTo(x(i),y(bg.high[i+bound]))
 for(let i=bound;i>=-bound;i--)ctx.lineTo(x(i),y(bg.low[i+bound]))
 ctx.closePath();ctx.fillStyle='#385472a5';ctx.fill()
 curve(i=>y(r[i+bound]),cyan,2)
 marker()
 dot(peak,y(r[peak+bound]),gold)
 if(trial!==peak)dot(trial,y(r[trial+bound]),fg)
}
export function cursor(canvas,set,save){
 function move(e){if(canvas.sampleAt)set(canvas.sampleAt(e.clientX-canvas.getBoundingClientRect().left))}
 canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   move(e)
 }
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))move(e)}
 canvas.onlostpointercapture=save
 canvas.onkeydown=e=>{
   const read=k=>Number(canvas.getAttribute('aria-value'+k)),n=read('now'),d=e.shiftKey?10:1
   const next={Home:read('min'),End:read('max'),ArrowRight:n+d,ArrowUp:n+d,ArrowLeft:n-d,ArrowDown:n-d}[e.key]
   if(next!==undefined){e.preventDefault();set(next);save()}
 }
}
