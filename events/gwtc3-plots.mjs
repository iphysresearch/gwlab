import {colors,point,scaled,summarize,format,pairs} from './gwtc3-model.mjs'
const labels=['m₁ / M☉','m₂ / M☉','ℳ / M☉','χₑff','Dₗ / Mpc','SNR','z']
const tau=2*Math.PI
function draw(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio||1)
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 const c=canvas.getContext('2d')
 c.scale(d,d);c.textBaseline='middle'
 const small=w<425
 c.font=(small?10:12)+'px system-ui,sans-serif'
 function label(s,x,y,align='center',color='#a9c6dd'){
   c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)
 }
 function line(x,y,X,Y,color='#21384c',size=1){
   c.beginPath();c.strokeStyle=color;c.lineWidth=size;c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
 }
 return {c,w,h,small,label,line}
}
export function catalogPlot(canvas,events,selected,plot){
 const {c,w,h,small,label,line}=draw(canvas)
 const l=small?32:46,t=33,b=h-47,r=w-18
 const px=u=>l+u*(r-l),py=v=>b-v*(b-t)
 label(labels[plot.y],l,15,'left');label(labels[plot.x],(l+r)/2,h-12)
 for(const [i,v] of plot.xt.entries()){
   const x=px(scaled(plot,'x',v));line(x,t,x,b)
   if(!small||i%2===0)label(v,x,b+14)
 }
 for(const v of plot.yt){
   const y=py(scaled(plot,'y',v));line(l,y,r,y)
   label(format(v),l-5,y,'right')
 }
 if(plot.x===0){
   c.setLineDash([4,4]);line(px(scaled(plot,'x',.9)),b,px(scaled(plot,'x',100)),t,'#738aa3')
   c.setLineDash([]);label('m₁ = m₂',l+4,t+8,'left')
 }
 let active
 const points=events.map(e=>{
   const [u,v]=point(e,plot),x=px(u),y=py(v),color=colors[e.run]
   if(e===selected)active={x,y,color}
   c.globalAlpha=e===selected?1:.81
   c.fillStyle=color;c.strokeStyle='#051523';c.lineWidth=.8
   c.beginPath();c.arc(x,y,small?3.6:4.6,0,tau);c.fill();c.stroke();c.globalAlpha=1
   return {x,y,event:e}
 })
 const {x,y,color}=active
 const [x0,x1,x2]=selected.fields[plot.x],[y0,y1,y2]=selected.fields[plot.y]
 const start=(a,b,axis)=>Math.min(1,Math.max(0,scaled(plot,axis,a+b)))
 if(x1!=null&&x2!=null)line(px(start(x0,x1,'x')),y,px(start(x0,x2,'x')),y,'#efffff',1.5)
 if(y1!=null&&y2!=null)line(x,py(start(y0,y1,'y')),x,py(start(y0,y2,'y')),'#efffff',1.5)
 c.beginPath();c.arc(x,y,8,0,tau);c.strokeStyle='white';c.lineWidth=1.7;c.stroke()
 c.beginPath();c.arc(x,y,3,0,tau);c.fillStyle=color;c.fill()
 label(selected.name,r,15,'right',color)
 return points
}
function ramp(u){
 const palette=[[13,38,62],[23,82,116],[31,158,173],[102,225,201],[252,221,127],[255,159,83]]
 const t=5*Math.min(1,u),i=Math.min(4,Math.floor(t))
 return 'rgb('+palette[i].map((v,k)=>Math.round(v+(palette[i+1][k]-v)*(t-i))).join(',')+')'
}
export function densityPlot(canvas,g,pair,level,noData){
 const {c,w,h,small,label,line}=draw(canvas)
 if(!g){label(noData,w/2,h/2);return null}
 const [ix,iy]=pairs[pair],{n,counts,bounds}=g,[x0,x1,y0,y1]=bounds
 const summary=summarize(g,level),{mask,mx,my,peak}=summary
 const l=small?48:63,t=small?52:59,b=h-47,r=w-(small?31:55)
 const dx=(r-l)/n,dy=(b-t)/n
 label(labels[iy],9,14,'left')
 label(labels[ix],(l+r)/2,h-12)
 const maxX=Math.max(...mx),maxY=Math.max(...my)
 c.fillStyle='#173d53';c.strokeStyle='#84d9e9';c.lineWidth=1.25
 c.beginPath();c.moveTo(l,t-5)
 for(const [i,v] of mx.entries()){
   const y=t-5-v*(t-29)/maxX
   c.lineTo(l+i*dx,y);c.lineTo(l+(i+1)*dx,y)
 }
 c.lineTo(r,t-5);c.fill();c.stroke()
 c.beginPath();c.moveTo(r+4,b)
 for(const [j,v] of my.entries()){
   const x=r+4+(w-r-11)*v/maxY
   c.lineTo(x,b-j*dy);c.lineTo(x,b-(j+1)*dy)
 }
 c.lineTo(r+4,t);c.fill();c.stroke()
 const steps=small?2:4
 for(let i=0;i<=steps;i++){
   const p=i/steps,x=l+(r-l)*p,y=b-(b-t)*p
   line(x,t,x,b);line(l,y,r,y)
   label(format(y0+p*(y1-y0)),l-5,y,'right')
   label(format(x0+p*(x1-x0)),x,b+14)
 }
 for(const [k,z] of counts.entries()){
   if(!z)continue
   c.fillStyle=ramp(Math.log1p(z)/Math.log1p(peak))
   c.fillRect(l+k%n*dx,b-(Math.floor(k/n)+1)*dy,dx+.3,dy+.3)
 }
 c.beginPath()
 function edge(x,y,X,Y){c.moveTo(x,y);c.lineTo(X,Y)}
 for(const [k,inside] of mask.entries()){
   if(!inside)continue
   const i=k%n,j=Math.floor(k/n),x=l+i*dx,y=b-j*dy
   if(i===0||!mask[k-1])edge(x,y,x,y-dy)
   if(i===n-1||!mask[k+1])edge(x+dx,y,x+dx,y-dy)
   if(j===0||!mask[k-n])edge(x,y,x+dx,y)
   if(j===n-1||!mask[k+n])edge(x,y-dy,x+dx,y-dy)
 }
 c.strokeStyle='#02102488';c.lineWidth=3;c.stroke()
 c.strokeStyle='#fafcff';c.lineWidth=1.3;c.stroke()
 const cx=w-79
 for(let i=0;i<46;i++){
   c.fillStyle=ramp(i/45);c.fillRect(cx+i,10,1.2,7)
 }
 label('0',cx-4,14,'right');label(String(peak),cx+50,14,'left')
 return {summary,cell:(x,y)=>{
   const i=Math.floor((x-l)/dx),j=Math.floor((b-y)/dy)
   if(i<0||i>=n||j<0||j>=n)return null
   return counts[j*n+i]
 }}
}
