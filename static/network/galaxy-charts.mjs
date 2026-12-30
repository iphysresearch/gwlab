import {lift,ellipseOffsets} from './galaxy-geometry.mjs'
import {project} from './atlas32.mjs'
import {galacticPlane} from './globe32.mjs'
import {fmt} from './sky-charts.mjs'
const TAU=2*Math.PI
export const aqua='#7af6de',gold='#ffc175',em='#ffbd75',sim='#89cfff'
export const modes=['network','independent','isotropic','clean']
export const tones=['#67e1d8','#ffba6c','#b8acff']
export const pairs=['#69d6fc','#f18bb8','#e5cf78']
const line='#2b465c',ink='#b9d1e1'
export function overlay({g,toScreen,path,disk,r,visible,sx,sy,state}){
 const {stars,rings}=state
 if(!stars)return
 for(const p of stars){
   const [x,y,z]=toScreen(p.v)
   if(z<0)continue
   if(p.kind==='verification'){
     disk(x,y,5.5,'#ffba5a40');disk(x,y,2.9,em,'#402113',1.2)
   }else disk(x,y,Math.min(1.7,.68+r*.0017),sim+'ac')
 }
 for(const {curve,latest} of rings||[]){
   if(curve.every(v=>toScreen(v)[2]>0)){
     g.beginPath();for(const v of curve){const [x,y]=toScreen(v);g.lineTo(x,y)}
     g.closePath();g.fillStyle=latest?'#6efce53b':'#ffc4770c';g.fill()
   }
   path(curve,latest?aqua:'#ffce88ce',latest?1.8:1.25,latest?[]:[4,3])
 }
 if(visible){
   disk(sx,sy,2.4,'white','#063548',1.2)
   for(let i=0;i<4;i++){
     const a=i*TAU/4,x=Math.cos(a),y=Math.sin(a)
     g.beginPath();g.moveTo(sx+6*x,sy+6*y);g.lineTo(sx+15*x,sy+15*y)
     g.strokeStyle='#061420';g.lineWidth=3.5;g.stroke()
     g.strokeStyle='#f2ffff';g.lineWidth=1.5;g.stroke()
   }
 }
}
export function rings(s,series){
 return series.map(({d},i)=>({curve:lift(s,ellipseOffsets(d)),latest:i===series.length-1}))
}
function surface(canvas){
 const g=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(devicePixelRatio||1,2)
 const a=Math.round(w*k),b=Math.round(h*k)
 if(canvas.width!==a||canvas.height!==b){canvas.width=a;canvas.height=b}
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);g.setLineDash([])
 g.textAlign='center';g.textBaseline='middle';g.font=(w<350?10.5:11.5)+'px system-ui'
 const text=(s,x,y,c=ink,align='center')=>{g.fillStyle=c;g.textAlign=align;g.fillText(s,x,y)}
 function rule(x,y,a,b,c=line,thick=1){
   g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=thick;g.strokeStyle=c;g.stroke()
 }
 return {g,w,h,text,rule}
}
export function lens(canvas,series,auto,reason,en){
 const {g,w,h,text,rule}=surface(canvas)
 const x=w/2,y=h/2-3,r=Math.max(14,Math.min(w-23,h-30)/2)
 const last=series.at(-1)
 const span=(auto?last?.d.major:Math.max(0,...series.map(x=>x.d.major)))||1
 // In fixed mode the first valid major axis sets the reference radius.
 const scale=r/(span*1.15)
 canvas.dataset.radius=String(last?span*1.15:0)
 canvas.dataset.count=series.length
 const glow=g.createRadialGradient(x,y,0,x,y,r)
 glow.addColorStop(0,'#103847');glow.addColorStop(1,'#081926')
 g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=glow;g.fill()
 for(let i=1;i<=4;i++){
   g.beginPath();g.arc(x,y,r*i*.25,0,TAU);g.lineWidth=1;g.strokeStyle=i===4?'#406078':'#204254';g.stroke()
 }
 rule(x-r,y,x+r,y);rule(x,y-r,x,y+r)
 text(en?'N':'北',x,y-r-8);text(en?'E':'东',x-r-7,y)
 if(!last){
   g.fillStyle='#081a2cdd';g.fillRect(0,y-12,w,24)
   text(reason,x,y,gold);return
 }
 g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip()
 series.forEach(({d},i)=>{
   const now=i===series.length-1
   g.beginPath()
   for(const [e,n] of ellipseOffsets(d))g.lineTo(x-e*scale,y-n*scale)
   g.closePath();g.fillStyle=now?'#5aebcf38':'#eea24708';g.fill()
   g.strokeStyle=now?aqua:gold;g.lineWidth=now?2:1.2
   g.globalAlpha=now?1:.55+i*.19
   g.setLineDash(now?[]:[5,3]);g.stroke()
 })
 g.restore()
 g.beginPath();g.arc(x,y,1.9,0,TAU);g.fillStyle='#fff';g.fill()
 const size=span>1?span/2:span<.05?Math.max(.1,Math.round(span*1800))/3600:Math.round(span*30)/60
 const u=h-8
 rule(3,u,3+size*scale,u,ink,1.6);rule(3,u-3,3,u+3,ink);rule(3+size*scale,u-3,3+size*scale,u+3,ink)
 text(span>1?fmt(size)+'°':span<.05?fmt(size*3600)+'″':fmt(size*60)+'′',9+size*scale,u,ink,'left')
 if(series.length>1)text(en?'Earlier':'早期',w-3,u,gold,'right')
}
const margin=width=>width<350?48:54
export function toIndex(canvas,x,n){
 const w=canvas.clientWidth,l=margin(w)
 return Math.max(0,Math.min(n,Math.round((x-canvas.getBoundingClientRect().left-l)/(w-l-15)*n)))
}
export function plot(canvas,frames,index,tracks,en){
 const {g,w,h,text,rule}=surface(canvas),l=margin(w),r=w-15
 const n=frames.length-1,height=(h-21)/tracks.length
 const x=i=>l+(r-l)*i/n
 const yText=v=>v===0?'0':+v.toPrecision(2)+''
 tracks.forEach(({values,colors,title,log,unit},j)=>{
   const top=height*j+23,bottom=(j+1)*height-12
   text(title,1,8+height*j,'#ddedf7','left')
   const valid=v=>Number.isFinite(v)&&(!log||v>0)
   const points=values.flat().filter(valid)
   const f=log?Math.log10:v=>v,un=log?v=>10**v:v=>v
   const low=log&&points.length?Math.log10(Math.min(...points)):0
   const high=points.length?f(Math.max(...points)):1
   const span=Math.max(log?.12:1e-12,high-low)
   const min=log?low-.07*span:0,max=low+1.07*span
   const y=v=>bottom-(bottom-top)*(f(v)-min)/(max-min)
   for(let k=0;k<=2;k++){
     const t=bottom-(bottom-top)*k/2,score=un(min+(max-min)*k/2)
     rule(l,t,r,t)
     if(points.length)text(yText(score),l-6,t,ink,'right')
   }
   const steps=4
   for(let k=0;k<=steps;k++){
     const a=x(n*k/steps)
     rule(a,top,a,bottom,line,.7)
     if(j===tracks.length-1)text(+(frames[0].day+(frames[n].day-frames[0].day)*k/steps).toFixed(k===steps?2:1),a,h-14,ink,k===steps?'right':'center')
   }
   if(j===tracks.length-1)text(en?'Days':'天',1,h-14,ink,'left')
   if(!points.length)text(en?'Unavailable':'无有效估计',(r+l)/2,(top+bottom)/2)
   for(let c=values.length-1;c>=0;c--){
     const series=values[c]
     g.save();g.strokeStyle=colors[c];g.lineWidth=c===0?2:1.55
     if(c===1&&values.length===2)g.setLineDash([5,4])
     g.beginPath();let pen=false
     series.forEach((v,i)=>{
       if(!valid(v)){pen=false;return}
       g[pen?'lineTo':'moveTo'](x(i),y(v));pen=true
     })
     g.stroke();g.restore()
     if(valid(series[index])){
       g.fillStyle=colors[c];g.beginPath();g.arc(x(index),y(series[index]),3.8,0,TAU);g.fill()
       g.strokeStyle='#092136';g.lineWidth=1;g.stroke()
     }
   }
   rule(x(index),top-2,x(index),bottom+2,'#ffffffad',1)
   if(unit)text(unit,r,8+height*j,ink,'right')
 })
}
export function catalogMap(canvas,stars,source){
 const {w,h,g,text,rule}=surface(canvas),cx=w/2,cy=h/2
 const a=Math.max(5,Math.min(cx-11,h-27)),b=a/2
 const pos=(l,p)=>{const [x,y]=project(l,p);return [cx+x*a,cy-y*b]}
 g.beginPath();g.ellipse(cx,cy,a,b,0,0,TAU);g.fillStyle='#0a2336';g.fill();g.strokeStyle='#638497';g.stroke()
 g.beginPath()
 for(let l=45;l<360;l+=45){
   g.moveTo(cx,cy+b)
   for(let p=-90;p<=90;p+=2)g.lineTo(...pos(l,p))
 }
 for(let p=-60;p<=60;p+=30)g.moveTo(...pos(0,p)),g.lineTo(...pos(360,p))
 g.strokeStyle='#2c485e';g.stroke()
 g.beginPath();let last=-1
 for(let i=0;i<=360;i++){
   const {lon,lat}=galacticPlane(i)
   g[i===0||Math.abs(lon-last)>180?'moveTo':'lineTo'](...pos(lon,lat));last=lon
 }
 g.setLineDash([5,4]);g.strokeStyle='#b4bad0';g.stroke();g.setLineDash([])
 for(const p of stars){
   const [x,y]=pos(p.lon,p.lat),real=p.kind==='verification'
   p.px=x;p.py=y
   g.beginPath();g.arc(x,y,real?3.6:1.35,0,TAU);g.fillStyle=real?em:sim+'b5';g.fill()
   if(real){g.strokeStyle='#382f26';g.stroke()}
 }
 for(const l of [90,180,270])text(l+'°',pos(l,0)[0],cy+11,'#deedf9')
 const [x,y]=pos(source.lon,source.lat)
 g.beginPath();g.arc(x,y,7,0,TAU);g.strokeStyle=aqua;g.lineWidth=1.6;g.stroke()
 rule(x-12,y,x+12,y,aqua);rule(x,y-12,x,y+12,aqua)
}
