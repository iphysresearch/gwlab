export const colors=['#6deade','#ffbe70','#bda5ff','#f888a6','#85bcff','#d9e975','#f5e5d6']
const {sin,cos,PI,abs,min,max,sqrt}=Math
function screen(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=min(2,devicePixelRatio||1)
 canvas.width=w*d;canvas.height=h*d
 const c=canvas.getContext('2d')
 c.scale(d,d);c.textBaseline='middle';c.textAlign='center';c.font='12px system-ui'
 function dot(x,y,r,ink){
  c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()
 }
 function text(v,x,y,ink='#adc8d9'){
  c.fillStyle=ink;c.fillText(v,x,y)
 }
 function line(x,y,u,v,color='#28435a'){
  c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 return {w,h,c,dot,text,line}
}
export function skyPlot(canvas,sets,active){
 const {c,w,h,text,dot}=screen(canvas),a=min(w/2-6,h-15),b=a/2
 const proj=(lon,lat)=>{
  let t=lat*PI/180
  if(abs(lat)<89.9999)for(let j=0;j<12;j++)t-=(2*t+sin(2*t)-PI*sin(lat*PI/180))/(2+2*cos(2*t))
  return [w/2+(180-lon)/180*a*cos(t),h/2-b*sin(t)]
 }
 const g=c.createLinearGradient(0,0,0,h)
 g.addColorStop(0,'#122943');g.addColorStop(.5,'#0d3950');g.addColorStop(1,'#091927')
 c.fillStyle=g;c.beginPath();c.ellipse(w/2,h/2,a,b,0,0,2*PI);c.fill()
 c.save();c.clip()
 for(let l=0;l<=360;l+=30){
  c.beginPath()
  for(let j=-90;j<=90;j+=2)c.lineTo(...proj(l,j))
  c.strokeStyle=l===180?'#4b7389':'#204762';c.stroke()
 }
 for(let j=-75;j<=75;j+=15){
  c.beginPath();c.moveTo(...proj(0,j));c.lineTo(...proj(360,j))
  c.strokeStyle=j===0?'#416983':'#204762';c.stroke()
 }
 for(const lon of [90,180,270])text(lon+'°',...proj(lon,0),'#89acc4')
 if(w>380)for(const lat of [60,-60])text((lat>0?'+':'')+lat+'°',...proj(180,lat))
 c.restore()
 const targets=[]
 for(const [rank,all] of sets.entries()){
  const ink=colors[rank],is=active===rank
  c.globalAlpha=is?.23:.12
  for(const p of all)dot(...proj(p.lon,p.lat),is?2.1:1.5,ink)
  c.globalAlpha=1
  // Mark an actual draw in the densest visited region, not a mean in a gap.
  const [x,y]=proj(all.center.lon,all.center.lat)
  const halo=c.createRadialGradient(x,y,1,x,y,23)
  halo.addColorStop(0,ink+'75');halo.addColorStop(1,ink+'00')
  dot(x,y,23,halo)
  c.strokeStyle=ink;c.lineWidth=is?2:1
  c.beginPath();c.arc(x,y,is?10:7,0,2*PI);c.stroke();c.lineWidth=1
  let ly=y<36?y+21:y-21,lx=max(11,min(w-11,x))
  const dir=lx>w/2?-1:1
  for(let attempt=0;attempt<7&&targets.some(q=>Math.hypot(q.lx-lx,q.ly-ly)<20);attempt++)lx+=dir*21
  dot(lx,ly,9,is?ink:'#0c2536');text(rank+1,lx,ly,is?'#071622':ink)
  targets.push({x,y,lx,ly})
 }
 text('0°',w/2+a-12,h/2+3);text('360°',w/2-a+19,h/2+3)
 return targets
}
function grid(canvas,xlabel,ylabel,xlo,xhi,ylo,yhi){
 const {c,w,h,dot,line,text}=screen(canvas),l=w<350?55:64,r=w-27,t=24,b=h-33
 const fx=v=>l+(r-l)*(v-xlo)/(xhi-xlo),fy=v=>b-(b-t)*(v-ylo)/(yhi-ylo)
 const fmt=v=>Number(v.toFixed(3)).toString()
 for(let i=0;i<=4;i++){
  const x=xlo+(xhi-xlo)*i/4,y=ylo+(yhi-ylo)*i/4
  line(l,fy(y),r,fy(y));line(fx(x),t,fx(x),b)
  if(i%2===0){text(fmt(x),fx(x),b+13);c.textAlign='right';text(fmt(y),l-6,fy(y));c.textAlign='center'}
 }
 c.textAlign='left';text(ylabel,4,9);c.textAlign='center';text(xlabel,(l+r)/2,h-5)
 return {fx,fy,c,line,dot}
}
function bounds(a){
 const lo=min(...a),hi=max(...a),p=(hi-lo)*.08||.5
 return [lo-p,hi+p]
}
export function jointPlot(canvas,sets,coord){
 const pts=sets.flat()
 if(!pts.length){screen(canvas);return}
 const center=pts[0].lon
 const x=p=>coord==='lon'?center+(p.lon-center+540)%360-180:coord==='lat'?p.lat:p.h0*1e22
 const label={lat:'β / °',lon:'λ / °',h0:'h₀ / 10⁻²²'}[coord]
 const {fx,fy,c,dot}=grid(canvas,label,'Δf / nHz',...bounds(pts.map(x)),...bounds(pts.map(p=>p.f_nHz)))
 c.globalAlpha=min(.8,max(.1,11/sqrt(pts.length)))
 sets.forEach((g,i)=>g.forEach(p=>dot(fx(x(p)),fy(p.f_nHz),2.35,colors[i])))
 c.globalAlpha=1
}
export function tracePlot(canvas,chains,key,label){
 const y=chains.flat().map(x=>x[key]),offset=key==='logLike'?Math.floor(max(...y)):0
 const {fx,fy,c}=grid(canvas,label,key==='logLike'?'Δ log L':key==='k'?'K':'α',1,chains[0].length,...bounds(y.map(v=>v-offset)))
 c.globalAlpha=.8
 for(const [i,a] of chains.entries()){
  c.beginPath();c.strokeStyle=colors[i]
  a.forEach((p,j)=>c.lineTo(fx(j+1),fy(p[key]-offset)))
  c.stroke()
 }
}
export function barPlot(canvas,counts,k){
 const {w,h,c,text,line}=screen(canvas),step=w/counts.length,total=counts.reduce((a,b)=>a+b)
 for(let i=0;i<counts.length;i++){
  const p=counts[i]/total,x=(i+.5)*step,y=h-25-p*(h-50)
  c.fillStyle=i===k?colors[0]:'#467b99';c.fillRect(x-step*.28,y,step*.56,h-25-y)
  text(i,x,h-10)
  if(counts[i])text((100*p).toFixed(p===1?0:1)+'%',x,y-11)
 }
 line(0,h-25,w,h-25)
}
