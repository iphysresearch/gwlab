// Real inertial-coordinate apparent-horizon meshes. Orthographic camera, software
// z-buffer with interpolated curvature, no lighting-dependent change of hue.
function createNR23(canvas,H,fields){
 const c=canvas.getContext('2d'),tau=2*Math.PI
 let w=0,h=0,scale=0,yaw=.42,tilt=.77,drag,last,tex,buf,depth,pixels,project
 const clip=(x,a,b)=>Math.max(a,Math.min(b,x))
 const palettes={
  ricci:[[-1.35,99,80,185],[0,47,133,201],[.6,45,202,207],[1.3,112,223,194],[2,254,222,134],[2.8,253,142,67],[4,228,72,56],[10.2,135,37,84]],
  enn:[[-5,92,49,146],[-2,72,93,187],[-1.4,45,145,221],[-1,53,210,235],[-.65,122,232,190],[-.35,244,219,131],[0,252,128,76],[.6,229,54,83]]
 }
 function color(k,x){
  const p=palettes[k]
  let j=0
  while(j<p.length-2&&p[j+1][0]<x)j++
  const a=p[j],b=p[j+1],t=clip((x-a[0])/(b[0]-a[0]),0,1)
  return [1,2,3].map(f=>a[f]+(b[f]-a[f])*t)
 }
 const tables={}
 for(const k of Object.keys(palettes)){
   const p=palettes[k],lo=p[0][0],hi=p[p.length-1][0]
   tables[k]={lo,hi,v:Array.from({length:2049},(_,j)=>color(k,lo+j*(hi-lo)/2048))}
 }
 function resize(){
  const d=Math.min(2,devicePixelRatio||1),cw=canvas.clientWidth,ch=canvas.clientHeight
  if(!cw||!ch)return false
  if(w===cw&&h===ch&&canvas.width===Math.round(cw*d))return true
  w=cw;h=ch;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  scale=canvas.width/w;buf=document.createElement('canvas');buf.width=canvas.width;buf.height=canvas.height
  pixels=buf.getContext('2d').createImageData(buf.width,buf.height)
  depth=new Float32Array(buf.width*buf.height)
  tex=document.createElement('canvas');tex.width=buf.width;tex.height=buf.height
  const g=tex.getContext('2d')
  g.scale(scale,scale)
  const glow=g.createRadialGradient(w*.48,h*.43,0,w*.49,h*.48,.59*Math.hypot(w,h))
  glow.addColorStop(0,'#153344');glow.addColorStop(.56,'#071929');glow.addColorStop(1,'#040d18')
  g.fillStyle=glow;g.fillRect(0,0,w,h)
  let seed=954
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<w*h/730;i++){
   g.fillStyle='rgba(183,225,253,'+(.10+.43*rnd())+')'
   g.beginPath();g.arc(rnd()*w,rnd()*h,rnd()**6*.84+.25,0,tau);g.fill()
  }
  return true
 }
 function line(pts,stroke,lw=1){
  c.beginPath();for(const p of pts)c.lineTo(p[0],p[1]);c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()
 }
 function text(s,x,y,col='#afcddf',align='left',size=11){
  c.fillStyle=col;c.textAlign=align;c.font=size+'px system-ui';c.fillText(s,x,y)
 }
 function paintGrid(t,u){
  c.save()
  const radial=14,fade='rgba(142,188,207,'
  for(let i=1;i<radial;i++){
   const pts=[]
   for(let j=0;j<=128;j++)pts.push(project(i*Math.cos(tau*j/128),i*Math.sin(tau*j/128),0))
   line(pts,fade+(i%2?.067:.135)+')',.8)
  }
  for(let i=0;i<24;i++){
    const p=i*tau/24
    line([project(0,0,0),project(radial*Math.cos(p),radial*Math.sin(p),0)],fade+(i%6?.075:.22)+')',.7)
  }
  const shade=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.31,w/2,h/2,Math.hypot(w,h)*.55)
  shade.addColorStop(0,'#060f1b00');shade.addColorStop(1,'#030b16d9')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  for(const k of ['A','B']){
   let prev
   const end=Math.min(t,H[k].end),age=t-end
   if(age>35)continue
   for(let j=0;j<=160;j++){
    const f=j/160,s=H.center(end-190*(1-f),k)
    if(!s)continue
    const p=project(...s)
    if(prev){
     c.globalAlpha=(1-age/35)*f**1.6
     const ink=k==='A'?'#78ddff':'#ffb76e'
     line([prev,p],ink,.6+1.2*f)
     if(j%12===0){c.fillStyle=ink;c.beginPath();c.arc(p[0],p[1],1.7,0,tau);c.fill()}
    }
    prev=p
   }
  }
  c.restore()
 }
 function mesh(o,k,translucent){
  const {nt,np,xyz}=o,ct=tables[k],values=o[k],b=buf.width,px=pixels.data
  const V=Array.from({length:nt*np},(_,j)=>{
   const p=project(xyz[j*3],xyz[j*3+1],xyz[j*3+2])
   return {x:p[0]*scale,y:p[1]*scale,z:p[2]*scale,v:values[j],i:Math.floor(j/np),j:j%np}
  })
  const at=(i,j)=>V[clip(i,0,nt-1)*np+(j+np)%np]
  function normal(p,q,a,b){
    const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,u=b.x-a.x,v=b.y-a.y,w=b.z-a.z
    let nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    const l=(nz<0?-1:1)/Math.max(.00001,Math.hypot(nx,ny,nz))
    nx*=l;ny*=l;nz*=l
    return .61+.34*Math.max(0,.76*nz-.29*nx-.57*ny)+.26*(1-nz)**3
  }
  for(const p of V){
   const i=p.i,j=p.j,k=clip(i,1,nt-2)
   p.l=normal(at(i-1,j),at(i+1,j),at(k,j-1),at(k,j+1))
  }
  const gridStep=Math.max(2,Math.round(np/12))
  function tri(a,b1,d,j){
   const x=b1.x-a.x,y=b1.y-a.y,r=d.x-a.x,s=d.y-a.y,det=x*s-r*y
   if(Math.abs(det)<1e-6)return
   const x1=Math.max(0,Math.floor(Math.min(a.x,b1.x,d.x))),x2=Math.min(b-1,Math.ceil(Math.max(a.x,b1.x,d.x)))
   const y1=Math.max(0,Math.floor(Math.min(a.y,b1.y,d.y))),y2=Math.min(buf.height-1,Math.ceil(Math.max(a.y,b1.y,d.y)))
   const aj=a.j<j?np:a.j,bj=b1.j<j?np:b1.j,dj=d.j<j?np:d.j
   for(let iy=y1;iy<=y2;iy++)for(let ix=x1;ix<=x2;ix++){
    const q=ix+.5-a.x,z=iy+.5-a.y
    const B=(q*s-z*r)/det,D=(z*x-q*y)/det,A=1-B-D
    if(B<-.0001||D<-.0001||A<-.0001)continue
    const id=iy*b+ix,dz=A*a.z+B*b1.z+D*d.z
    if(dz<depth[id])continue
    depth[id]=dz
    const value=A*a.v+B*b1.v+D*d.v
    const rgb=ct.v[clip(Math.round(2048*(value-ct.lo)/(ct.hi-ct.lo)),0,2048)]
    const u=(A*a.i+B*b1.i+D*d.i)/(nt-1)*8,v=(A*aj+B*bj+D*dj)/gridStep
    const grid=Math.max(0,1-22*Math.min(Math.abs(u-Math.round(u)),Math.abs(v-Math.round(v))))
    const light=A*a.l+B*b1.l+D*d.l
    const alpha=translucent?.36+.48*grid:1
    const off=id*4
    for(let l=0;l<3;l++)px[off+l]=light*rgb[l]+grid*23
    px[off+3]=255*alpha
   }
  }
  for(let i=0;i<nt-1;i++)for(let j=0;j<np;j++){
    const a=at(i,j),b=at(i+1,j),d=at(i,j+1),e=at(i+1,j+1)
    tri(a,b,d,j);tri(b,e,d,j)
  }
 }
 function wave(t,ex,limit){
  // Actual six separate shells, represented by equatorial cuts. No radial interpolation.
  const radius=Math.min(w*.455,(h-82)/2/Math.max(.51,Math.abs(Math.cos(tilt))))
  const unit=radius/202
  const ct=Math.cos(Math.min(tilt,1.36))
  const point=(phi,r)=>[w*.495+unit*r*Math.cos(phi+yaw),h*.51+unit*r*Math.sin(phi+yaw)*ct]
  for(let j=0;j<24;j++){
   let a=j*tau/24
   line([point(a,87),point(a,195)],j%6?'#88a9c535':'#b2d0e870',.75)
  }
  for(const shell of ex.rings){
   const r=shell.R
   const N=168
   for(let j=0;j<N;j++){
    const a=tau*j/N,b=tau*(j+1)/N+.003
    const v=(shell.re*Math.cos(a+b)-shell.im*Math.sin(a+b))/limit
    const s=Math.min(1,Math.abs(v))
    const base=v>0?[254,171,82]:[96,200,249]
    c.beginPath()
    for(const [p,q] of [[a,r-5.5],[a,r+5.5],[b,r+5.5],[b,r-5.5]])c.lineTo(...point(p,q))
    c.closePath();c.fillStyle='rgb('+[27,52,75].map((x,i)=>Math.round(x+(base[i]-x)*s)).join(',')+')';c.fill()
    line([point(a,r+5.5),point(b,r+5.5)],'rgba(191,225,255,'+(.18+.49*s)+')',.7)
   }
  }
  const r=ex.rings[0].R,ro=ex.rings.at(-1).R
  const y=h*.51,x=w*.495
  text('100',x+r*unit-9,y+4,'#abccdc','right')
  if(x+ro*unit+29<w)text(String(ex.rings.at(-1).r),x+ro*unit+10,y+4)
  text('ℓ = m = 2',x,y-3,'#eaf6ff','center',w<420?11:14)
  if(w>340)text('6 个提取球',x,y+15,'#a0bdce','center')
  const cx=w/2,cy=h-18,lw=Math.min(87,w*.175),bar=c.createLinearGradient(cx-lw,0,cx+lw,0)
  bar.addColorStop(0,'#60c8f9');bar.addColorStop(.5,'#1b344b');bar.addColorStop(1,'#feab52')
  c.fillStyle=bar;c.fillRect(cx-lw,cy-4,lw*2,5)
  text('−'+limit.toFixed(3),cx-lw-8,cy+2,'#9bd3fd','right');text('+'+limit.toFixed(3),cx+lw+8,cy+2,'#fed8ab')
 }
 function draw(t,model,k,ex,limit,extra){
  last=[t,model,k,ex,limit,{...extra,playing:false,commit:null}]
  if(!resize())return
  const {A,B,C}=model
  if(zMode25(k))return fields.zdraw(yaw,tilt,extra)
  const kind=['rays','volume','radiation'].indexOf(k)
  if(kind>=0)return fields.draw(model,kind,yaw,tilt,extra)
  fields.hide()
  Object.assign(canvas.dataset,{frame:String(extra.frame),case:extra.id,mode:k,ref:String(extra.ref),nrStatus:'ready'})
  if(k!=='wave'&&!A&&!B&&!C){
   c.setTransform(scale,0,0,scale,0,0);c.drawImage(tex,0,0,w,h)
   text('这帧缺少视界记录',w/2,h/2,'#ffd499','center',15)
   canvas.dataset.nrStatus='gap'
   return
  }
  // Follow the system with a labelled scale, without changing relative geometry.
  const end=Math.min(t,H.A.end),pa=H.center(end,'A'),pb=H.center(end,'B')
  const sep=pa&&pb?Math.hypot(...pa.map((v,i)=>v-pb[i])):1.8
  const diam=Math.max(4.85,sep*1.24+2.15)
  const ct=Math.cos(tilt),st=Math.sin(tilt),ca=Math.cos(yaw),sa=Math.sin(yaw)
  const u=Math.min(w-34,(h-68)/Math.max(.65,Math.abs(ct)+.12))/diam
  project=(x,y,z)=>[w*.5+(x*ca-y*sa)*u,h*.495+((x*sa+y*ca)*ct-z*st)*u,((x*sa+y*ca)*st+z*ct)*u]
  c.setTransform(scale,0,0,scale,0,0);c.drawImage(tex,0,0,w,h)
  if(k==="wave")return wave(t,ex,limit)
  paintGrid(t,u)
  const layers=C&&A?[[A,B],[C]]:[C?[C]:[A,B]]
  layers.forEach((list,idx)=>{
    depth.fill(-Infinity);pixels.data.fill(0)
    for(const o of list)if(o)mesh(o,k,idx===1)
    buf.getContext('2d').putImageData(pixels,0,0)
    c.drawImage(buf,0,0,w,h)
  })
  for(const [key,o] of Object.entries(model)){
    if(!o||!['A','B','C'].includes(key)||(C&&key!=='C'))continue
    const p=project(o.x,o.y,o.z)
    let r=0
    for(let j=0;j<o.xyz.length;j+=3){
     const q=project(o.xyz[j],o.xyz[j+1],o.xyz[j+2])
     r=Math.max(r,Math.hypot(p[0]-q[0],p[1]-q[1]))
    }
    const side=p[0]>w/2||key==='C'?1:-1
    const x=clip(p[0]+side*(r+21),14,w-14),y=clip(p[1]-.4*r-8,50,h-42)
    const ink=key==='A'?'#87e7ff':key==='B'?'#ffc17e':'#e3edff'
    line([[p[0]+side*r*.72,p[1]-r*.38],[x-side*6,y+1]],ink+'a0')
    text(key,x,y+4,ink,'center',13)
  }
  const y=h-18,unit=Math.max(1,Math.floor(Math.min(105,w*.20)/u))
  if(w>405||unit*u<78){
   const x=16
   line([[x,y-4],[x,y],[x+u*unit,y],[x+u*unit,y-4]],'#a6c9d9',1.2)
   text(unit+' M₀',x+unit*u/2,y-7,'#b6d3e1','center')
  }
  const pal=palettes[k],table=tables[k],lw=Math.min(w*.35,170),x=w-lw-22
  const bar=c.createLinearGradient(x,0,x+lw,0)
  for(const a of pal)bar.addColorStop((a[0]-table.lo)/(table.hi-table.lo),'rgb('+a.slice(1).join(',')+')')
  c.fillStyle=bar;c.fillRect(x,y-15,lw,5)
  text(String(table.lo),x,y+3,undefined,'center',10);text(String(table.hi),x+lw,y+3,undefined,'center',10)
  text(k==='ricci'?'M₀² ⁽²⁾R':'M₀² Eₙₙ',x+lw/2,y+3,'#e6f6fc','center',11)
 }
 canvas.onpointerdown=e=>{
  if(e.button||drag)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,yaw,tilt,id:e.pointerId}
 }
 canvas.onpointermove=e=>{
  if(drag&&e.pointerId===drag.id){
   yaw=drag.yaw+5*(e.clientX-drag.x)/w
   tilt=clip(drag.tilt+3*(e.clientY-drag.y)/h,.01,last?.[2]==='wave'?1.36:Math.PI-.01)
   if(last)draw(...last)
  }
 }
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null}
 canvas.ondblclick=()=>{yaw=.42;tilt=.77;if(last)draw(...last)}
 canvas.style.touchAction='none';canvas.style.cursor='grab'
 return {draw,angle:(az,polar)=>{yaw=az;tilt=polar},setCase:h=>{H=h}}
}
