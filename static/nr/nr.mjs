const $=id=>document.getElementById(id)
const put=(id,v)=>$(id).textContent=v
const lang=(zh,en)=>window.GWEnglish.lang==='zh'?zh:en
const sci=x=>x===0?'0':x.toExponential(3).replace('e-','e−')
const comma=x=>x.toLocaleString('en-US')
const gb=x=>x.toFixed(2)+' GB'
const time=x=>x.toFixed(3)+' M'

function start(data,latest){
 const {runs,capacity,handoff}=data
 let sample=latest,frames=sample.frames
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
  const part=sample.partition?.find(p=>p.cycle===f.cycle)
  put('allocation',part?lang('各进程网格块数　','Blocks per rank　')+part.loads.join(' / '):'')
  put('step',lang('步数 ','Cycle ')+f.cycle)
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(2,devicePixelRatio)
  canvas.width=w*scale;canvas.height=h*scale
  ctx.scale(scale,scale)
  const l=58,r=w-16,top=18,b=h-30,t0=frames[0].t,dt=sample.tEnd-t0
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
  for(let t=Math.ceil(t0/stride)*stride;t<=sample.tEnd;t+=stride){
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
 const select=$('case30')
 const labels={
  probe:['边界探针','Boundary probe'],trace:['逐步复核','Cycle trace'],
  replay:['重分区复算','Repartition replay'],restart:['重启复算','Restart replay'],
  wide:['扩大网格块','Wider blocks'],stress:['加密压力测试','Refinement stress test']
 }
 for(const [i,test] of latest.tests.entries()){
  select.add(new Option('',String(i)))
  if(test.start===188&&test.cycle===209&&test.ranks===4)select.value=String(i)
 }
 function refresh30(){
  put('current30',lang('NR30 · 重分区核验','NR30 · Repartitioning'))
  put('baseline29',lang('NR29 · 原始对照','NR29 · Baseline'))
  put('title30',lang('换用不同进程数，解还能复现吗？','Does changing the rank count affect the solution?'))
  put('test30',lang('重启测试 · 起止步数 / 进程数','Restart test · cycles / ranks'))
  for(const [i,q] of latest.tests.entries()){
   select.options[i].text=lang(...(labels[q.id]||[q.id,q.id]))+' · '+q.start+'–'+q.cycle+'  /  '+q.fromRanks+' → '+q.ranks
  }
  const q=latest.tests[Number(select.value)], from=runs.find(r=>r.label==='change')
  put('result30',q.exact?lang('逐位一致','Bitwise agreement'):lang('存在差异','Differences detected'))
  $('result30').classList.toggle('diff',!q.exact)
  put('caption30',lang('逐值比较 · 双精度差异数','FP64 values that differ')+' · '+q.side+'³')
  put('mesh30',lang('网格','Grid'))
  put('inner30',lang('内部','Interior'))
  put('ghost30',lang('幽灵区','Ghost zones'))
  $('deltas30').replaceChildren()
  for(const [name,row] of [[lang('细网格','Fine'),q.fine],[lang('粗网格','Coarse'),q.coarse]]){
   const tr=$('deltas30').insertRow()
   for(const v of [name,comma(row.interiorChanged),comma(row.ghostChanged)])tr.insertCell().textContent=v
  }
  const a=comma(from.changed),b=comma(q.fp32Changed)
  put('change30',q.start===188&&q.cycle===209&&q.ranks===4&&q.side===6?
   lang('第 209 步单精度输出中，NR29 有 '+a+' 个场值不同，NR30 有 '+b+' 个。','At cycle 209, '+a+' FP32 field values differed in NR29 and '+b+' in NR30.'):
   lang('单精度场值差异数为 '+b+'。','Differing FP32 field values: '+b+'.'))
  const context={
   stress:lang('将单个穿刺点加密半径从 1 M 提高到 2.1 M，网格从 652 增至 1492 块。此次没有保留块跨进程迁移。','Increasing the refinement radius at one puncture from 1 M to 2.1 M expanded the mesh from 652 to 1,492 blocks. No surviving block moved between ranks.'),
   wide:lang('这次 8³ 网格块短程复算未触发重网格。','No regridding occurred in this short replay with 8³ blocks.'),
   trace:lang('同一主机上禁用共享内存，使用 TCP 完成第 188 至 190 步的复算。','Shared memory was disabled for this single-host TCP replay of cycles 188–190.'),
   restart:lang('从第 190 步开始，保存第 200 步检查点，再读回并推进到第 209 步。','Starting at cycle 190, the run saves a checkpoint at 200 and resumes to 209.'),
  }
  put('explain30',context[q.id]||lang('小网格块的粗网格每轴只有 3 个内部单元，少于 4 层幽灵区。重分区后复用缓冲区会带入旧值。这里检验重启复现性，物理收敛性仍需独立评估。','With three coarse cells per axis and four ghost layers, reused storage could retain stale values after redistribution. These tests check restart reproducibility. Physical convergence requires a separate study.'))
  const diff=latest.methodChange, n=comma(diff.fp32Changed), max=sci(diff.maxAbs)
  put('method30',lang('固定 2 进程，改用 NR30 边界处理后，第 209 步仍有 '+n+' 个单精度输出值与 NR29 不同，最大绝对差为 '+max+'。','With two ranks held fixed, the NR30 boundary treatment changes '+n+' FP32 values relative to NR29 on cycle 209. The largest absolute difference is '+max+'.'))
  put('tcp30',latest.transport.correct?lang('单机 TCP 通信已核验。多节点作业待提交。','TCP transport verified on one host. Multi-node runs are pending.'):'')
 }
 function show(run){
  sample=run;frames=sample.frames
  for(const [button,on] of [['current30',run===latest],['baseline29',run===data]])$(button).setAttribute('aria-pressed',String(on))
  $('comparison30').hidden=run!==latest;$('comparison29').hidden=run===latest
  put('ranks',run.ranks)
  slider.max=String(frames.length-1);slider.value=slider.max;draw()
 }
 $('current30').onclick=()=>show(latest)
 $('baseline29').onclick=()=>show(data)
 select.onchange=refresh30
 grid.onchange();compare();refresh30();show(latest)
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect()
  const t=frames[0].t+(sample.tEnd-frames[0].t)*(e.clientX-box.left-58)/(box.width-74)
  slider.value=frames.reduce((j,f,k)=>Math.abs(f.t-t)<Math.abs(frames[j].t-t)?k:j,0)
  draw()
 }
 new ResizeObserver(draw).observe(canvas)
 window.addEventListener('gw-language',()=>{compare();estimate();refresh30();draw()})
}
try{
 const r=await fetch('results.json')
 if(!r.ok)throw Error(r.status)
 const data=await r.json()
 if(data.schema!=='gwlab-nr29/1'||data.preview||data.frames.length<2)throw Error('Unverified NR data')
 const latest=await (await fetch('mpi30.json')).json()
 if(latest.schema!=='gwlab-nr30/1'||latest.frames?.length<2||!latest.tests?.length)throw Error('Missing NR30 evidence')
 start(data,latest)
}catch(e){
 $('error').hidden=false
 put('error','核验记录加载失败，请刷新重试。')
 console.error(e)
}
