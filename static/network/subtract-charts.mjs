// All spectra use the same (fixed) frequency and SNR range to make rounds comparable.
const aqua='#83ece2',gold='#ffc984',quiet='#a9c4d6',lavender='#a7b4eb'
const palette=[[11,32,54],[32,83,129],[90,185,203],[255,247,170],[239,117,82]]
const ramp=Array.from({length:256},(_,i)=>{
 const k=i/255*4,j=Math.min(3,Math.floor(k)),t=k-j
 return 'rgb('+palette[j].map((a,l)=>Math.round(a*(1-t)+palette[j+1][l]*t)).join(',')+')'
})
const clamp=(x,l,r)=>Math.min(r,Math.max(l,x))
function start(canvas){
 const ratio=Math.min(window.devicePixelRatio||1,2),w=canvas.clientWidth,h=canvas.clientHeight
 if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio)
 if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio)
 const ctx=canvas.getContext('2d')
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.clearRect(0,0,w,h)
 ctx.font='12px system-ui, sans-serif';ctx.textBaseline='middle'
 const label=(text,x,y,color=quiet,align='center')=>{
  ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y)
 }
 const line=(u,v,x,y,color,width=1,dash=[])=>{
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash)
  ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([])
 }
 const left=34,right=w-16
 const X=offset=>left+(right-left)*(offset+1.5)/3
 const ticks=w<440?[-1.5,-.75,0,.75,1.5]:[-1.5,-1,-.5,0,.5,1,1.5]
 return {ctx,w,h,line,label,left,right,X,ticks}
}
export function pointer(canvas,event){
 const rect=canvas.getBoundingClientRect()
 return {offset:3*clamp((event.clientX-rect.left-34)/(rect.width-50),0,1)-1.5,
         row:clamp((event.clientY-rect.top-9)/(rect.height-31),0,.999999)}
}
export const offset=(data,b)=>b/data.T*1e6
export function nearest(data,cursor){
 return Math.round((cursor+1.5)/3*(data.grid.length-1))
}
export function probe(data,step,cursor){
 const frame=data.frames[step],q=offset(data,frame.pick.bin)
 if(Math.abs(cursor-q)<1e-10)return {x:q,score:frame.pick.score}
 const j=nearest(data,cursor)
 return {x:offset(data,data.grid[j]),score:frame.scores[j]}
}
export function drawSpectrum(canvas,data,step,cursor,show,tr){
 const {ctx,h,left,right,X,label,line,ticks}=start(canvas)
 const {frames,cfg,grid}=data,frame=frames[step],top=30,bottom=h-28
 const stride=Math.max(1,Math.ceil(Math.max(cfg.threshold,...frames.map(f=>f.pick.score))/5))
 const ymax=stride*5
 const Y=score=>bottom-(bottom-top)*score/ymax
 for(const q of ticks){
  line(X(q),top,X(q),bottom,'#173648')
  label(q,X(q),bottom+15)
 }
 for(let k=0;k<=5;k++){
  const y=Y(k*stride)
  line(left,y,right,y,'#203b4c')
  label(k*stride,left-10,y,quiet,'right')
 }
 label('SNR',left-4,13,quiet,'right')
 const shade=ctx.createLinearGradient(0,top,0,bottom)
 shade.addColorStop(0,'rgba(44,218,198,.56)');shade.addColorStop(1,'rgba(44,218,198,.05)')
 const path=(scores,color,fill)=>{
  ctx.beginPath()
  for(let j=0;j<scores.length;j++){
   const x=X(offset(data,grid[j])),y=Y(scores[j])
   if(j===0)ctx.moveTo(x,y)
   else ctx.lineTo(x,y)
  }
  ctx.lineWidth=fill?1.7:1.3;ctx.strokeStyle=color;ctx.stroke()
  if(fill){
   ctx.lineTo(right,bottom);ctx.lineTo(left,bottom);ctx.closePath()
   ctx.fillStyle=shade;ctx.fill()
  }
 }
 path(frames[0].scores,lavender,false);path(frame.scores,aqua,true)
 const y=Y(cfg.threshold)
 line(left,y,right,y,gold,1.2,[5,4])
 if(show){
  for(const s of data.truth){
   const x=X(offset(data,s.bin))
   ctx.fillStyle=gold;ctx.beginPath()
   ctx.moveTo(x-4,top-11);ctx.lineTo(x+4,top-11);ctx.lineTo(x,top-5);ctx.fill()
  }
  if(canvas.clientWidth>490)label(tr('▼ 注入','▼ Injected'),right,14,gold,'right')
 }
 const point=probe(data,step,cursor),x=X(point.x),r=Y(point.score)
 line(x,top,x,bottom,'#b5fff5a6',1,[2,3])
 ctx.beginPath();ctx.arc(x,r,4,0,Math.PI*2)
 ctx.fillStyle=aqua;ctx.fill();ctx.strokeStyle='#092737';ctx.lineWidth=1.2;ctx.stroke()
 const txt=point.score.toFixed(2),tx=clamp(x+25,left+23,right-23),ty=clamp(r-14,top+8,bottom-9)
 ctx.fillStyle='#0e3746';ctx.fillRect(tx-20,ty-10,40,20)
 label(txt,tx,ty,'#d1fdf7')
}
export function drawHistory(canvas,data,step,cursor){
 const {ctx,h,left,right,X,line,label,ticks}=start(canvas)
 const {frames}=data,top=9,bottom=h-22,dy=(bottom-top)/frames.length
 const high=Math.max(1,...frames.map(f=>f.pick.score))
 // Interpolate the sampled spectrum and apply a square-root colour scale.
 const cols=right-left
 if(cols<1)return high
 for(const [i,f] of frames.entries()){
  const y=top+i*dy,values=f.scores
  label(i,left-10,y+dy/2,i===step?aqua:quiet,'right')
  for(let x=0;x<cols;x++){
   const z=(values.length-1)*x/(cols-1),u=Math.floor(z),v=Math.min(u+1,values.length-1)
   const intensity=(values[u]*(1-z+u)+values[v]*(z-u))/high
   ctx.fillStyle=ramp[clamp(Math.round(255*Math.sqrt(intensity)),0,255)]
   ctx.fillRect(left+x,y,1.03,dy-.6)
  }
 }
 ctx.strokeStyle=aqua;ctx.lineWidth=1.3;ctx.strokeRect(left-.7,top+dy*step-.3,cols+1.4,dy)
 for(const q of ticks)label(q,X(q),h-9)
 const x=X(cursor)
 line(x,top,x,bottom,'#eafffdce',1,[3,3])
 return high
}

export function drawPeak(canvas,data,step){
 const {ctx,w,h,line,label}=start(canvas)
 const high=Math.max(data.cfg.threshold,...data.frames.map(f=>f.pick.score))
 const n=data.frames.length,span=w/n,baseline=h-17
 const Y=score=>baseline-score/high*(baseline-6)
 for(const [i,f] of data.frames.entries()){
  const x=span*(i+.5),y=Y(f.pick.score),width=Math.min(span*.7,60)
  ctx.fillStyle=i===step?aqua:i>step?'#285074':'#5187ad'
  ctx.fillRect(x-width/2,y,width,baseline-y)
  label(i,x,h-7,i===step?aqua:quiet)
 }
 const cut=Y(data.cfg.threshold)
 line(0,cut,w,cut,gold,1,[4,3])
}
