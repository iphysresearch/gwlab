const PI=Math.PI
const sky='#80e5fa',gold='#ffbe7c'
const starField=new Map()
function random(){
 let state=8527
 return ()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296}
}
export function fitted(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2)
 const width=Math.round(w*dpr),height=Math.round(h*dpr)
 if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
 const c=canvas.getContext('2d')
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 return {c,w,h}
}
function circle(c,x,y,r,ink){
 c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
}
function path(c,points,fill,stroke,l=1){
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke()}
}
function glow(c,x,y,r,ink){
 let g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00')
 circle(c,x,y,r,g)
}
function bg(c,w,h){
 const dpr=c.getTransform().a
 const key=w+'x'+h+'@'+dpr
 if(!starField.has(key)){
  const b=document.createElement('canvas')
  b.width=w*dpr;b.height=h*dpr;const t=b.getContext('2d')
  t.scale(dpr,dpr)
  t.fillStyle='#040e1d';t.fillRect(0,0,w,h)
  glow(t,w*.52,h*.68,w*.61,'#143a5ac9')
  const rand=random()
  for(let i=0;i<95;i++){
   const x=rand(),y=.7-.47*x+.085*Math.sin(x*7)+.3*(rand()-.5)
   glow(t,x*w,y*h,rand()*w*.2+4,i%2?'#2167b013':'#8058880d')
  }
  for(let i=0;i<w*h/117;i++){
   const x=rand()*w,y=rand()*h,r=rand()**5
   t.globalAlpha=.2+rand()*.8
   circle(t,x,y,.15+r*.83,'#bbdffa')
   if(r>.96)glow(t,x,y,4.8,'#7bcaff87')
  }
  t.globalAlpha=1
  t.save();t.translate(w*.49,h*.57);t.rotate(.10);t.scale(1,.53)
  for(const n of [.23,.36,.52,.55,.72]){
   t.beginPath();t.ellipse(0,0,n*w,n*w,0,0,2*PI);t.lineWidth=.8;t.strokeStyle='#83bdd232';t.stroke()
  }
  t.restore()
  starField.clear();starField.set(key,b)
 }
 c.drawImage(starField.get(key),0,0,w,h)
}
function spacecraft(c,x,y,s,light,dirs){
 c.save();c.translate(x,y);c.scale(s,s)
 glow(c,0,0,53,light+'44')
 const oct=(r,dy=0)=>Array.from({length:8},(_,j)=>[r*Math.cos(PI*(j-.5)/4),dy+.69*r*Math.sin(PI*(j-.5)/4)])
 const top=oct(29,-6),base=oct(27,9)
 path(c,oct(27,13),'#182f45','#719cba')
 for(let j=0;j<4;j++)path(c,[top[j],top[j+1],base[j+1],base[j]],['#465d76','#927454','#c9954c','#635038'][j],'#dcb77e')
 for(const a of dirs){
  c.save();c.rotate(a)
  const g=c.createLinearGradient(0,-5,0,5)
  g.addColorStop(0,'#7692af');g.addColorStop(.3,'#e1ebec');g.addColorStop(.79,'#4a708c');g.addColorStop(1,'#324760')
  c.fillStyle=g;c.fillRect(15,-4.8,19,9.6)
  c.fillStyle='#1d3751';c.fillRect(26,-5,1.2,10)
  c.beginPath();c.ellipse(34,0,2.9,5,0,0,2*PI);c.fillStyle='#07152b';c.fill()
  c.strokeStyle='#a8c7d6';c.lineWidth=1;c.stroke();circle(c,35,0,1.6,'#d6fbff')
  c.restore()
 }
 path(c,top,'#d5c3a3','#ffe1a8')
 path(c,oct(26,-6),'#184272','#ecbc7e',1.2)
 c.save();c.clip();c.rotate(-.27)
 for(let i=-36;i<36;i+=5.4)for(let j=-33;j<33;j+=5){
  c.fillStyle=(Math.abs(i+j)%14)<6?'#3d7ac1':'#2e64a2';c.fillRect(i,j,4.7,4.5)
  c.fillStyle='#addafb81';c.fillRect(i,j,4.7,.55)
 }
 c.restore();path(c,oct(6,-7),'#d7c195','#fce2a9')
 circle(c,0,-8,2.8,'#3268a9');circle(c,-1,-9,1,'#ffffff')
 c.restore()
}
const num=x=>x.toFixed(5)+' s'
export function constellation(el,r,k,step,ts){
 const {c,w,h}=fitted(el);if(!w||!h)return
 bg(c,w,h)
 const small=w<500, s=Math.min(1.25,w/530,h/330),pt=[null,[w*.54,h*.19],[w*.19,h*.68],[w*.81,h*.755]]
 for(let i=1;i<=3;i++){
  const j=i%3+1
  const [x,y]=pt[i],[xx,yy]=pt[j]
  const d=Math.hypot(xx-x,yy-y),a=Math.atan2(yy-y,xx-x)
  const xdir=(xx-x)/d,ydir=(yy-y)/d
  const o=(small?3.4:5.5)
  const ids=[''+i+j,''+j+i]
  ids.forEach((id,dir)=>{
   const light=step[0]===id?sky:step[1]===id?gold:'#568cb3'
   const bright=step.includes(id)
   c.save();c.translate(x,y);c.rotate(a)
   if(dir){c.translate(d,0);c.rotate(PI)}
   const span=d-68*s
   c.translate(34*s,0)
   const sl=Math.min(18,span*.18)
   const pts=[[0,0],[sl,o],[span-sl,o],[span,0]]
   path(c,pts,null,light+'20',bright?10:5)
   path(c,pts,null,bright?light:'#86bdeea8',bright?2:.95)
   const start=span*.39
   path(c,[[start-4.8,o-3.4],[start+3,o],[start-4.8,o+3.4]],null,bright?'#fff':light,1.65)
   const t=(ts/(1000*r.raw[id].tau[k]))%1,pulse=span*t,vv=o*Math.min(1,(span-pulse)/sl,pulse/sl)
   glow(c,pulse,vv,bright?21:11,light+'d9');circle(c,pulse,vv,bright?3.3:2.1,light);circle(c,pulse,vv,1.35,'#fff')
   c.restore()
  })
  const x0=(x+xx)/2,y0=(y+yy)/2
  const xL=j===1?1:i===1?-1:0,yL=i===2?1:-1
  const labelW=small?89:120
  const X=Math.max(labelW/2+3,Math.min(w-labelW/2-3,x0+xL*(small?35:56))),Y=y0+yL*(small&&i!==2?31:small?21:30)
  c.fillStyle='#051629d9';c.beginPath();c.roundRect(X-labelW/2,Y-(small?14:19),labelW,small?30:40,5);c.fill()
  c.font=(small?'10':'13')+'px ui-monospace, monospace';c.textBaseline='middle';c.textAlign='center'
  ids.forEach((id,m)=>{
   c.fillStyle=step[0]===id?sky:step[1]===id?gold:'#acc8e1'
   c.fillText(id[0]+'→'+id[1]+' '+(small?r.raw[id].tau[k].toFixed(4)+' s':num(r.raw[id].tau[k])),X,Y+(m-.5)*(small?13:17)+1)
  })
 }
 for(let i=1;i<=3;i++){
  const [x,y]=pt[i],active=i===r.o.vertex
  const dirs=pt.slice(1).filter(p=>p!==pt[i]).map(([a,b])=>Math.atan2(b-y,a-x))
  spacecraft(c,x,y,s,active?sky:'#97b0e4',dirs)
  const X=x+(i===1?1:i===2?-1:1)*(small?28:45),Y=y+(i===1?-16:10)
  circle(c,X,Y,small?10:13,active?sky:'#172e46');c.lineWidth=1;c.strokeStyle=active?'#d8faff':'#7dacc9';c.stroke()
  c.fillStyle=active?'#0a2941':'#cbe8fc';c.font='600 '+(small?12:15)+'px system-ui';c.textAlign='center';c.fillText(i,X,Y-.5)
 }
}
// Receive epoch at the top. Arrowheads follow physical light travel.
// Outgoing path from the observer is a backwards walk through the samples.
export function timeline(el,current,n,step,ts){
 const {c,w,h}=fitted(el);if(!w||!h)return
 bg(c,w,h)
 c.fillStyle='#031022a8';c.fillRect(0,0,w,h)
 const small=w<490,vertex=current[0][0].id[1]
 const left=small?77:Math.max(119,w*.21),right=w-(small?32:w*.15)
 const top=small?77:95,bottom=h-(small?51:67)
 const xs={[vertex]:(left+right)/2,[current[0][0].id[0]]:left,[current[1][0].id[0]]:right}
 const total=Math.max(...current.map(p=>p[n-1].emit))
 const y=delay=>top+(bottom-top)*delay/total
 const label=(t,x,y,align='center',ink='#b8d1e5',size=small?10:12)=>{
  c.font='500 '+size+'px system-ui';c.textAlign=align;c.textBaseline='middle';c.fillStyle=ink;c.fillText(t,x,y)
 }
 for(const [id,x] of Object.entries(xs)){
  path(c,[[x,top],[x,bottom+4]],null,id===vertex?'#7eabc4':'#4a7192')
  label(id+' 星'+(id===vertex?' · 接收':''),x,top-17,'center','#e6f5fd',small?11:14)
 }
 for(let j=0;j<=n;j++){
  const z=y(total*j/n)
  c.setLineDash([2,5]);path(c,[[left-16,z],[right+16,z]],null,'#49778a98')
  c.setLineDash([])
  const name=j===0?'t':'−'+(total*j/n).toFixed(1)+' s'
  label(name,left-21,z,'right',j===step?'#fbf3d8':'#9dbece')
 }
 for(const [i,seq] of current.entries()){
  const ink=i?gold:sky
  for(let j=0;j<n;j++){
   const {id,emit,delay,tau}=seq[j],active=j===step-1
   const a=xs[id[0]],b=xs[id[1]],x1=y(emit),x2=y(delay)
   c.globalAlpha=j<step?1:.36
   if(active)path(c,[[a,x1],[b,x2]],null,ink+'36',8)
   path(c,[[a,x1],[b,x2]],null,ink,active?3:1.65)
   circle(c,a,x1,active?4:2.8,ink)
   c.save();c.translate((a+b)/2,(x1+x2)/2);c.rotate(Math.atan2(x2-x1,b-a))
   path(c,[[-5,-4],[4,0],[-5,4]],ink)
   c.restore()
   if(active){
    const u=ts/(1000*tau)%1,x=a+(b-a)*u,z=x1+(x2-x1)*u
    glow(c,x,z,15,ink+'a8');circle(c,x,z,2.6,'#fff')
   }
   c.globalAlpha=1
  }
 }
 circle(c,xs[vertex],top,4,'#effbff')
 const v=xs[vertex],off=small?12:19
 current.forEach((s,i)=>label('−'+s[n-1].emit.toFixed(small?3:6)+' s',v+(i?off:-off),bottom+14,i?'left':'right',i?gold:sky))
}
