// Clock in units of the sum of initial puncture masses. Zero time on the
// comparison axis is the SXS |h22| peak. Only the two Psi4 peaks are aligned.
const clock25=study26.runs.base
const zMode25=k=>k==='dynamic'||k==='mots'||k==='curved'
const zOrigin25=D=>(key26()==='target'?clock26():clock25).peaks['5']-(D.peakPsiU-D.peakU)
const zEnd25=()=>clock26().times.at(-1)
function engine25(){
 let e,job
 async function init({url,m,wasm}){
  const response=await fetch(url)
  if(!response.ok)throw Error('HTTP '+response.status)
  const bytes=await response.arrayBuffer()
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
  if(hash!==m.sha256||m.bytes!==bytes.byteLength)throw Error('度规文件校验失败')
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw=new Uint8Array(await new Response(stream).arrayBuffer())
  const N=m.nodes||41,n=((N+1)/2)*N*N,L=m.times.length*11*n
  if(raw.length!==L*2||m.times.length>84)throw Error('度规尺寸不符')
  e=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
  if(e.layout(N,m.times.length)!==11*n)throw Error('网格布局不支持')
  new Float64Array(e.memory.buffer,e.clockptr(),m.times.length).set(m.times)
  const grid=new Int16Array(e.memory.buffer,e.grid(),L)
  for(let t=0,r=0;t<m.times.length;t++)for(let f=0;f<11;f++)for(let i=0;i<n;i++,r++){
   const a=(t*n+i)*11+f
   grid[a]=(raw[r]|raw[r+L]<<8)+(t?grid[a-n*11]:0)
  }
  postMessage({ready:true})
 }
 function work(j){
  if(job!==j)return
  const {rays,w,h,step,id}=j
  const count=Math.min(h-j.row,Math.max(2,Math.floor((rays?1400:5200)/w)))
  e.render(+rays,w,h,j.row,count,step)
  j.row+=count
  if(j.row<h){setTimeout(()=>work(j),0);return}
  const image=new Uint8ClampedArray(e.memory.buffer,e.pixels(),w*h*4).slice()
  postMessage({id,image,w,h,fine:j.fine},[image.buffer])
 }
 onmessage=({data:j})=>{
  if(j.url)return init(j).catch(err=>postMessage({error:err.message}))
  if(j.stop){job=null;return}
  if(j.probe){
   if(!job||job.id!==j.id)return
   const {rays,w,h,cfg}=job,[nt,t,ca,sa,ct,st,scale,clip]=cfg
   const x=(j.x-.5)*w*scale,y=(j.y-.5)*h*scale
   let label
   if(rays){
    const fate=e.probe(x,y,job.step)
    const [s,r]=new Float64Array(e.memory.buffer,e.info(),2)
    label=['出射球','低 lapse 截断','初始切片','网格外'][fate]+' · ΔT '+(t-s).toFixed(2)+' M · r最小 '+r.toFixed(2)+' M'
   }else{
    const z=clip*5.6,p=e.sample(ca*x+sa*(ct*y+st*z),-sa*x+ca*(ct*y+st*z),ct*z-st*y)
    label=p<=-20?'剖面无有效数据':'剖面 · log₁₀ 𝒦 = '+p.toFixed(3)
   }
   return postMessage({id:j.id,probe:label})
  }
  job=j
  e.setup(...j.cfg)
  work(j)
 }
}
function fields25(canvas){
 const f=createFields24(canvas),c=canvas.getContext('2d'),probe=$('mprobe'),pic=document.createElement('canvas')
 let worker,workerRun,ready=false,id=0,current,timer,active=false,hover=false
 function clear(message){
  c.setTransform(1,0,0,1,0,0)
  c.fillStyle='#061322';c.fillRect(0,0,canvas.width,canvas.height)
  c.fillStyle='#d0e6f8';c.font=Math.round(14*canvas.height/canvas.clientHeight)+'px system-ui'
  c.textAlign='center';c.fillText(message,canvas.width/2,canvas.height/2,canvas.width*.95)
 }
 function reset(dispose){
  if(active){delete canvas.dataset.surface;delete canvas.dataset.zt;delete canvas.dataset.resolution;clearTimeout(timer);current=null;active=false;probe.hidden=true;worker?.postMessage({stop:true})}
  if(dispose){worker?.terminate();worker=null;ready=false}
 }
 function fail(msg){
  if(active){
   current.pending=false;canvas.dataset.nrStatus='failed'
   clear('时变网格不可用 · '+msg+' · 可切换至视界');current.args.commit?.()
  }
  reset(true)
 }
 function paint({id:n,w,h,fine,image}){
  const j=current
  if(!j||j.id!==n)return
  pic.width=w;pic.height=h;pic.getContext('2d').putImageData(new ImageData(image,w,h),0,0)
  c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true
  c.drawImage(pic,0,0,canvas.width,canvas.height)
  const {mode,frame,ref,zt,playing,commit}=j.args
  Object.assign(canvas.dataset,{frame,mode,ref,case:key26()==='base'?'BY25':key26(),zt:zt.toFixed(6),nrStatus:fine?'ready':'preview',resolution:w+'×'+h})
  j.pending=false;commit?.()
  if(!fine&&!playing)timer=setTimeout(()=>{if(current===j)send(j,true)},95)
 }
 function boot(){
  const url=URL.createObjectURL(new Blob(['('+engine25.toString()+')()'],{type:'text/javascript'}))
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  const self=worker
  workerRun=key26()
  worker.onerror=ev=>{if(self===worker)fail(ev.message||'Worker')}
  worker.onmessage=({data:v})=>{
   if(worker!==self)return
   if(v.error)return fail(v.error)
   if(v.ready){ready=true;if(current?.pending)send(current,false);return}
   if(v.probe){if(hover&&v.id===current?.id){probe.hidden=false;probe.textContent=v.probe}return}
   paint(v)
  }
  const wasm=Uint8Array.from(atob('@@WASM@@'),x=>x.charCodeAt(0))
  worker.postMessage({url:new URL('../components/nr/'+clock26().file,location.href).href,m:clock26(),wasm})
 }
 function send(j,fine){
  const {args:{mode,zt,slice},yaw,tilt}=j
  const ratio=canvas.clientWidth/canvas.clientHeight,rays=mode==='dynamic'
  const hires=fine&&fine26()
  const h=Math.max(1,Math.round(Math.min(hires?436:fine?(rays?284:385):(rays?61:99),(hires?800:fine?(rays?520:770):(rays?120:205))/ratio)))
  const w=Math.min(880,Math.max(1,Math.round(h*ratio)))
  const scale=(rays?2.75:9.4)/Math.min(w,h)
  const cfg=[clock26().times.length,zt,Math.cos(yaw),Math.sin(yaw),Math.cos(tilt),Math.sin(tilt),scale,slice]
  worker.postMessage({id:j.id,w,h,cfg,rays,row:0,fine,step:rays?(hires?.0575:fine?.115:.24):(hires?.0465:fine?.093:.19)})
 }
 function zdraw(yaw,tilt,args){
  f.hide()
  const {mode,frame,ref,zt,playing,slice}=args
  if(worker&&workerRun!==key26())reset(true)
  const key=[key26(),fine26(),mode,frame,ref,zt,playing,slice,yaw,tilt,canvas.width,canvas.height].join('|')
  if(current?.key===key){current.args=args;if(!current.pending)args.commit?.();return}
  const before=current
  active=true;clearTimeout(timer)
  const j=current={args,key,yaw,tilt,id:++id,pending:true}
  write('zangle','θ '+Math.round(tilt*180/Math.PI)+'° · φ '+Math.round(((90-yaw*180/Math.PI)%360+360)%360)+'°')
  if(mode==='mots'){
   worker?.postMessage({stop:true});probe.hidden=true
   paintMots26(canvas,yaw,tilt,args);j.pending=false;args.commit?.();return
  }
  delete canvas.dataset.surface
  if(!playing||!before||before.args.mode!==mode){
   Object.assign(canvas.dataset,{frame:'',zt:'',mode,case:key26()==='base'?'BY25':key26(),nrStatus:'pending'})
   if(ready)clear('正在积分…')
   else clear('校验并解压时变网格 · '+(clock26().bytes/1048576).toFixed(1)+' MiB')
  }
  if(!(zt>=0&&zt<=zEnd25())){
   j.pending=false;worker?.postMessage({stop:true});delete canvas.dataset.resolution
   Object.assign(canvas.dataset,{frame,nrStatus:'outside',zt:'',ref})
   clear('已超出演化时段 · 选择下方“回到网格”');args.commit?.();return
  }
  try{if(!worker)boot();else if(ready)send(j,false)}catch(err){fail(err.message)}
 }
 function inspect(ev){
  if(!ready||!current||current.args.mode==='mots'||current.pending||current.args.playing||canvas.dataset.nrStatus!=='ready'||ev.buttons)return
  const r=canvas.getBoundingClientRect()
  hover=true;worker.postMessage({probe:true,id:current.id,x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height})
 }
 canvas.addEventListener('pointermove',inspect)
 canvas.addEventListener('pointerup',inspect)
 canvas.addEventListener('pointerleave',()=>{hover=false})
 return {busy:()=>f.busy()||!!current?.pending,zdraw,draw(...p){reset(false);f.draw(...p)},hide(dispose=false){reset(dispose);f.hide(dispose)}}
}
