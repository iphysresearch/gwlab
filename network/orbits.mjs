// Orthographic ecliptic camera. Positions, normals and phase all come from
// the experiment. Planet sizes, light bloom and the bus geometry are glyphs.
import {IDS,AU,c,DAY,YEAR,orbit,earth,direction,defaults,arms,tqPeriod} from './model.mjs'
import {colors} from './chart.mjs'

const pi=Math.PI,turn=2*pi,deg=pi/180,{hypot,sin,cos,abs,max,min,sqrt}=Math
const clamp=(n,lo,hi)=>max(lo,min(n,hi))
const add=(p,q,a=1)=>[p[0]+a*q[0],p[1]+a*q[1],p[2]+a*q[2]]
const sub=(p,q)=>add(p,q,-1)
const mul=(p,s)=>[p[0]*s,p[1]*s,p[2]*s]
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
const unit=p=>mul(p,1/max(1e-15,hypot(...p)))
const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]
const average=p=>mul(add(add(p[0],p[1]),p[2]),1/3)
const spin=(a,r)=>[cos(a)*r,sin(a)*r,0]
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const basis=(az,el)=>{
 const right=[cos(az),sin(az),0],up=[-sin(az)*sin(el),cos(az)*sin(el),cos(el)]
 const view=cross(right,up)
 return p=>[dot(p,right),-dot(p,up),dot(p,view)]
}

