import {clamp,cycles,tau,samples} from './model.mjs'
const cyan='#7de8ff',gold='#ffbd76',ink='#99b6ca'
export function context(el){
 const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(devicePixelRatio||1,2)
 if(el.width!==Math.round(dpr*w)||el.height!==Math.round(dpr*h)){
  el.width=Math.round(dpr*w);el.height=Math.round(dpr*h)
 }
 const c=el.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 return {c,w,h,dpr}
}
function disk(c,x,y,r,fill){
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()
}
function halo(c,x,y,r,stops){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 for(const [p,l] of stops)g.addColorStop(p,l)
 disk(c,x,y,r,g)
}
function line(c,x,y,u,v,ink,lw=1){
 c.lineWidth=lw;c.strokeStyle=ink;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
export function orbitArt(canvas,o,view){
 const w=canvas.clientWidth,h=canvas.clientHeight
 const bg=document.createElement('canvas'),dpr=Math.min(devicePixelRatio||1,2)
 bg.width=w*dpr;bg.height=h*dpr
 const c=bg.getContext('2d')
 c.scale(dpr,dpr)
 const cx=w/2,cy=h/2+6,sy=Math.cos(view.tilt)
 const scale=Math.min(w*.444,(h-76)*.5/sy)/o.ra
 const project=(r,phi)=>[cx+scale*r*Math.cos(phi+view.yaw),cy-scale*r*Math.sin(phi+view.yaw)*sy]
 c.fillStyle='#030b18';c.fillRect(0,0,w,h)
 halo(c,cx,cy,w*.69,[[0,'#193c55'],[.52,'#0b2138'],[1,'#04101d00']])
 let seed=471
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32
 for(let i=0;i<w*h/331;i++){
  const x=w*random(),y=h*random(),size=random()**3
  c.globalAlpha=.18+.65*random()
  disk(c,x,y,.2+size*.62,i%4?'#aad7f5':'#f5d3ad')
  if(size>.96)halo(c,x,y,3.2,[[0,'#ddefff80'],[1,'#73ceff00']])
 }
 c.globalAlpha=1
 function ring(r,ink,dash=[]){
  c.beginPath();c.ellipse(cx,cy,r*scale,r*scale*sy,0,0,tau)
  c.setLineDash(dash);c.strokeStyle=ink;c.lineWidth=.85;c.stroke();c.setLineDash([])
 }
 const increment=o.ra>34?10:o.ra>11?5:2
 for(let r=increment;r<o.ra*1.08;r+=increment)ring(r,'#81d5f724')
 ring(o.rp,'#ffbf7c63',[3,5]);ring(o.ra,'#72d8ff44',[3,7])
 for(let i=0;i<12;i++)line(c,...project(2,i*tau/12),...project(o.ra*1.05,i*tau/12),'#81d5f71c')
 for(let i=0;i<144;i++)line(c,...project(o.ra*1.028,i*tau/144),...project(o.ra*(i%6?1.04:1.055),i*tau/144),'#73deff4f',.75)
 const horizon=scale*(1+Math.sqrt(1-(o.a||0)**2))
 halo(c,cx,cy,horizon*2.6,[[0,'#b66721'],[.39,'#ecab63a1'],[.54,'#ef76251b'],[1,'#ed862700']])
 function horizonDisk(g){
  disk(g,cx,cy,horizon,'#020407')
  g.lineWidth=1.1;g.strokeStyle='#ffcd8d';g.stroke()
 }
 horizonDisk(c)
 if(view.newton){
  c.beginPath()
  for(let k=0;k<=640;k++){
   const f=k*tau/640
   c.lineTo(...project(o.p/(1+o.e*Math.cos(f)),f))
  }
  c.setLineDash([6,5]);c.strokeStyle='#ddbcff';c.lineWidth=1.4;c.stroke();c.setLineDash([])
 }
 const point=t=>{
  const {r,phi}=o.at(t*o.period)
  return project(r,phi)
 }
 for(let j=0;j<cycles;j++){
  c.beginPath()
  for(let k=0;k<=880;k++){
   const [x,y]=point(j+k/880)
   if(Math.hypot(x-cx,y-cy)<horizon&&y<cy)c.moveTo(x,y)
   else c.lineTo(x,y)
  }
  c.strokeStyle='#4ac8ff0d';c.lineWidth=6;c.stroke()
  c.strokeStyle=['#62d8ffc0','#80e6ffd2','#62bdffc2','#80e6ffd2','#62bdffc2','#99eaffbc'][j]
  c.lineWidth=1.38;c.stroke()
 }
 for(let j=0;j<=cycles;j++){
  const [x,y]=point(j)
  if(Math.hypot(x-cx,y-cy)<horizon&&y<cy)continue
  c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=gold;c.fillRect(-2.55,-2.55,5.1,5.1);c.restore()
 }
 if(w>480){
  const l=increment*scale,xx=w-30,yy=h-49
  line(c,xx-l,yy,xx,yy,ink);for(const x of [xx-l,xx])line(c,x,yy-3,x,yy+3,ink)
  c.textAlign='center';c.font='12px system-ui';c.fillStyle=ink;c.fillText(increment+' rg',xx-l/2,yy-9)
 }
 return n=>{
  const {c}=context(canvas),t=n*cycles/samples,[x,y]=point(t)
  c.drawImage(bg,0,0,w,h)
  const j=Math.max(0,Math.min(cycles-1,Math.floor(t)))
  const [xp,yp]=point(j)
  c.setLineDash([4,4]);line(c,cx,cy,xp,yp,'#ffcc8452');c.setLineDash([])
  line(c,cx,cy,x,y,'#ffffdd4a')
  horizonDisk(c)
  c.lineCap='round'
  let last=point(j)
  for(let i=1;i<=180;i++){
   const p=point(j+(t-j)*i/180),a=i/180
   if(p[1]>cy||Math.hypot(p[0]-cx,p[1]-cy)>horizon){
    line(c,...last,...p,'rgba(255,164,80,'+(.04+.12*a)+')',6)
    line(c,...last,...p,'rgba(255,201,128,'+(.5+.5*a)+')',2.2)
   }
   last=p
  }
  if(y>cy||Math.hypot(x-cx,y-cy)>horizon){
   halo(c,x,y,24,[[0,'#fff8baff'],[.22,'#ffba61aa'],[.5,'#ff953845'],[1,'#e2750800']])
   disk(c,x,y,4.6,'#fffce9')
  }
 }
}
export function axes(canvas,limits,domains,labels){
 const {c,w,h}=context(canvas)
 const L=45,R=w-(domains.length>1?36:18),B=h-28,A=13
 const X=x=>L+(R-L)*(x-limits[0])/(limits[1]-limits[0])
 const Y=(y,j=0)=>B-(B-A)*(y-domains[j][0])/(domains[j][1]-domains[j][0])
 function text(s,x,y,align='right',color=ink){
  c.font='11px system-ui';c.textBaseline='middle';c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y)
 }
 const nx=w>435?6:3
 for(let j=0;j<=nx;j++){
  const x=L+j/nx*(R-L)
  line(c,x,A,x,B,'#132d43')
  const v=limits[0]+j/nx*(limits[1]-limits[0])
  text(labels[0](v),x,B+15,'center')
 }
 for(let j=0;j<=4;j++){
  const y=B-j/4*(B-A)
  line(c,L,y,R,y,'#1b354b')
  domains.forEach(([a,b],k)=>text(labels[k+1](a+(b-a)*j/4),k?R+5:L-6,y,k?'left':'right',domains.length===1?ink:k?gold:cyan))
 }
 const draw=(a,idx=0,axis=0)=>{
  c.save();c.beginPath();c.rect(L,A,R-L,B-A);c.clip()
  c.strokeStyle=idx?gold:cyan;c.lineWidth=1.5;c.beginPath()
  for(const [x,y] of a)c.lineTo(X(x),Y(y,axis))
  c.stroke();c.restore()
 }
 const cursor=(x,ys)=>{line(c,X(x),A,X(x),B,'#cee8fdcc')
  ys?.forEach((v,i)=>disk(c,X(x),Y(v,domains.length===1?0:i),3.1,i?gold:cyan))}
 return {draw,cursor,position:x=>clamp((x-L)/(R-L),0,1)}
}
