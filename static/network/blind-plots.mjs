import {W,H} from './blind-model.mjs'
const {PI,sin,cos,asin,min,max,sqrt,floor,round}=Math,tau=2*PI
const cyan='#83ece2',gold='#ffc984',pale='#afcce0',purple='#efb2ff',blue='#8baeff'
const ramp=[[16,36,66],[40,77,135],[30,167,181],[140,242,206],[255,229,150],[255,116,77]]
const grid='rgba(174,208,240,.21)'
function frame(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=min(devicePixelRatio||1,2)
 canvas.width=round(w*d);canvas.height=round(h*d)
 const g=canvas.getContext('2d')
 g.scale(d,d);g.textBaseline='middle';g.font=(w<450?11:12)+'px system-ui,sans-serif'
 return {w,h,g}
}
function line(g,color,x,y,a,b,size=1){
 g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=color;g.lineWidth=size;g.stroke()
}
function label(g,s,x,y,align='center',c=pale){
 g.fillStyle=c;g.textAlign=align;g.fillText(s,x,y)
}
function angle(b){
 let t=b
 if(Math.abs(b)>=PI/2)return b
 for(let i=0;i<9;i++)t-=(2*t+sin(2*t)-PI*sin(b))/(2+2*cos(2*t))
 return t
}
function direction(x,y){
 if(x*x+y*y>1)return null
 const t=asin(y)
 return {l:PI*(1-x/max(1e-12,cos(t))),b:asin((2*t+sin(2*t))/PI)}
}
function projection(w,h){
 const rx=min((w-40)/2,h-31),ry=rx/2
 const o=w/2,p=h/2+4
 return {o,p,rx,ry,at:(l,b)=>[o+rx*(1-l/PI)*cos(angle(b)),p-ry*sin(angle(b))]}
}
export function cell(canvas,x,y){
 const {o,p,rx,ry}=projection(canvas.clientWidth,canvas.clientHeight)
 const d=direction((x-o)/rx,(p-y)/ry)
 return d?min(W-1,max(0,floor(W*d.l/tau)))+W*min(H-1,max(0,floor(H*(d.b/PI+.5)))):null
}
function value(a,l,b){
 const x=W*l/tau-.5,y=max(0,min(H-1,H*(b/PI+.5)-.5)),i=floor(x),j=floor(y)
 const t=x-i,s=y-j,k=(i+W)%W,v=(k+1)%W
 const row=n=>(1-t)*a[n*W+k]+t*a[n*W+v]
 return (1-s)*row(j)+s*row(min(j+1,H-1))
}
// Analytic inverse Mollweide projection. Interpolation is only for display.
export function chartSky(canvas,fit,truth,selected){
 const {g,w,h}=frame(canvas)
 if(w<100)return
 const {o,p,rx,ry,at}=projection(w,h)
 const raw=document.createElement('canvas')
 const m=raw.width=840,n=raw.height=m/2,ctx=raw.getContext('2d'),im=ctx.createImageData(m,n)
 for(let j=0;j<n;j++)for(let i=0;i<m;i++){
  const d=direction((i+.5)*2/m-1,1-2*(j+.5)/n)
  if(!d)continue
  const s=min(5,5*value(fit.sky,d.l,d.b)/(fit.best||1)),k=min(4,floor(s)),a=s-k,y=(j*m+i)*4
  for(let z=0;z<3;z++)im.data[y+z]=(1-a)*ramp[k][z]+a*ramp[k+1][z]
  im.data[y+3]=255
 }
 ctx.putImageData(im,0,0)
 g.drawImage(raw,o-rx,p-ry,2*rx,2*ry)
 g.beginPath();g.ellipse(o,p,rx,ry,0,0,tau);g.strokeStyle='#598099';g.stroke()
 for(const b of [-60,-30,0,30,60]){
  const t=angle(b*PI/180),y=p-ry*sin(t),d=rx*cos(t)
  line(g,grid,o-d,y,o+d,y)
  if(b&&w>=480)label(g,(b>0?'+':'')+b+'°',o-d-5,y,'right')
 }
 for(let l=30;l<360;l+=30){
  const width=rx*(1-l/180)
  g.beginPath()
  for(let j=-90;j<=90;j++){
   const t=j*PI/180
   g.lineTo(o+width*cos(t),p-ry*sin(t))
  }
  g.strokeStyle=grid;g.stroke()
  if(l%90===0&&w>=420)label(g,l+'°',o+width,p+12,'center','#daedfa')
 }
 label(g,'0°',o+rx+4,p,'left')
 label(g,'+90°',o,p-ry-9)
 if(h>200)label(g,'−90°',o,p+ry+9)
 for(const s of truth||[]){
  const [x,y]=at(s.l,s.b)
  g.save();g.translate(x,y);g.rotate(PI/4)
  g.lineWidth=3;g.strokeStyle='#151833';g.strokeRect(-6,-6,12,12)
  g.lineWidth=1.5;g.strokeStyle=purple;g.strokeRect(-6,-6,12,12);g.restore()
 }
 for(const [i,s] of fit.components.entries()){
  const [x,y]=at(s.l,s.b)
  g.beginPath();g.arc(x,y,4,0,tau);g.fillStyle=cyan;g.fill();g.strokeStyle='#06131f';g.stroke()
  if(i===selected){g.beginPath();g.arc(x,y,12,0,tau);g.strokeStyle=cyan;g.stroke()}
  const z=y+(y<p?17:-17)
  g.fillStyle='#071827';g.fillRect(x-7,z-7,14,14);label(g,String(i+1),x,z,'center',cyan)
 }
 if(fit.peak){
  const [x,y]=at(fit.peak.l,fit.peak.b)
  for(const [c,r] of [['#151833',4],[gold,2]]){
   line(g,c,x-10,y,x+10,y,r);line(g,c,x,y-10,x,y+10,r)
  }
 }
}
export function chartSpectrum(canvas,run,stage,en){
 const {w,h,g}=frame(canvas)
 if(w<100)return
 const fit=run.frames[stage],lo=30,hi=w-16,t=12,b=h-36,bound=run.bound
 const top=Math.ceil(max(run.config.threshold,...run.frames.map(f=>f.best))/5)*5
 const X=i=>lo+(hi-lo)*i/(fit.spectrum.length-1),Y=n=>b-(b-t)*n/top
 for(const v of [0,top/2,top]){
  line(g,grid,lo,Y(v),hi,Y(v));label(g,v,lo-6,Y(v),'right')
 }
 const r=w<460?1:2
 for(let i=-r;i<=r;i++){
  const x=lo+(hi-lo)*(.5+i/(2*r))
  line(g,grid,x,t,x,b)
  label(g,+(bound*1e6/run.T*i/r).toFixed(2),x,b+12)
 }
 const draw=(curve,color)=>{
  g.strokeStyle=color;g.lineWidth=1.8;g.beginPath()
  for(let i=0;i<curve.length;i++)g.lineTo(X(i),Y(curve[i]))
  g.stroke()
 }
 draw(run.frames[0].spectrum,blue);draw(fit.spectrum,cyan)
 g.setLineDash([5,4])
 const y=Y(run.config.threshold)
 line(g,gold,lo,y,hi,y,1.3);g.setLineDash([])
 label(g,en?'Offset from 3 mHz (μHz)':'相对 3 mHz 的频偏 (μHz)',(lo+hi)/2,h-7)
}
export function chartHistory(canvas,run,stage,en){
 const {w,h,g}=frame(canvas)
 if(w<100)return
 const top=max(...run.frames.map(f=>f.estimateNext),1.05)
 const X=i=>26+(w-39)*(i+.5)/run.frames.length,Y=x=>h-21-(h-31)*x/top
 line(g,grid,24,h-21,w,h-21);line(g,grid,24,10,w,10)
 label(g,top.toFixed(1),20,10,'right');label(g,'0',20,h-21,'right')
 for(let i=0;i<run.frames.length;i++){
  const x=X(i),y=Y(run.frames[i].estimateNext),r=min(20,(w-39)/run.frames.length*.5)
  g.fillStyle=i===stage?cyan:'#2d6380'
  g.fillRect(x-r/2,y,r,h-21-y)
  label(g,i,x,h-9,'center',i===stage?cyan:pale)
 }
 if(run.config.mode==='fixed'){
  g.setLineDash([4,4]);line(g,gold,26,Y(1),w,Y(1));g.setLineDash([])
 }
}
