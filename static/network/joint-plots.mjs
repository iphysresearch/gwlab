import {quantile} from './joint-model.mjs'
const {PI,cos,sin,sqrt,max,min,abs,asin}=Math,rad=PI/180
const aqua='#7be7e1',gold='#ffd18c',ink='#e0f0fa',light='#aac5d5',grid='#254558'
const colors=[[5,22,37],[19,61,102],[23,100,139],[31,155,171],[104,201,186],[255,228,134]]
function palette(q){
 const a=min(.99999,sqrt(max(0,q)))*(colors.length-1),k=Math.floor(a)
 return 'rgb('+colors[k].map((x,i)=>Math.round(x+(a-k)*(colors[k+1][i]-x))).join(',')+')'
}
export const units=(r,i,x)=>[x/rad,asin(max(-1,min(1,x)))/rad,x*1e9/r.T][i]
export function label(i,tr){
 return [tr('黄经 λ (°)','Longitude λ (°)'),tr('黄纬 β (°)','Latitude β (°)'),'Δf (nHz)'][i]
}
const text=(c,t,x,y,color=light,align='center')=>{c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y)}
function line(c,pts,color,width=1,dash=[]){
 c.beginPath()
 for(const [x,y] of pts)c.lineTo(x,y)
 c.lineWidth=width;c.setLineDash(dash);c.strokeStyle=color;c.stroke();c.setLineDash([])
}
function canvas(el,left,top){
 const {width:w,height:h}=el.getBoundingClientRect(),r=min(2,window.devicePixelRatio||1)
 el.width=Math.round(w*r);el.height=Math.round(h*r)
 const c=el.getContext('2d')
 c.scale(r,r)
 c.font='12px system-ui, sans-serif'
 const right=w-23,bottom=h-36
 return {c,left,top,right,bottom,w,h,X:t=>left+t*(right-left),Y:t=>bottom-t*(bottom-top)}
}
function axisTicks(p,xf,yf,nx=4,ny=4,behind=true){
 const {c,X,Y,left,right,top,bottom,w}=p
 if(w<465)nx=2
 for(let i=0;i<=nx;i++){
   const t=i/nx,x=X(t)
   if(behind)line(c,[[x,top],[x,bottom]],grid)
   text(c,xf(t),x,bottom+12,light,i===nx?'right':i===0?'left':'center')
 }
 for(let i=0;i<=ny;i++){
   const t=i/ny,y=Y(t)
   if(behind)line(c,[[left,y],[right,y]],grid)
   text(c,yf(t),left-6,y,light,'right')
 }
}
const clip=p=>{p.c.save();p.c.beginPath();p.c.rect(p.left,p.top,p.right-p.left,p.bottom-p.top);p.c.clip()}
function windowFor(r,i){
 const a=r.axes[i],q=r.recovered.truth[i],d=r.marginals[i]
 const low=min(q,quantile(a,d,.0002)),high=max(q,quantile(a,d,.9998))
 const pad=max(.16*(high-low),a.step*6)
 const start=max(0,Math.floor((low-pad-a.lower)/a.step))
 const end=min(a.n,Math.ceil((high+pad-a.lower)/a.step))
 const lo=a.lower+a.step*start,span=(end-start)*a.step
 return {start,end,lo,span,norm:x=>(x-lo)/span,tick:t=>units(r,i,lo+span*t).toFixed(2)}
}
export function jointPlot(el,r,mode,tr){
 const [ix,iy]=[[0,1],[0,2],[1,2]][mode]
 const p=canvas(el,56,25),{c,X,Y,top,left,right,bottom,h}=p
 const a=r.axes[ix],b=r.axes[iy],w=windowFor(r,ix),v=windowFor(r,iy)
 const xp=x=>X(w.norm(x)),yp=x=>Y(v.norm(x)),x=i=>xp(a.lower+a.step*i),y=j=>yp(b.lower+b.step*j)
 const m=r.projection[mode],q=r.recovered.truth,cut=r.regions[mode][1].cut
 let peak=0,visible=0
 for(const z of m)peak=max(z,peak)
 c.fillStyle='#051625';c.fillRect(left,top,right-left,bottom-top)
 clip(p)
 for(let j=v.start;j<v.end;j++)for(let i=w.start;i<w.end;i++){
   const z=m[j*a.n+i]
   visible+=z
   if(z/peak<1e-5)continue
   c.fillStyle=palette(z/peak)
   c.fillRect(x(i),y(j+1),x(i+1)-x(i)+.45,y(j)-y(j+1)+.45)
 }
 c.globalAlpha=.22
 for(let t=0;t<=1;t+=.25){
   line(c,[[X(t),top],[X(t),bottom]],light)
   line(c,[[left,Y(t)],[right,Y(t)]],light)
 }
 c.globalAlpha=1
 // Draw exact edges of the included cells, including disconnected islands.
 const inside=(i,j)=>i>=0&&i<a.n&&j>=0&&j<b.n&&m[j*a.n+i]>=cut
 c.beginPath()
 for(let j=v.start;j<v.end;j++)for(let i=w.start;i<w.end;i++)if(inside(i,j)){
   const edge=(a,b,g,h)=>{c.moveTo(x(a),y(b));c.lineTo(x(g),y(h))}
   if(!inside(i-1,j))edge(i,j,i,j+1)
   if(!inside(i+1,j))edge(i+1,j,i+1,j+1)
   if(!inside(i,j-1))edge(i,j,i+1,j)
   if(!inside(i,j+1))edge(i,j+1,i+1,j+1)
 }
 c.strokeStyle=aqua;c.lineWidth=2;c.stroke()
 const C=r.prediction.cov
 if(C){
   const k=sqrt(2*Math.LN10),u=sqrt(C[ix][ix]),z=C[iy][ix]/u,d=sqrt(max(0,C[iy][iy]-z*z))
   const pts=Array.from({length:181},(_,i)=>{
     const t=i*PI/90
     return [xp(q[ix]+k*u*cos(t)),yp(q[iy]+k*(z*cos(t)+d*sin(t)))]
   })
   line(c,pts,'#071625aa',3.5,[6,4]);line(c,pts,gold,1.75,[6,4])
 }
 const xx=xp(q[ix]),yy=yp(q[iy])
 for(const [color,d] of [['#071625',4],['#fff',2]]){
   line(c,[[xx-7,yy],[xx+7,yy]],color,d)
   line(c,[[xx,yy-7],[xx,yy+7]],color,d)
 }
 c.restore()
 axisTicks(p,w.tick,v.tick,4,4,false)
 text(c,label(iy,tr),left,8,ink,'left')
 text(c,label(ix,tr),X(.5),h-5,ink)
 let i=min(w.end-1,max(w.start,Math.floor((q[ix]-a.lower)/a.step)))
 let j=min(v.end-1,max(v.start,Math.floor((q[iy]-b.lower)/b.step)))
 const describe=()=>label(ix,tr)+' '+units(r,ix,a.points[i]).toFixed(3)+' · '+label(iy,tr)+' '+units(r,iy,b.points[j]).toFixed(3)+' · '+tr('单格概率 ','Cell mass ')+(100*m[j*a.n+i]).toPrecision(3)+'%'
 const idle=tr('移动指针或按方向键读数','Hover or use arrow keys')+' · '+tr('当前视野概率 ','Visible mass ')+(100*visible).toFixed(2)+'%'
 const readout=el.nextElementSibling
 readout.textContent=idle
 el.onpointermove=e=>{
   const b=el.getBoundingClientRect()
   i=max(w.start,min(w.end-1,Math.floor(w.start+(w.end-w.start)*(e.clientX-b.left-left)/(right-left))))
   j=max(v.start,min(v.end-1,Math.floor(v.start+(v.end-v.start)*(bottom-e.clientY+b.top)/(bottom-top))))
   readout.textContent=describe()
 }
 el.onpointerleave=el.onblur=()=>readout.textContent=idle
 el.onfocus=()=>readout.textContent=describe()
 el.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
   e.preventDefault()
   i=max(w.start,min(w.end-1,i+(e.key==='ArrowRight')-(e.key==='ArrowLeft')))
   j=max(v.start,min(v.end-1,j+(e.key==='ArrowUp')-(e.key==='ArrowDown')))
   readout.textContent=describe()
 }
}
export function frequencyPlot(el,r,tr){
 const p=canvas(el,38,28),{c,X,Y,left,top,bottom,h}=p,idx=r.axes[2],q=r.intervals[2],w=windowFor(r,2)
 const x=v=>X(w.norm(v)),f=r.marginals[2],peak=max(...f)
 axisTicks(p,w.tick,t=>t.toFixed(1),4,2)
 clip(p)
 c.fillStyle='#279b9e33';c.fillRect(x(q.lo),top,x(q.hi)-x(q.lo),bottom-top)
 const curve=idx.points.map((s,i)=>[x(s),Y(f[i]/peak)])
 line(c,curve,aqua,2)
 const a=x(r.recovered.truth[2])
 line(c,[[a,top],[a,bottom]],gold,2,[4,3])
 c.restore()
 text(c,tr('相对密度','Relative density'),left,9,aqua,'left')
 text(c,tr('90% 等尾区间','90% equal tails'),p.right,9,ink,'right')
 text(c,'Δf (nHz)',X(.5),h-5,ink)
}
export function ppPlot(el,stats,tr){
 const p=canvas(el,43,32),{c,X,Y,left,right,top,bottom,h}=p
 axisTicks(p,t=>t*100+'%',t=>t*100+'%',4,4)
 line(c,[[left,bottom],[right,top]],light,1.5,[4,4])
 const lavender='#d7a8ff'
 for(const [key,color,offset] of [['sky',aqua,-3],['freq',gold,0],['joint',lavender,3]]){
   const points=stats.map(d=>[X(d.level),Y(d[key].p)])
   line(c,points,color,2)
   for(const [i,d] of stats.entries()){
     const x=X(d.level)+offset
     c.globalAlpha=.5
     line(c,[[x,Y(d[key].lo)],[x,Y(d[key].hi)]],color,1.3)
     c.globalAlpha=1
     c.fillStyle=color;c.beginPath();c.arc(...points[i],3,0,tau);c.fill()
   }
 }
 text(c,tr('实测覆盖','Coverage'),left,9,ink,'left')
 text(c,tr('天区','Sky'),right-66,9,aqua,'right');text(c,'Δf',right-33,9,gold,'right');text(c,'3D',right,9,lavender,'right')
 text(c,tr('标称概率','Nominal probability'),X(.5),h-5,ink)
}
const tau=2*PI
