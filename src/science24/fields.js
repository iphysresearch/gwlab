// Finite-radius quadrupole. Reconstruct at one extraction T, with radial
// interpolation at *equal retarded time*, never across the phase of a chirp.
function decodeVolume24(d){
 function decode({unit,b}){
  const bytes=Uint8Array.from(atob(b),x=>x.charCodeAt(0)),src=new DataView(bytes.buffer)
  return Float64Array.from({length:bytes.length/2},(_,i)=>unit*src.getInt16(2*i,true))
 }
 return {...d,spheres:d.spheres.map(s=>({...s,radius:decode(s.radius),offset:decode(s.offset),modes:decode(s.modes)}))}
}
function fieldTable24(V,W,du){
 function cubic(a,j,t,n=1){
  const b=a[j-n],c=a[j],e=a[j+n],f=a[j+2*n]
  return c+.5*t*(e-b+t*(2*b-5*c+4*e-f+t*(3*(c-e)+f-b)))
 }
 const x=(du-W.u0)/W.du,i=Math.floor(x),s=x-i
 const shells=V.spheres.map(a=>({R:a.r+cubic(a.radius,i,s),u:du+cubic(a.offset,i,s),a}))
 const tab=new Float64Array(4010)
 let pos=1
 for(let j=0;j<=400;++j){
  const R=100+j*.25
  while(pos<shells.length&&shells[pos].R<R)++pos
  if(pos===shells.length)break
  const A=shells[pos-1],B=shells[pos]
  if(R<A.R)continue
  const alpha=(R-A.R)/(B.R-A.R),u=A.u+alpha*(B.u-A.u)
  const m=(u-A.a.u0)/V.step,n=(u-B.a.u0)/V.step,p=Math.floor(m),q=Math.floor(n)
  if(p<1||q<1||p+2>=A.a.n||q+2>=B.a.n)continue
  for(let k=0;k<10;++k)tab[10*j+k]=(1-alpha)*cubic(A.a.modes,p*10+k,m-p,10)+alpha*cubic(B.a.modes,q*10+k,n-q,10)
 }
 return tab
}

