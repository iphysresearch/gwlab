const $=id=>document.getElementById(id)
const put=(id,v)=>$(id).textContent=v
const lang=(zh,en)=>window.GWEnglish.lang==='zh'?zh:en
const sci=x=>x===0?'0':x.toExponential(3).replace('e-','e−')
const comma=x=>x.toLocaleString('en-US')
const gb=x=>x.toFixed(2)+' GB'
const time=x=>x.toFixed(3)+' M'

function start(data){
 const {frames,runs,capacity,handoff}=data
 const slider=$('frame'), canvas=$('track'), ctx=canvas.getContext('2d')
 slider.max=String(frames.length-1)
 // Assign after setting the maximum, including on history restoration.
 slider.value=slider.max
 put('ranks',data.ranks)
 function draw(){
  const i=Number(slider.value), f=frames[i]
  put('time',time(f.t))
  put('sep',f.separation.toFixed(4)+' M')
  put('blocks',comma(f.blocks))
  const part=data.partition.find(p=>p.cycle===f.cycle)
  put('allocation',part?lang('各进程网格块数　','Blocks per rank　')+part.loads.join(' / '):'')
  put('step',lang('步数 ','Cycle ')+f.cycle)
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(2,devicePixelRatio)
  canvas.width=w*scale;canvas.height=h*scale
  ctx.scale(scale,scale)
  const l=58,r=w-16,top=18,b=h-30,t0=frames[0].t,dt=data.tEnd-t0
  const d=frames.map(f=>f.separation),min=Math.floor(Math.min(...d)*100)/100,max=Math.ceil(Math.max(...d)*100)/100
  const x=f=>l+(r-l)*(f.t-t0)/dt,y=f=>b-(b-top)*(f.separation-min)/(max-min)
  const line=(x1,y1,x2,y2,color)=>{
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.stroke()
  }
  ctx.font='12px ui-monospace, monospace'
  ctx.fillStyle='#acc4d9';ctx.textAlign='right'
  for(let k=0;k<=4;k++){
   const a=b-(b-top)*k/4
   line(l,a,r,a,'#254357')
   ctx.fillText((min+(max-min)*k/4).toFixed(3),l-8,a+4)
  }
  const stride=w<450?4:2
  for(let t=Math.ceil(t0/stride)*stride;t<=data.tEnd;t+=stride){
   const a=x({t})
   line(a,top,a,b,'#193749');ctx.textAlign='center'
   ctx.fillText(t+' M',Math.min(r-3,a),h-6)
  }
  const trace=()=>{ctx.beginPath();for(const a of frames)ctx.lineTo(x(a),y(a))}
  const gradient=ctx.createLinearGradient(0,top,0,b)
  gradient.addColorStop(0,'#52d0ee44');gradient.addColorStop(1,'#52d0ee00')
  trace();ctx.lineTo(r,b);ctx.lineTo(l,b);ctx.fillStyle=gradient;ctx.fill()
  trace();ctx.lineWidth=2;ctx.strokeStyle='#7feaf6';ctx.stroke()
  line(x(f),top,x(f),b,'#ffbb72')
  for(const a of frames){
   ctx.beginPath();ctx.arc(x(a),y(a),a===f?5:2.8,0,Math.PI*2)
   ctx.fillStyle=a===f?'#ffbb72':'#8bedff';ctx.fill()
  }
  canvas.setAttribute('aria-label',lang('坐标间距随时间变化','Coordinate separation versus time'))
 }
 for(const d of data.diagnostics){
  const row=$('differences').insertRow()
  for(const v of [d.cycle,d.fine.interiorChanged,d.fine.ghostChanged])row.insertCell().textContent=comma(v)
 }
 function compare(){
  const q=runs.find(r=>r.label===$('branch').value)
  $('cells').hidden=q.label!=='change'
  put('span',q.tStart.toFixed(3)+' – '+time(q.tEnd))
  put('count',comma(q.changed)+' / '+comma(q.values))
  put('max',sci(q.maxAbs));put('rms',sci(q.rms));put('delta',sci(q.trackerWorstM)+' M')
  $('result').classList.toggle('diff',!q.exact)
  put('result',q.exact?lang('逐位一致','Bitwise agreement'):lang('检测到数值差异','Numerical differences detected'))
  const same=lang('同一可执行文件。比较两进程连续推进与中途重启，另核对原生双精度细网格。','Same executable. A two-rank uninterrupted run is compared with a restart, including the native FP64 fine grid.')
  const other=lang('参照为 OpenMP 运行。编译配置与并行方式均发生变化，只比较重合时间段。','The reference uses OpenMP. Both build and parallel configuration changed. Only the overlapping interval is tested.')
  let change=handoff.fineExact&&handoff.coarseExact?lang('第 188 步重分区时，粗细状态读回完全一致。表中比较继续推进 21 步后的解。','Both grid states agree at redistribution on cycle 188. The table compares the solutions after another 21 steps.'):''
  const first=data.diagnostics?.find(d=>d.fine.ghostChanged && !d.fine.interiorChanged)
  if(first)change+=lang('第 '+first.cycle+' 步细网格内部仍一致，幽灵区已出现差异。',' By cycle '+first.cycle+' the fine interior still agrees but ghost cells differ.')
  put('detail',q.label==='change'?change:q.label==='same'?same:other)
 }
 const grid=$('grid'),jobs=$('jobs')
 capacity.forEach(c=>grid.add(new Option('N = '+c.n,c.n)))
 for(const n of [8,16,32,64,128,256])jobs.add(new Option(n,n))
 function estimate(){
  const c=capacity.find(c=>c.n===Number(grid.value))
  const load=c.blocks/Number(jobs.value)
  const measured=c.ranks===Number(jobs.value)
  const bounds=measured?[Math.min(...c.loads),Math.max(...c.loads)]:[Math.floor(load),Math.ceil(load)]
  put('load',bounds.join(' – ')+(measured?lang(' · 实测',' · measured'):lang(' · 估算',' · estimated')))
  put('peak',gb(Math.ceil(c.blocks/Number(jobs.value))*c.workingGB/c.blocks))
  put('mem',gb(c.workingGB));put('disk',gb(c.archiveGB));put('checkpoint',gb(c.checkpointGB))
 }
 grid.onchange=()=>{jobs.value=capacity[grid.selectedIndex].ranks;estimate()}
 jobs.onchange=estimate;slider.oninput=draw;$('branch').onchange=compare
 $('body').hidden=false;$('error').hidden=true
 grid.onchange();compare();draw()
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect()
  const t=frames[0].t+(data.tEnd-frames[0].t)*(e.clientX-box.left-58)/(box.width-74)
  slider.value=frames.reduce((j,f,k)=>Math.abs(f.t-t)<Math.abs(frames[j].t-t)?k:j,0)
  draw()
 }
 new ResizeObserver(draw).observe(canvas)
 window.addEventListener('gw-language',()=>{compare();estimate();draw()})
}
try{
 const r=await fetch('results.json')
 if(!r.ok)throw Error(r.status)
 const data=await r.json()
 if(data.schema!=='gwlab-nr29/1'||data.preview||data.frames.length<2)throw Error('Unverified NR data')
 start(data)
}catch(e){
 $('error').hidden=false
 put('error','核验记录加载失败，请刷新重试。')
 console.error(e)
}
