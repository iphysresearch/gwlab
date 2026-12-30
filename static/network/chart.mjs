import {IDS,DAY,YEAR} from './model.mjs'
import {bounds,cursorIndex} from './analysis.mjs'
export const colors={taiji:'#58e2dc',lisa:'#ffbb69',tianqin:'#b29bff'}
export const sci=(v,d=2)=>v===0?'0':v.toExponential(d).replace('e-','e−').replace(/^-/,'−')
const peak=values=>values.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
function power(n){return String(n).split('').map(s=>s==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[+s]).join('')}
export function plot(canvas,state,frame,en,point,origin){
 const {channel,mode,selected,norm,t}=state,{x,data}=frame
 const annual=mode==='year',scan=mode==='scan',trace=mode==='trace'
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1)
 if(!w||!h)return
 const g=canvas.getContext('2d')
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 g.setTransform(dpr,0,0,dpr,0,0)
 g.clearRect(0,0,w,h)
 const l=w<500?48:68,r=w-14,top=trace?123:32,b=h-38
 const n=x.length,dx=(r-l)/(n-1)
 const j=cursorIndex(state,x)
 const ratio=scan?Math.log10(state.s.frequency/x[0])/3:(t-x[0])/(x[n-1]-x[0])
 const cx=l+(r-l)*bounds(ratio,0,1)
 const peaks=IDS.map(id=>peak(data[id][channel]))
 const max=Math.max(...peaks)||1
 const order=Math.floor(Math.log10(max))
 const units=10**order
 const cap=norm?1:Math.ceil(max/units*2)*units/2
 const scale=id=>norm?(peaks[IDS.indexOf(id)]||1):cap
 const y=(id,v)=>trace?(b+top)/2-(b-top)*.464*v/scale(id):b-(b-top)*.962*v/scale(id)
 const label=(str,xx,yy,align='center',color='#97b5c9')=>{
   g.fillStyle=color;g.textAlign=align;g.fillText(str,xx,yy)
 }
 function line(xx,yy,xx1,yy1,tone='#1d374b'){
   g.strokeStyle=tone;g.lineWidth=1;g.beginPath();g.moveTo(xx,yy);g.lineTo(xx1,yy1);g.stroke()
 }
 const size=w<550?10.5:12
 g.font=size+'px system-ui,sans-serif'
 const ord=norm?(en?'Normalized':'归一化'):(trace?'Δν/ν':'|Δν/ν|ₘₐₓ')+'   ×10'+power(order)
 if(trace){
   // Independent input scale. Keep the input at the heliocentre and
   // the three readouts on the same abscissa; never fit phase or time.
   const mid=55,scale=28/state.s.amplitude
   const plus='#e2edf7',cross='#90aeca'
   label(en?'At Sun':'日心入射',l,15,'left','#c7dbec')
   label('h₊  '+sci(origin.plus),r-(w<500?95:130),15,'right',plus)
   label('h×  '+sci(origin.cross),r,15,'right',cross)
   label('+h₀',l-7,mid-24,'right');label('−h₀',l-7,mid+4+28,'right')
   line(l,mid,r,mid,'#324b5f')
   for(const [k,color] of [['plus',plus],['cross',cross]]){
     g.setLineDash(k==='cross'?[4,3]:[])
     g.strokeStyle=color;g.lineWidth=1.3;g.beginPath()
     for(let i=0;i<n;i++){
       const xx=l+i*dx,yy=mid-data.taiji[k][i]*scale
       i===0?g.moveTo(xx,yy):g.lineTo(xx,yy)
     }
     g.stroke()
     g.fillStyle=color;g.beginPath();g.arc(cx,mid-origin[k]*scale,3,0,Math.PI*2);g.fill()
   }
   g.setLineDash([]);line(cx,mid-32,cx,mid+32,'#e2f4ff')
 }
 label(ord,l,top-17,'left','#b3cfe1')
 const axis=scan?(en?'Frequency / mHz':'频率 / mHz'):annual?(en?'Simulation day':'模拟日'):(en?'Seconds from window start':'距窗口起点 / s')
 label(axis,r,top-17,'right')
 for(let u=trace?-2:0;u<= (trace?2:4);u++){
   const fraction=u/(trace?2:4),yy=trace?(b+top)/2-fraction*(b-top)*.464:b-fraction*(b-top)*.962
   line(l,yy,r,yy,u===0?'#406078':undefined)
   label(String(+(fraction*(norm?1:cap/units)).toFixed(3)).replace('-','−'),l-7,yy+4,'right')
 }
 const ticks=scan?[.1,.2,.5,1,2,5,10,20,50,100]:annual?[0,60,120,180,240,300,365.25]:
  Array.from({length:w<500?5:9},(_,i)=>i*(x.at(-1)-x[0])/(w<500?4:8))
 ticks.forEach((value,i)=>{
   if(w<500&&((annual&&i%2)||(scan&&i%3)))return
   const xx=l+(r-l)*(scan?Math.log10(value*10)/3:annual?value*DAY/YEAR:value/(x.at(-1)-x[0]))
   line(xx,top,xx,b)
   label(String(+value.toFixed(1)),xx,b+19,i===0?'left':i===ticks.length-1?'right':'center')
 })
 g.save();g.beginPath();g.rect(l-1,top-1,r-l+2,b-top+2);g.clip()
 const ordered=[...IDS.filter(id=>id!==selected),selected]
 for(const id of ordered){
   const series=data[id][channel]
   g.strokeStyle=colors[id];g.lineWidth=id===selected?1.9:1.45;g.globalAlpha=id===selected?1:.89
   g.lineJoin='round';g.beginPath()
   for(let i=0;i<n;i++){
     const px=l+i*dx,py=y(id,series[i])
     if(i===0)g.moveTo(px,py);else g.lineTo(px,py)
   }
   g.stroke()
 }
 g.restore()
 line(cx,top-4,cx,b+4,'#e2f4ff')
 for(const id of ordered){
   g.fillStyle=colors[id];g.strokeStyle='#06131f';g.lineWidth=1.5
   g.beginPath();g.arc(cx,y(id,point[id]),4,0,Math.PI*2);g.fill();g.stroke()
 }
 canvas.dataset.left=l;canvas.dataset.right=r;canvas.dataset.index=j
 canvas.dataset.mode=mode;canvas.dataset.samples=n;canvas.dataset.epoch=t
 canvas.setAttribute('aria-valuemin',0);canvas.setAttribute('aria-valuemax',n-1)
 canvas.setAttribute('aria-valuenow',j)
}
export function gestures(canvas,move){
 let pointer=null,origin=null
 function locate(e){
   const {left,right}=canvas.dataset
   if(!right)return
   const x=e.clientX-canvas.getBoundingClientRect().left
   move(bounds((x-left)/(right-left),0,1),0)
 }
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary)return
   pointer=e.pointerId;origin=[e.clientX,e.clientY];canvas.setPointerCapture(pointer)
   if(e.pointerType!=='touch')locate(e)
 })
 canvas.addEventListener('pointermove',e=>{
   if(e.pointerId!==pointer)return
   if(e.pointerType==='touch'&&Math.abs(origin[0]-e.clientX)<Math.abs(origin[1]-e.clientY))return
   locate(e)
 })
 canvas.addEventListener('pointerup',e=>{if(e.pointerId===pointer){locate(e);pointer=null}})
 canvas.addEventListener('lostpointercapture',()=>pointer=null)
 canvas.addEventListener('keydown',e=>{
   if(e.key==='Home'||e.key==='End')move(e.key==='Home'?0:1,0)
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight')move(null,(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
   else return
   e.preventDefault()
 })
}