async function loadCase24(id,signal){
 const file=cases24()[id]
 let bytes
 if(file.embedded24)bytes=Uint8Array.from(atob(file.embedded24),c=>c.charCodeAt(0))
 else{
  const url=new URL('../components/nr/'+file.file,location.href)
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error('HTTP '+response.status)
  bytes=await response.arrayBuffer()
 }
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==file.sha)throw Error('SHA-256 校验失败')
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const {D,H,W,V}=await new Response(stream).json()
 if(D.sxs!=='SXS:BBH:'+id||V.id!==id||V.spheres.length!==14||W.shells.length!==6||D.rows.length!==3)throw Error('模拟与时钟不匹配')
 return {D,H:decodeHorizons23(H),W,V:decodeVolume24(V)}
}
function worker24(){
 let e
 self.onmessage=ev=>{
  const o=ev.data
  if(o.boot){
   e=new WebAssembly.Instance(new WebAssembly.Module(o.boot)).exports
   return
  }
  if(o.cfg){
   e.configure(...o.cfg)
   o.holes.forEach((b,i)=>e.hole(i,...b))
   if(o.table){e.limits(...o.limits);new Float64Array(e.memory.buffer,e.modes(),4010).set(o.table)}
  }
  const {k,w,h,row,count,fine,id}=o
  e.render(k,w,h,row,count,fine)
  const data=new Uint8ClampedArray(e.memory.buffer,e.pixels(),4*w*count).slice()
  self.postMessage({id,row,count,data},[data.buffer])
 }
}
function createFields24(canvas){
 const c=canvas.getContext('2d'),pool=[],surface=document.createElement('canvas'),buf=surface.getContext('2d')
 const probe=$('mprobe')
 let active,engine
 function resetProbe(){active=null;probe.hidden=true}
 function sample(ev){
  if(!active||ev.buttons)return
  const {cfg,holes,table,w,h,k,extra}=active
  if(!engine)engine=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(fieldWasm24()),x=>x.charCodeAt(0)))).exports
  const e=engine,b=canvas.getBoundingClientRect()
  const [ca,sa,ct,st,pixel,depth]=cfg
  const x=(Math.floor((ev.clientX-b.left)*w/b.width)+.5-w*.5)*pixel
  const y=(Math.floor((ev.clientY-b.top)*h/b.height)+.5-h*.5)*pixel
  e.configure(...cfg);holes.forEach((v,i)=>e.hole(i,...v))
  let label
  if(k===0){
   const fate=e.probe(x,y,.13,320),info=new Float64Array(e.memory.buffer,e.info(),9)
   label=['离开计算域','到达截断面','未判定'][fate]+' · '+(info[0]+1)+' 步 · max |ΔE/E| '+info[1].toExponential(1)
  }else{
   const z=depth*(k===1?8:196),rho=Math.hypot(x,y,z)
   const p=[ca*x+sa*(ct*y+st*z),-sa*x+ca*(ct*y+st*z),ct*z-st*y]
   if(k===1){
    const value=e.strength(...p)
    label=rho>8?'剖面计算域外':value<0?'截断内部':'剖面 · 𝒦 = '+value.toExponential(3)
   }else{
    new Float64Array(e.memory.buffer,e.modes(),4010).set(table)
    e.limits(...extra.limits)
    label=rho<extra.limits[0]||rho>extra.limits[1]?'剖面提取域外':'R/M '+rho.toFixed(1)+' · M² Re Ψ₄ = '+e.wave(...p).toExponential(3)
   }
  }
  probe.textContent=label;probe.hidden=false
 }
 canvas.addEventListener('pointermove',sample)
 canvas.addEventListener('pointerup',sample)
 canvas.addEventListener('pointerleave',ev=>{if(ev.pointerType!=='touch')probe.hidden=true})
 let token=0,job=null,timer,disabled=false,lastKey='',refine
 const status=v=>{canvas.dataset.nrStatus=v}
 function clear(message){
  c.setTransform(1,0,0,1,0,0)
  c.fillStyle='#061421';c.fillRect(0,0,canvas.width,canvas.height)
  if(message){
   c.fillStyle='#b6d2e4';c.textAlign='center'
   c.font=Math.round(13*canvas.width/canvas.clientWidth)+'px system-ui'
   c.fillText(message,canvas.width*.5,canvas.height*.52,canvas.width*.94)
  }
 }
 function hide(dispose=false){
  resetProbe();++token;job=null;clearTimeout(timer);refine=null;lastKey=''
  if(dispose){for(const a of pool)a.terminate();pool.length=0}
 }
 function failed(){
  disabled=true
  const commit=job?.commit
  hide(true);clear('当前浏览器无法计算此视图，请切换至视界或六球波前')
  status('unavailable');commit?.()
 }
 function paint(o){
  const {w,h,extra,k,fine}=o
  surface.width=w;surface.height=h;buf.putImageData(o.pixels,0,0)
  const W=canvas.clientWidth,H=canvas.clientHeight
  c.save();c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  c.drawImage(surface,0,0,W,H)
  const band=c.createLinearGradient(0,0,0,H)
  band.addColorStop(0,'#030c1af0');band.addColorStop(.185,'#030c1a00')
  band.addColorStop(.83,'#030c1a00');band.addColorStop(1,'#030c1af5')
  c.fillStyle=band;c.fillRect(0,0,W,H)
  const y=H-14
  c.fillStyle='#d6ebf5';c.font='11px system-ui';c.textAlign='left'
  if(k===0){
   c.fillText(o.holes.length===1?'Kerr · 遗迹近似':'双体 · 冻结度规',13,y)
   c.textAlign='right';c.fillText(fine?'RK4 · 160 M₀':'光路预览',W-13,y)
  }else{
   const a=k===1?['−4.3','log₁₀ 𝒦','0.5']:['−3.85','M² Re Ψ₄  /  10⁻⁴','+3.85']
   const inks=k===1?['#113f91','#4fdfee','#faab57','#fff4be']:['#70f6ff','#1960be','#081929','#df6423','#ffeb91']
   const width=Math.min(W*.48,210),l=(W-width)/2,g=c.createLinearGradient(l,0,l+width,0)
   inks.forEach((s,i)=>g.addColorStop(i/(inks.length-1),s))
   c.fillStyle=g;c.fillRect(l,y-14,width,4)
   c.fillStyle='#c2d8e9';c.textAlign='center';c.fillText(a[1],W/2,y+3)
   c.textAlign='right';c.fillText(a[0],l-6,y-7);c.textAlign='left';c.fillText(a[2],l+width+6,y-7)
  }
  c.restore()
  Object.assign(canvas.dataset,{frame:String(extra.frame),case:extra.id,mode:extra.mode,ref:String(extra.ref),resolution:w+'×'+h})
  if(fine)active=o
  status(fine?'ready':'preview')
  o.commit?.()
 }
 // At most one stripe per worker in flight. Old stripe replies can only
 // release their worker, never touch a more recent frame or camera angle.
 function send(worker){
  const j=job
  if(worker.busy||!j||j.next>=j.h)return
  const row=j.next,count=Math.min(j.h-row,j.fine?6:9)
  j.next+=count;worker.busy=true
  const p={row,count,w:j.w,h:j.h,k:j.k,id:j.id,fine:j.fine}
  if(worker.version!==j.id){
   Object.assign(p,{cfg:j.cfg,holes:j.holes,table:j.table,limits:j.extra.limits})
   worker.version=j.id
  }
  worker.postMessage(p)
 }
 function boot(){
  if(pool.length)return
  const boot=Uint8Array.from(atob(fieldWasm24()),x=>x.charCodeAt(0))
  const url=URL.createObjectURL(new Blob(['('+worker24.toString()+')()'],{type:'text/javascript'}))
  try{
   for(let i=0;i<Math.min(4,Math.max(1,(navigator.hardwareConcurrency||4)-1));i++){
    const worker=new Worker(url)
    pool.push(worker)
    worker.onerror=failed
    worker.onmessage=e=>{
     const v=e.data,j=job
     worker.busy=false
     if(j&&v.id===j.id){
      j.pixels.data.set(v.data,4*j.w*v.row)
      j.done+=v.count
      if(j.done===j.h){
       job=null;paint(j)
       if(!j.fine&&!j.extra.playing&&lastKey)timer=setTimeout(()=>refine?.(),135)
      }
     }
     send(worker)
    }
    worker.postMessage({boot})
   }
  }finally{URL.revokeObjectURL(url)}
 }
 function draw(ah,k,yaw,tilt,extra){
  const {A,B,C}=ah,holes=(C?[C]:[A,B].filter(Boolean)).map(o=>[o.x,o.y,o.z,o.mass,o.chi[2]])
  const {id,mode,frame,ref,slice,playing}=extra
  const key=[id,mode,frame,ref,yaw,tilt,slice,canvas.width,canvas.height].join('|')
  if(lastKey===key&&canvas.dataset.nrStatus==='ready'){extra.commit?.();return}
  if(lastKey===key&&job&&job.extra.playing===playing){
   job.commit=extra.commit
   return
  }
  hide()
  if(k!==2&&!C&&(!A||!B)){
   clear('这帧缺少视界记录，暂停近区推算')
   status('gap');extra.commit?.();return
  }
  if(disabled){failed();extra.commit?.();return}
  lastKey=key
  const prev=canvas.dataset
  if(!playing&&(prev.case!==id||prev.mode!==mode||+prev.frame!==frame||+prev.ref!==ref))clear()
  status('pending')
  const table=k===2?fieldTable24(extra.V,extra.W,extra.du):null
  function start(fine){
   if(lastKey!==key)return
   const ratio=canvas.clientWidth/canvas.clientHeight
   const h=Math.max(1,Math.round(Math.min(fine?400:k===0?72:108,(fine?820:k===0?168:240)/ratio)))
   const w=Math.max(1,Math.round(h*ratio))
   const size=[18,17,425][k]/Math.min(w,h)
   const cfg=[Math.cos(yaw),Math.sin(yaw),Math.cos(tilt),Math.sin(tilt),size,slice,holes.length]
   job={id:++token,k,w,h,fine,holes,cfg,table,extra,commit:fine?undefined:extra.commit,next:0,done:0,pixels:buf.createImageData(w,h)}
   try{boot();pool.forEach(send)}catch(e){failed()}
  }
  refine=()=>start(1)
  start(0)
 }
 return {hide,draw,busy:()=>!!job}
}