function random(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function layer(w,h){
 const node=document.createElement('canvas')
 node.width=w;node.height=h;return node.getContext('2d')
}
function halo(g,x,y,r,color,brightness=.25){
 const radial=g.createRadialGradient(x,y,0,x,y,r)
 radial.addColorStop(0,color);radial.addColorStop(.34,color+'68');radial.addColorStop(1,color+'00')
 g.fillStyle=radial;g.globalAlpha=brightness;g.fillRect(x-r,y-r,2*r,2*r);g.globalAlpha=1
}
function starField(){
 const rand=random(467)
 return Array.from({length:1400},()=>[rand(),rand(),rand()**5,rand()])
}
// Procedural solar photosphere, plus a diffuse corona. Generated once.
function solarDisc(){
 const g=layer(360,360),R=178,r=57,rand=random(73)
 const disk=g.createImageData(360,360),d=disk.data
 for(let y=0,k=0;y<360;y++)for(let x=0;x<360;x++,k+=4){
   const X=(x-R)/r,Y=(y-R)/r,a=Math.atan2(Y,X),u=hypot(X,Y)
   const edge=1+.011*(sin(39*a)+sin(21*a)+sin(75*a))+.022*rand()
   if(u<edge){
     const lum=clamp(sqrt(max(1-u*u,0))+.18*rand()+.04*sin(25*X+sin(46*Y))+.04*sin(37*Y),0,1)
     d[k]=255;d[k+1]=149+104*lum;d[k+2]=32+167*lum**2;d[k+3]=255
   }else{
     const w=.65+.18*cos(12*a)+.09*sin(38*a)+.085*cos(61*a)+.15*rand()
     d[k]=255;d[k+1]=133+40*w;d[k+2]=32;d[k+3]=240*Math.exp(-(u-edge)*4/w)
   }
 }
 g.putImageData(disk,0,0)
 return g.canvas
}

export function createOrbits(canvas,{onSelect=()=>{},onFocus=()=>{}}={}){
 const g=canvas.getContext('2d',{alpha:false})
 const stars=starField(),sun=solarDisc(),pointers=new Map(),trails=new Map()
 const state={t:DAY/2,focus:'all',selected:IDS[0],en:false,wave:true,source:defaults}
 const font='system-ui,"PingFang SC","Microsoft Yahei",sans-serif'
 let W=0,H=0,project,rot,scale,az,el,zoom,hover='',spots=[],labels=[],drawId=0,dead=false
 let drag,oldPair
 const oldTouch=canvas.style.touchAction,oldCursor=canvas.style.cursor
 const originalIndex=canvas.getAttribute('tabindex')
 if(originalIndex===null)canvas.tabIndex=0
 canvas.style.touchAction='none';canvas.style.cursor='grab'
 const label=(zh,en)=>state.en?en:zh
 function reset(){
   zoom=1
   az=-18*deg;el=53*deg
   if(state.focus!=='all'){
     const p=orbit(state.focus,state.t),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])))
     if(n[2]<0)n.forEach((x,i)=>n[i]=-x)
     az=Math.atan2(n[0],-n[1])+.56
     el=52*deg
     if(state.focus==='tianqin'){
       // Select whichever side is closer to the illuminated hemisphere.
       el=28*deg
       if(basis(az,el)(earth(state.t))[2]>0)az+=pi
     }
   }
   repaint()
 }
 function update(change={}){
   const prev=state.focus
   Object.assign(state,change)
   if(!IDS.includes(state.focus))state.focus='all'
   if(change.s&&!change.source)state.source=change.s
   if(change.source||change.s)state.source={...defaults,...state.source}
   if(state.focus!==prev){hover='';reset()}
   repaint()
 }
 function repaint(){if(!dead&&!drawId)drawId=requestAnimationFrame(render)}
 function resize(){
   const rect=canvas.getBoundingClientRect(),ratio=clamp(window.devicePixelRatio||1,1,2)
   W=rect.width;H=rect.height
   if(W<120||H<120)return false
   const w=Math.round(W*ratio),h=Math.round(H*ratio)
   if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
   g.setTransform(w/W,0,0,h/H,0,0)
   g.lineJoin='round';g.lineCap='round'
   return true
 }
 function line(pts,color,width=1,close=false,fill=null){
   g.beginPath();g.moveTo(pts[0][0],pts[0][1])
   for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1])
   if(close)g.closePath()
   if(fill){g.fillStyle=fill;g.fill()}
   if(color){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 }
 function ring([x,y],r,color,width=1,fill=null){
   g.beginPath();g.arc(x,y,r,0,turn)
   if(fill){g.fillStyle=fill;g.fill()}
   if(color){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 }
 function arrow(a,b,color,size){
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
   const tip=t=>[b[0]-size*cos(angle+t),b[1]-size*sin(angle+t)]
   line([tip(-.48),b,tip(.48)],color,1.55)
 }
 function text(str,x,y,color,size=12,align='left',weight=500){
   g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+size+'px '+font
   g.strokeStyle='#05101dd6';g.lineWidth=3;g.strokeText(str,x,y)
   g.fillStyle=color;g.fillText(str,x,y)
 }
 function backdrop(){
   g.fillStyle='#030c18';g.fillRect(0,0,W,H)
   halo(g,W*.66,H*.38,W*.65,'#144165',.46)
   halo(g,W*.04,H*.98,W*.65,'#0b2949',.48)
   const n=min(stars.length,Math.round(W*H/471))
   for(let i=0;i<n;i++){
     const [u,v,a,t]=stars[i]
     const x=((u-az/turn+10)%1)*W,y=((v+el/pi+2)%1)*H,r=.4+a*1.03
     if(a>.84)halo(g,x,y,4+a*2,'#81cafa',.24)
     g.globalAlpha=.22+sqrt(a)*.74;g.fillStyle=t>.91?'#fff5de':t>.27?'#c6e6ff':'#89b5ff'
     g.fillRect(x-r/2,y-r/2,r,r)
   }
   g.globalAlpha=1
 }
 function planet(p,r,light){
   const [x,y]=p
   halo(g,x,y,2.55*r,'#489bff',.64)
   const a=Math.atan2(light[1],light[0]),phase=light[2]/hypot(...light)
   const q=g.createRadialGradient(x+.48*r*cos(a),y+.48*r*sin(a),.06*r,x,y,1.3*r)
   q.addColorStop(0,'#afe9ff');q.addColorStop(.4,'#3682d7');q.addColorStop(1,'#042455')
   ring(p,r,null,0,q)
   g.save();g.translate(x,y);g.beginPath();g.arc(0,0,r,0,turn);g.clip()
   const rand=random(172)
   for(let i=0;i<45;i++){
     const u=(rand()-.5)*sqrt(2),v=(rand()-.5)*2
     g.beginPath();g.ellipse(r*u,r*v,r*(.04+.17*rand()),r*.037,sin(v*pi)*.3,0,turn)
     g.fillStyle=i<26?'#a7fdd75c':'#f7fcffad';g.fill()
   }
   g.rotate(a)
   const night=g.createLinearGradient(r*(-phase-.29),0,r*(-phase+.29),0)
   night.addColorStop(0,'#020c24f2');night.addColorStop(1,'#00102e00')
   g.fillStyle=night;g.fillRect(-r,-r,r*2,r*2)
   g.restore()
   ring(p,r,'#98d6ffab',1)
 }
 function overviewCamera(centers){
   const v=[[0,0,0],...IDS.map(id=>rot(centers[id]))]
   const lo=i=>min(...v.map(p=>p[i])),hi=i=>max(...v.map(p=>p[i]))
   const mid=[(hi(0)+lo(0))/2,(hi(1)+lo(1))/2,0]
   // Zooming out reveals the full orbit. Zooming in targets the active array.
   const target=rot(centers[state.selected]||centers.taiji)
   const origin=add(mul(mid,clamp(zoom*2-1,0,1)),sub(target,mid),clamp(zoom-1,0,1))
   scale=min(W*.59/max(AU*.56,hi(0)-lo(0)),(H-96)/max(AU*.57,hi(1)-lo(1)))*zoom
   const cx=W*.47,cy=H*.49
   project=p=>{const a=rot(p);return [cx+(a[0]-origin[0])*scale,cy+(a[1]-origin[1])*scale,a[2]]}
 }
 function grid(){
   const sh=project([0,0,0])
   for(let i=0;i<24;i++){
     const a=turn*i/24
     line([sh,project(spin(a,1.54*AU))],i%6?'#89b5cf13':'#89b5cf25',.8)
   }
   for(const r of [.25,.50,.75,1,1.25,1.5]){
     const pts=Array.from({length:240},(_,i)=>project(spin(i*turn/240,r*AU)))
     if(r===1){
       line(pts,'#599bc527',5,true)
       line(pts,'#87bbd8aa',1.12,true)
       for(let i=0;i<72;i++){
         const n=i%6===0 ? .015 : .006
         line([project(spin(i*turn/72,(1-n)*AU)),project(spin(i*turn/72,(1+n)*AU))],'#8ab3cf77')
       }
     }else line(pts,'#669dcf24',.85,true)
   }
   const a=turn*state.t/YEAR
   for(const angle of [a,a-20*deg,a+20*deg]){
     g.setLineDash([4,6]);line([sh,project(spin(angle,AU))],'#b2d7f54a',.9);g.setLineDash([])
   }
 }
 // At the ecliptic, phase = 2πf(t + n·r/c) + phase0. Draw its zero
 // contours without rescaling their spacing; fade if less than 12 px apart.
 function wavefronts(){
   const {source,t}=state,n=direction(source),f=source.frequency,s=hypot(n[0],n[1])
   if(s<1e-9||!(f>0)||!(source.amplitude>0))return false
   const normal=[n[0]/s,n[1]/s,0],tangent=[-normal[1],normal[0],0]
   const v=rot(tangent),pitch=c/(f*s),step=abs(sin(el))*pitch*scale/max(1e-10,hypot(v[0],v[1]))
   if(step<=12)return false
   const limit=1.65*AU,m=Math.ceil(limit/pitch)
   const phi=(t*f+(source.phase||0)/360)%1
   g.save()
   g.globalAlpha=clamp((step-12)/44,0,1)
   for(let i=-m;i<=m;i++){
     const d=(i-phi)*pitch
     if(abs(d)>limit)continue
     const center=mul(normal,d),r=sqrt(limit**2-d*d)
     const a=project(add(center,tangent,-r)),b=project(add(center,tangent,r))
     const band=g.createLinearGradient(a[0],a[1],b[0],b[1])
     band.addColorStop(0,'#87c7ff00');band.addColorStop(.46,'#a4cdff87');band.addColorStop(1,'#87c7ff00')
     line([a,b],band,1.1)
     const alpha=g.globalAlpha
     g.globalAlpha=alpha*.13;line([a,b],band,6);g.globalAlpha=alpha
   }
   g.restore();return true
 }
 function solar(p,r){
   halo(g,p[0],p[1],r*6,'#ff9d3d',.39)
   halo(g,p[0],p[1],r*3.3,'#ff7112',.43)
   g.drawImage(sun,p[0]-r*178/57,p[1]-r*178/57,r*360/57,r*360/57)
 }
 function candidateTag(id,anchor,r,str,color,preferred=0,selected=false){
   const size=W<470?12:13
   g.font='600 '+size+'px '+font
   const w=g.measureText(str).width+6,h=18,angles=[0,-.65,.65,-1.22,1.22,pi,pi-.65,pi+.65,pi-1.22,pi+1.22]
   let result,cost=Infinity
   for(const [i,angle] of angles.entries()){
     const a=angle+preferred,d=r+(W<450?10:22)
     const xx=anchor[0]+cos(a)*(d+w/2+2),yy=anchor[1]+sin(a)*(d+h/2)
     const x=clamp(xx,w/2+7,W-w/2-7),y=clamp(yy,38,H-37)
     let loss=(i*.5)+hypot(x-xx,y-yy)*.9
     for(const q of labels){
       const dx=max(0,q.x-x-w/2,x-w/2-q.x-q.w)
       const dy=max(0,q.y-y-h/2,y-h/2-q.y-q.h)
       if(dx<4&&dy<3)loss+=150
     }
     if(loss<cost){cost=loss;result={x:x-w/2,y:y-h/2,w,h}}
   }
   const b=result
   const x=clamp(anchor[0],b.x,b.x+b.w),y=clamp(anchor[1],b.y+2,b.y+b.h-2)
   const u=Math.atan2(y-anchor[1],x-anchor[0])
   if(hypot(y-anchor[1],x-anchor[0])>r+4)line([[anchor[0]+cos(u)*r,anchor[1]+sin(u)*r],[x,y]],color+'aa',.95)
   if(selected){
     line([[b.x+2,b.y+b.h+1],[b.x+b.w-2,b.y+b.h+1]],color,1.4)
   }
   text(str,b.x+3,b.y+b.h/2,color,size,'left',600)
   labels.push(b)
   if(id)spots.push({id,box:b})
 }
 function hitCircle(id,p,r){
   labels.push({x:p[0]-r,y:p[1]-r,w:2*r,h:2*r})
   if(id)spots.push({id,p,r:max(18,r+5)})
 }
 function overview(paths,centers){
   overviewCamera(centers)
   grid()
   const crests=state.wave&&wavefronts()
   const zero=project([0,0,0])
   const pos=Object.fromEntries(IDS.map(id=>[id,project(centers[id])]))
   const d=min(dist(pos.taiji,pos.tianqin),dist(pos.lisa,pos.tianqin),dist(pos.taiji,pos.lisa))
   const sz=clamp(d*.33,11,W<460?17:29)
   const R=clamp(scale*AU*.065,10,34)
   // Apparent glyph size is fixed in screen space. The center dot, never
   // the vertex positions of this miniature, marks the orbit location.
   const draw=IDS.map(id=>({id,q:pos[id],r:sz})).concat({id:'sun',q:zero,r:R})
   draw.sort((a,b)=>a.q[2]-b.q[2])
   const named=[]
   for(const {id,q,r} of draw){
     const [x,y]=q
     if(x<-r||x>W+r||y<-r||y>H+r)continue
     if(id==='sun'){
       solar(q,r)
       hitCircle(null,q,r)
       if(W>350)named.push(()=>candidateTag(null,q,r+5,label('太阳','Sun'),'#ffe5ad',pi*.62))
       continue
     }
     const body=id==='tianqin',color=colors[id],selected=id===state.selected
     const hi=hover===id
     halo(g,x,y,r*2.2,color,hi ? .42 : .21)
     const p=paths[id].map(s=>rot(sub(s,centers[id]))).map(v=>[x+v[0]*r*sqrt(3)/arms[id],y+v[1]*r*sqrt(3)/arms[id],v[2]])
     const weight=hi?2.4:selected?2:1.55
     line(p,color+'38',weight+3,true,color+'20')
     line(p,color,weight,true)
     if(body)planet(q,max(4,r*.36),rot(mul(centers[id],-1)))
     else ring(q,2.1,'#082330',.8,color)
     for(const node of p){
       ring(node,hi?4.4:3.3,color,1.7,'#082332')
       ring(node,1.55,null,0,'#ffffff')
     }
     if(hi||selected){
       g.setLineDash([2,5]);ring(q,r+6,color+'98',1);g.setLineDash([])
     }
     // The thin annulus indicates expected availability at this epoch.
     // Leave velocities, positions, and the optical links untouched.
     if(state.availability){
       const level=state.availability[id]
       ring(q,r+10,'#799fb84d',1)
       if(level>0){
         g.beginPath();g.arc(x,y,r+10,-pi/2,turn*level-pi/2)
         g.lineWidth=2.2;g.strokeStyle=color;g.stroke()
       }
     }
     hitCircle(id,q,r+4)
     const str=body?label('天琴 · 地球',W<460?'TianQin':'TianQin · Earth'):id==='taiji'?label('太极','Taiji'):'LISA'
     named.unshift(()=>candidateTag(id,q,r+11,str,color,x>W*.83?pi:0,selected||hi))
   }
   for(const name of named)name()
   return crests
 }
 // Low-poly optical buses. The two telescopes point along the actual arms.
 // The array plane fixes the silhouette, not a simulated attitude controller.
 function bus(p,dirs,r,color){
   const n=unit(cross(...dirs)),local=unit(add(...dirs)),side=unit(cross(n,local))
   const top=dot(n,[0,0,1])>0?n:mul(n,-1)
   function pt(v){return [p[0]+r*v[0],p[1]+r*v[1]]}
   function oct(h,s=1){
     return Array.from({length:8},(_,i)=>{
       const a=turn*(i+.5)/8
       return pt(add(add(mul(top,h),local,s*cos(a)),side,s*sin(a)))
     })
   }
   const upper=oct(.29),lower=oct(-.29)
   const drawTube=a=>{
     const pipe=[pt(mul(a,.62)),pt(mul(a,1.48))]
     line(pipe,'#08172a',r*.44);line(pipe,'#668095',r*.34);line(pipe,'#e1eff8',r*.16)
     ring(pipe[1],r*.138,color,r*.095,'#0a2032')
   }
   line(lower,'#7993aa',1,true,'#172b43')
   for(const a of dirs)if(a[2]<0)drawTube(a)
   for(let i=0;i<8;i++){
     const a=turn*(i+1)/8,d=add(mul(local,cos(a)),side,sin(a))
     if(d[2]<=0)continue
     const j=(i+1)%8
     line([upper[i],upper[j],lower[j],lower[i]],'#1e354b',.7,true,['#a3b5c3','#c1a476','#6b899b','#9b804e'][i%4])
   }
   line(upper,'#ffe1a6',1,true,'#c9934d')
   const panel=oct(.31,.87)
   line(panel,'#d5e9fa',.8,true,'#11477d')
   for(let i=-3;i<=3;i++){
     const length=sqrt(.81**2-(i*.21)**2)
     for(const [u,v] of [[local,side],[side,local]]){
       const origin=add(mul(top,.32),u,i*.21)
       line([pt(add(origin,v,-length)),pt(add(origin,v,length))],'#a3dbff8c',.65)
     }
   }
   for(const a of dirs)if(a[2]>=0)drawTube(a)
 }
 function past(id){
   // Sample each relative trajectory once per period. Remove the center
   // separately at each epoch, including Earth's common motion for TianQin.
   if(trails.has(id))return trails.get(id)
   const dt=id==='tianqin'?tqPeriod:YEAR
   const p=Array.from({length:240},(_,i)=>{
     const arr=orbit(id,i*dt/240),mid=average(arr)
     return arr.map(q=>sub(q,mid))
   })
   const result={p,dt};trails.set(id,result);return result
 }
 function detail(id,paths,centers){
   const base=centers[id],color=colors[id],L=arms[id]
   const span=min(W-69,H-75)
   scale=span*.782/L*zoom
   const X=W*.50,Y=H*.50
   const screen=q=>{
     const v=rot(q)
     return [X+v[0]*scale,Y+v[1]*scale,v[2]]
   }
   project=p=>screen(sub(p,base))
   const {p,dt}=past(id)
   const index=Math.floor((state.t/dt%1+1)%1*p.length)
   const found=id==='tianqin'
   for(let i=0;i<(found?1:3);i++){
     const pts=p.map(row=>screen(row[i]))
     line(pts,color+'3f',1.1,true)
     for(let j=0;j<6;j++){
       const k=index-j*5+p.length
       line(Array.from({length:6},(_,l)=>pts[(k-l)%p.length]),color+[ 'b8','98','78','58','48','38' ][j],1.6)
     }
   }
   const pts=paths[id].map(project)
   const busR=clamp(span*.064,7,24)
   const x0=[X,Y,0]
   if(found)planet(x0,busR*1.08,rot(mul(earth(state.t),-1)))
   else {
     line([[X-6,Y],[X+6,Y]],'#b6dfff66')
     line([[X,Y-6],[X,Y+6]],'#b6dfff66')
     ring(x0,10,'#b6dfff33')
   }
   line(pts,color+'12',9,true,color+'0c')
   line(pts,color+'50',3.1,true)
   line(pts,color,1.2,true)
   for(let i=0;i<3;i++){
     const a=pts[i],b=pts[(i+1)%3]
     if(dist(a,b)<4.6*busR)continue
     // Both transmissions use the same optical arm in this geometry view.
     for(const u of [.39,.61]){
       const to=add(a,sub(b,a),u)
       arrow(u<.5?b:a,to,'#ebffff',6)
     }
   }
   const which=[0,1,2].sort((a,b)=>pts[a][2]-pts[b][2])
   for(const i of which){
     const dirs=[1,2].map(k=>rot(unit(sub(paths[id][(i+k)%3],paths[id][i]))))
     halo(g,pts[i][0],pts[i][1],busR*2.6,color,.21)
     bus(pts[i],dirs,busR,color)
     hitCircle(id,pts[i],busR*1.3)
   }
   for(const i of which){
     const [x,y]=pts[i]
     if(x>0&&x<W&&y>0&&y<H)candidateTag(id,pts[i],busR*1.2,String(i+1),color,Math.atan2(y-Y,x-X))
   }
 }
 function instruments(overview,crests){
   const small=W<530
   const pale='#96b4cd',white='#d3eafb'
   if(state.wave){
     const k=rot(mul(direction(state.source),-1))
     const point=[22,22],r=hypot(k[0],k[1]),a=Math.atan2(k[1],k[0])
     ring(point,12,'#afcff469',1,'#0a233e')
     if(r>.14){
       const start=[22-8*cos(a),22-8*sin(a)],tip=[22+8*cos(a),22+8*sin(a)]
       line([start,tip],white,1.4);arrow(start,tip,white,5)
     }else if(k[2]>0)ring(point,2,null,0,white)
     else {line([[18,18],[26,26]],white);line([[26,18],[18,26]],white)}
     text(small?'GW':label('引力波传播','GW propagation'),40,22,white,11)
   }
   const note=overview?label('星座与天体已放大','Bodies and arrays enlarged'):
      state.focus==='tianqin'?label('地心轨道 · 地球与卫星放大','Geocentric · Earth and craft enlarged'):
      label('相对质心轨迹 · 卫星放大','Barycentric tracks · Craft enlarged')
   if(W>270)text(note,W-13,22,pale,small?10:11,'right')
   const o=[31,H-32],placed=[]
   for(let i=0;i<3;i++){
     const v=rot([Number(i===0),Number(i===1),Number(i===2)])
     const tip=[o[0]+17*v[0],o[1]+17*v[1]]
     line([o,tip],pale,1.15)
     if(hypot(v[0],v[1])<.22)continue
     const a=Math.atan2(v[1],v[0])
     let marker
     for(const delta of [0,.55,-.55,1.1,-1.1]){
       marker=[o[0]+23*cos(a+delta),o[1]+23*sin(a+delta)]
       if(!placed.some(x=>dist(x,marker)<11))break
     }
     text('xyz'[i],...marker,white,10,'center')
     placed.push(marker)
   }
   const sun=overview?AU:1000,u=min(112,W*.26)/scale/sun
   const q=10**Math.floor(Math.log10(u))
   const value=q*(u>=5*q?5:u>=2*q?2:1)
   const len=value*sun*scale,X=W-16,Y=H-15
   const caption=overview?Number(value.toPrecision(2))+' AU':Math.round(value).toLocaleString('en-US')+' km'
   line([[X-len,Y-4],[X-len,Y],[X,Y],[X,Y-4]],pale,1.2)
   text(caption,X-len/2,Y-12,white,11,'center')
   if(overview&&state.wave&&!small){
     const note=crests?label('黄道面等相位线','Equal phase on the ecliptic'):
        label('投影间距无法分辨','Phase spacing unresolved')
     text(note,W*.5,H-19,pale,11,'center')
   }
   canvas.dataset.crests=String(crests)
 }
 function render(){
   drawId=0
   if(dead||!resize())return
   spots=[]
   labels=[
     {x:0,y:H-64,w:62,h:64},
     {x:W-min(112,W*.26)-24,y:H-37,w:130,h:37},
     {x:0,y:0,w:W,h:31}
   ]
   rot=basis(az,el)
   backdrop()
   const paths={},centers={}
   for(const id of IDS){paths[id]=orbit(id,state.t);centers[id]=average(paths[id])}
   const all=state.focus==='all'
   let crests=false
   if(all)crests=overview(paths,centers)
   else detail(state.focus,paths,centers)
   instruments(all,crests)
   canvas.dataset.focus=state.focus
   canvas.dataset.zoom=zoom.toFixed(3)
   canvas.dataset.azimuth=(az/deg).toFixed(2)
   canvas.dataset.elevation=(el/deg).toFixed(2)
   canvas.dataset.epoch=String(state.t)
 }
 function pick(x,y){
   const bounds=canvas.getBoundingClientRect()
   x-=bounds.left;y-=bounds.top
   let best='',d=Infinity
   for(const {id,p,r,box} of spots){
     if(box){
       if(x>=box.x-3&&x<=box.x+box.w+3&&y>=box.y-4&&y<=box.y+box.h+4)return id
     }else{
       const h=hypot(x-p[0],y-p[1])
       if(h<=r&&h<=d){best=id;d=h}
     }
   }
   return best
 }
 function orbitBy(dx,dy){
   az=(az-dx)%turn;el=clamp(el+dy,-1.536,1.536)
   repaint()
 }
 function dolly(f){zoom=clamp(zoom*f,.36,2);repaint()}
 const ac=new AbortController(),listen=(type,fn,options)=>canvas.addEventListener(type,fn,{...options,signal:ac.signal})
 listen('pointerdown',e=>{
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,[e.clientX,e.clientY])
   if(pointers.size===1)drag={x:e.clientX,y:e.clientY,clicked:true}
   else{
     if(drag)drag.clicked=false
     oldPair=dist(...pointers.values())
   }
   canvas.style.cursor='grabbing'
 })
 listen('pointermove',e=>{
   const x=e.clientX,y=e.clientY,id=e.pointerId
   if(!pointers.has(id)){
     const found=pick(x,y)
     if(found!==hover){hover=found;canvas.style.cursor=hover?'pointer':'grab';repaint()}
     return
   }
   const [px,py]=pointers.get(id)
   pointers.set(id,[x,y])
   if(pointers.size>=2){
     const pair=dist(...pointers.values())
     if(oldPair>1)dolly(pair/oldPair)
     oldPair=pair
   }else if(drag){
     if(hypot(x-drag.x,y-drag.y)>4)drag.clicked=false
     if(!drag.clicked)orbitBy((x-px)*.008,(y-py)*.008)
   }
 })
 function release(e){
   if(!pointers.delete(e.pointerId))return
   if(e.type==='pointerup'&&drag?.clicked){
     const id=pick(e.clientX,e.clientY)
     if(id)onSelect(id)
   }
   if(!pointers.size){drag=null;canvas.style.cursor='grab'}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(event,release)
 listen('pointerleave',()=>{if(hover){hover='';repaint()}})
 listen('dblclick',e=>{
   const id=pick(e.clientX,e.clientY)
   if(state.focus!=='all')onFocus('all')
   else if(id)onFocus(id)
   else reset()
 })
 listen('wheel',e=>{
   if(e.ctrlKey)return
   e.preventDefault()
   dolly(Math.exp(clamp(-e.deltaY*(e.deltaMode ? .035 : .0018),-.34,.34)))
 },{passive:false})
 listen('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return
   switch(e.key){
     case 'ArrowLeft':orbitBy(-.12,0);break
     case 'ArrowRight':orbitBy(.12,0);break
     case 'ArrowUp':orbitBy(0,-.12);break
     case 'ArrowDown':orbitBy(0,.12);break
     case '+':case '=':dolly(1.13);break
     case '-':dolly(1/1.13);break
     case 'Home':reset();break
     case 'Enter':onFocus(state.focus==='all'?state.selected:'all');break
     default:return
   }
   e.preventDefault()
 })
 const observer=new ResizeObserver(repaint)
 observer.observe(canvas)
 reset()
 return {update,reset,destroy(){
   dead=true;cancelAnimationFrame(drawId);observer.disconnect();ac.abort()
   canvas.style.touchAction=oldTouch;canvas.style.cursor=oldCursor
   if(originalIndex===null)canvas.removeAttribute('tabindex')
 }}
}
