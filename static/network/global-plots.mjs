import {frequencies,baseASD,multiplier} from './global-model.mjs'

const {min,max,floor,ceil,round,log10,PI,sqrt}=Math
const pale='#aec9dc',blue='#93b5ff',gold='#ffd089',cyan='#75eddf',pink='#efabff'
const grid='rgba(163,205,229,.18)'
function frame(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=min(window.devicePixelRatio||1,2)
 canvas.width=round(d*w);canvas.height=round(d*h)
 const ctx=canvas.getContext('2d')
 ctx.scale(d,d)
 const size=w<460?11:12
 const label=(text,x,y,c=pale,align='left',strong=false)=>{
  ctx.font=(strong?'600 ':'')+size+'px system-ui,sans-serif'
  ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(text,x,y)
 }
 const line=(x,y,X,Y,c=grid,width=1)=>{
  ctx.beginPath();ctx.lineWidth=width;ctx.strokeStyle=c;ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()
 }
 const curve=(points,c,width=1.6,fill)=>{
  ctx.beginPath();ctx.moveTo(...points[0])
  for(let j=1;j<points.length;j++)ctx.lineTo(...points[j])
  ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
  if(fill){
   const [bottom,gradient]=fill
   ctx.lineTo(points.at(-1)[0],bottom);ctx.lineTo(points[0][0],bottom)
   ctx.fillStyle=gradient;ctx.fill()
  }
 }
 const point=(x,y,color,r=3.3,bg='#071827')=>{
  ctx.beginPath();ctx.arc(x,y,r,0,2*PI)
  ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke()
 }
 return {w,h,ctx,label,line,curve,point}
}
const labelFor=i=>(1e3*frequencies[i]).toFixed(1)
function bounds(w,h,T,n){
 const left=w<470?52:78,right=w-12,top=13,row=(h-top-42)/4
 const edge=(n-1)*.25/T*1e6
 return {left,right,top,row,edge,x:f=>left+.5*(1+f/edge)*(right-left)}
}
export function pick(canvas,run,event){
 const b=canvas.getBoundingClientRect(),n=run.frames[0].bands[0].scores.length
 const {left,right,top,row}=bounds(b.width,b.height,run.T,n)
 return [max(0,min(3,floor((event.clientY-b.top-top)/row))),
         max(0,min(n-1,round((event.clientX-b.left-left)*(n-1)/(right-left))))]
}
export function drawSearch(canvas,run,step,focus,k,reveal,en){
 const {ctx,w,h,label,line,curve,point}=frame(canvas)
 const bands=run.frames[step].bands,initial=run.frames[0].bands
 const all=run.frames.flatMap(f=>f.bands.map(r=>max(r.peak?.snr||0,...r.scores)))
 const peak=max(10,5*ceil(max(...all,run.threshold)/5))
 const n=bands[0].scores.length
 const {left,right,top,row,edge,x}=bounds(w,h,run.T,n)
 const bin=i=>x((i-(n-1)/2)*.5/run.T*1e6)
 const axis=[-edge,-.5,0,.5,edge]
 ctx.fillStyle='#0b293a';ctx.fillRect(0,top+focus*row,w,row)
 for(let i=0;i<4;i++){
  const a=top+i*row,b=a+row-6,q=a+9
  const y=z=>b-(b-q)*z/peak
  label(labelFor(i),3,a+row*.41,i===focus?cyan:pale,'left',true)
  label('mHz',3,a+row*.41+16,pale)
  for(const tick of [0,peak/2,peak]){
   line(left,y(tick),right,y(tick))
   if(w>410||tick!==peak/2)label(tick,left-6,y(tick),pale,'right')
  }
  for(const tick of axis)line(x(tick),q,x(tick),b)
  const grad=ctx.createLinearGradient(0,q,0,b)
  grad.addColorStop(0,'rgba(117,237,223,.54)');grad.addColorStop(1,'rgba(117,237,223,.05)')
  const before=ctx.createLinearGradient(0,q,0,b)
  before.addColorStop(0,'rgba(76,136,241,.39)');before.addColorStop(1,'rgba(76,136,241,.03)')
  curve(Array.from(initial[i].scores,(value,j)=>[bin(j),y(value)]),blue,1.2,[b,before])
  curve(Array.from(bands[i].scores,(value,j)=>[bin(j),y(value)]),cyan,i===focus?1.8:1.45,[b,grad])
  ctx.setLineDash([4,4]);line(left,y(run.threshold),right,y(run.threshold),gold);ctx.setLineDash([])
  const refined=bands[i].peak
  if(refined)point(x(refined.f/run.T*1e6),y(refined.snr),gold,3.7)
  if(reveal)for(const source of run.truth[i]){
   const sx=x(source.f/run.T*1e6)
   ctx.save();ctx.translate(sx,q+3);ctx.rotate(PI/4);ctx.fillStyle=pink;ctx.fillRect(-3,-3,6,6);ctx.restore()
  }
  for(const fit of bands[i].components){
   const sx=x(fit.f/run.T*1e6)
   line(sx,b,sx,b-7,cyan,2)
  }
  if(i===focus){
   line(bin(k),q,bin(k),b,'rgba(240,251,255,.56)')
   point(bin(k),y(bands[i].scores[k]),cyan,3.6)
  }
 }
 for(const tick of axis){
  const text=Number(tick.toFixed(2)).toString().replace('-','−')
  label(text,x(tick),h-29,pale,tick===edge?'right':'center')
 }
 label(en?'Offset from carrier (μHz)':'相对各载频的频率偏移（μHz）',(right+left)/2,h-10,pale,'center')
}
const superscript=n=>[...String(n)].map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')
const dense=Array.from({length:129},(_,i)=>.0018+.0018*i/128)
const reference=dense.map(f=>baseASD(f))
export function drawPower(canvas,run,step,focus,reveal,input,en){
 const {ctx,w,h,label,line,curve,point}=frame(canvas)
 const {scales,beta,A,raw}=run.frames[step].spectrum
 const profile=frequencies.map(f=>baseASD(f))
 const current=raw.map((z,i)=>sqrt(z)*profile[i])
 const modeled=scales.map((z,i)=>sqrt(z)*profile[i])
 const injected=reveal?dense.map((f,i)=>sqrt(multiplier(f,input.background,input.tilt))*reference[i]):[]
 const values=[...current,...modeled,...reference,...injected].filter(q=>q>0)
 const high=ceil(log10(max(...values))+.12),low=floor(log10(min(...values))-.1)
 const left=49,right=w-16,top=27,bottom=h-24
 const x=f=>left+(right-left)*(f-.0018)/.0018
 const y=v=>v?bottom-(bottom-top)*(log10(v)-low)/(high-low):bottom
 label(en?'Equivalent strain ASD · Hz⁻¹ᐟ²':'等效应变幅度谱密度 · Hz⁻¹ᐟ²',0,10)
 const dx=x(frequencies[focus])
 ctx.fillStyle='#0b293a';ctx.fillRect(dx-6,top,12,bottom-top)
 for(let j=low;j<=high;j+=max(1,ceil((high-low)/4))){
  const yy=y(10**j)
  label('10'+superscript(j),left-6,yy,pale,'right')
  line(left,yy,right,yy)
 }
 frequencies.forEach((f,i)=>{
  line(x(f),top,x(f),bottom)
  label(labelFor(i),x(f),h-9,i===focus?cyan:pale,'center')
 })
 label('mHz',1,h-9,pale)
 ctx.setLineDash([4,4])
 curve(dense.map((f,i)=>[x(f),y(reference[i])]),blue,1.25)
 ctx.setLineDash([])
 if(A>0)curve(dense.map((f,i)=>[x(f),y(sqrt(multiplier(f,A,beta))*reference[i])]),cyan,2)
 if(reveal&&input.background>0){
  ctx.setLineDash([3,4])
  curve(dense.map((f,i)=>[x(f),y(injected[i])]),pink,1.7)
  ctx.setLineDash([])
 }
 frequencies.forEach((f,i)=>{
  if(modeled[i])point(x(f),y(modeled[i]),cyan,3,cyan)
  else label('0',x(f)+3,bottom-7,cyan)
  if(current[i])point(x(f),y(current[i]),gold,i===focus?5.2:4.3,'transparent')
  else label('0',x(f)-4,bottom-7,gold,'right')
 })
}
