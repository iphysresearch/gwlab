// These comparisons use three distinct clocks and initial-data sets.
// Never align the CCE clocks by peak time or mix the SpEC and Z4c grids.
const $=id=>document.getElementById(id)
const tr=(cn,en)=>window.GWEnglish.lang==='en'?en:cn
const put=(id,t)=>$(id).textContent=t
const slider=$('slice31'),canvas=$('figure31'),colors=['#79e7fa','#ffc17c','#c6adff']
const fmt=(n,k=4)=>Math.abs(n)<0.001&&n!==0?n.toExponential(3):n.toFixed(k)
const keys={cce:['drift','phase','amplitude'],sxs:['mass','spin'],local:['constraint','momentum','separation']}
const chosen={cce:0,sxs:0,local:0},pos={}
let all,group='cce',rows,labels,mode,log,unit,blob
function info(){
 const g=all[group],m=mode
 if(group==='cce'){
  const amp=m==='amplitude'
  rows=g.rows.map(r=>[r.t,r[m]*(amp?100:1)])
  unit=amp?'%':'rad';labels=[amp?'|h₂₂¹²⁸| / |h₂₂¹⁹²| − 1':'φ₁₂₈ − φ₁₉₂'+(m==='drift'?' − Δφ₀':'')]
  return {
   title:tr('远区波形差异','Waveform differences'),
   axis:tr('同一滞后时间 u / M','Common retarded time u / M')+'　·　'+labels[0]+' ('+unit+')',
   note:tr('以 200–300 M 的平均相位差为常数偏移。保留两个模拟的原始时钟。任一波形振幅低于各自峰值的 1% 后截断相位与振幅比。','The reference offset is the mean phase difference over 200–300 M. Both clocks are preserved. The curves end when either amplitude falls below 1% of its peak.'),
   verdict:tr('峰值附近仍有相位偏差','Phase drift near merger'),
   stats:[[tr('峰值时间差','Peak time difference'),fmt(g.deltaPeak)+' M'],[tr('N192 峰时相位漂移','Drift at N192 peak'),fmt(g.phaseAtPeak)+' rad'],['Δφ₀',fmt(g.offset,6)+' rad'],['E₁₂₈ / M',fmt(g.energyModes[0],7)],['E₁₉₂ / M',fmt(g.energyModes[1],7)]],
   method:tr('AthenaK 公开双黑洞演化。比较无穷远处 CCE 提取的 (2,2) 模式。峰时差取 N128 减 N192。辐射能量由 200–2369 M 内 ℓ = 2…5 的全部模式积分得到。','Public AthenaK binary evolution. The plot uses the (2,2) mode extracted at null infinity by CCE. Peak timing is N128 minus N192. The energy integral includes all modes with ℓ = 2…5 over 200–2369 M.'),
   limit:tr('两档分辨率可测量差值，无法单独确定收敛阶。','Two resolutions measure a difference but cannot establish a convergence order.'),
   ref:['AthenaK · CCE ↗',g.source]
  }
 }
 if(group==='sxs'){
  const mass=m==='mass',gaps=g[m+'Gaps']
  rows=gaps.map((value,i)=>[i+1,value])
  labels=[mass?'|ΔMᶠ| / M':'|Δχᶠ|'];unit=''
  return {
   title:tr('余留黑洞相邻档差值','Adjacent-level differences'),
   axis:tr('相邻两档分辨率 · 对数纵轴','Adjacent resolution levels · log scale'),
   note:tr('每档先对共同表观视界的 4355–4455 M 时段求时间平均，再比较相邻档。横轴 1 表示 Lev0 与 Lev1，以此类推。','Average each common apparent horizon over 4355–4455 M before differencing. The first point compares Lev0 and Lev1.'),
   verdict:tr('相邻档差值有回升','The differences are nonmonotonic'),
   stats:[['Lev6 · Mᶠ / M',fmt(g.mass[6],8)],['Lev6 · χᶠ',fmt(g.spin[6],8)],['5 → 6 · |ΔMᶠ| / M',fmt(g.massGaps[5])],['5 → 6 · |Δχᶠ|',fmt(g.spinGaps[5])]],
   method:tr('SXS:BBH:0305 的七档 SpEC 演化。末态质量为视界的 Christodoulou 质量，自旋取无量纲自旋矢量的模。','Seven SpEC resolutions of SXS:BBH:0305. The remnant quantities are the Christodoulou mass and magnitude of the dimensionless spin.'),
   limit:tr('最后两档接近，沿整条序列差值并未逐级缩小。差值不能作为严格的误差上界。','The two finest levels agree closely, but the gaps do not shrink at every level. They are not rigorous error bounds.'),
   ref:['Kidder et al. · SXS ↗','https://doi.org/'+g.doi]
  }
 }
 const sep=m==='separation',short=m==='constraint'?'H':'Mᵢ'
 rows=g.rows.map(r=>[r.t,...r[m]])
 labels=g.grids.map(n=>'N'+n);unit=sep?'M':''
 return {
  title:tr('三档网格控制实验','Three-grid control run'),
  axis:sep?tr('穿刺点坐标间距 / M','Puncture separation / M'):'M² RMS('+short+') · '+tr('对数纵轴','log scale'),
  note:tr('同初值演化，中心立方体取 729 个共用点。约束均方值按坐标时间插值后开方，间距做线性插值。','Identical initial data and 729 shared points in the central cube. Interpolate mean-square residuals in coordinate time before taking the square root. Separation is interpolated linearly.'),
  verdict:tr('短窗检验的边界','Limits of the short run'),
  stats:[[tr('共同时间段','Common interval'),'0–'+g.end+' M'],...g.grids.map((n,i)=>['N'+n+' · Δx',fmt(g.dx[i],4)+' M']),[tr('约束逐档降低的时刻','Lower H at each refinement'),g.stats.constraint.decreasing+' / '+g.rows.length]],
  method:tr('本机八进程 Z4c 计算。H 表示哈密顿约束，Mᵢ 表示动量约束。间距依赖坐标规范。三档计算独立于另两组公开数据。','Eight local MPI ranks evolved Z4c. H and Mᵢ denote the Hamiltonian and momentum constraints. Separation is gauge dependent. These runs are independent of both public datasets.'),
  limit:tr('N56 的第二穿刺点约在 9.30 M 离开固定加密区。阴影段只用于诊断。短窗无法证明长旋近收敛。','The second puncture leaves the N56 refinement region around 9.30 M. The shaded interval is diagnostic only. This short run cannot establish long-inspiral convergence.'),
  ref:[tr('本地复算方法 ↗','Reproduction ↗'),'https://github.com/iphysresearch/gwlab/tree/nr31/nr/run31']
 }
}
function render(){
 if(!all)return
 const i=+slider.value,r=rows[i],sxs=group==='sxs'
 put('time31',sxs?'Lev'+i+' → '+(i+1):r[0]+' M')
 const lines=labels.map((label,j)=>{
  const b=document.createElement('span')
  b.textContent=label+'  '+fmt(r[j+1],5)+' '+unit;b.style.color=colors[j];return b
 })
 $('values31').replaceChildren(...lines)
 slider.setAttribute('aria-valuetext',$('time31').textContent+' '+lines.map(el=>el.textContent).join(', '))
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const d=Math.min(2,devicePixelRatio),c=canvas.getContext('2d')
 canvas.width=w*d;canvas.height=h*d;c.scale(d,d)
 const l=53,right=w-15,t=13,b=h-27,scale=v=>log?Math.log10(v):v
 const a=rows.flatMap(row=>row.slice(1).map(scale))
 let lo=Math.min(...a),hi=Math.max(...a)
 if(!log&&group==='cce'){hi=Math.max(hi,0);lo=Math.min(lo,0)}
 const gap=hi-lo||1
 lo-=.06*gap;hi+=.06*gap
 const x=k=>l+k/(rows.length-1)*(right-l),y=v=>b-(scale(v)-lo)/(hi-lo)*(b-t)
 const line=(x,y,X,Y,color)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.stroke()}
 c.font='11px system-ui';c.textAlign='right';c.fillStyle='#a4c4d7'
 for(let j=0;j<=4;j++){
  const z=lo+j*(hi-lo)/4,v=log?10**z:z
  line(l,y(v),right,y(v),'#284256');c.fillText(log?v.toExponential(1):v.toFixed(3),l-7,y(v)+3)
 }
 if(!log&&lo<=0&&hi>=0)line(l,y(0),right,y(0),'#547183')
 const ticks=group==='sxs'?5:4
 for(let j=0;j<=ticks;j++){
  const k=Math.round(j*(rows.length-1)/ticks)
  c.textAlign=j===ticks?'right':j===0?'left':'center'
  line(x(k),t,x(k),b,'#21364b');c.fillText(String(rows[k][0]),x(k),h-6)
 }
 if(group==='local'){
  const start=x(9.298/all.local.end*(rows.length-1))
  c.fillStyle='#efaa5830';c.fillRect(start,t,right-start,b-t)
  line(start,t,start,b,'#d2a773')
 }
 line(x(i),t,x(i),b,'#ffc17c')
 for(const [j,color] of colors.slice(0,labels.length).entries()){
  c.beginPath()
  rows.forEach((row,k)=>c.lineTo(x(k),y(row[j+1])))
  c.strokeStyle=color;c.lineWidth=2;c.stroke()
  rows.forEach((row,k)=>{
   if(rows.length>40&&i!==k)return
   c.beginPath();c.arc(x(k),y(row[j+1]),k===i?5:3,0,2*Math.PI);c.fillStyle=color;c.fill()
   if(k===i){c.strokeStyle='#fff';c.stroke()}
  })
 }
 pos[group]=i
}
function update(){
 const opts={
  cce:tr(['相位漂移','原始相位差','相对振幅差'],['Phase drift','Raw phase gap','Amplitude ratio − 1']),
  sxs:tr(['质量','自旋'],['Mass','Spin']),
  local:tr(['哈密顿约束','动量约束','坐标间距'],['Hamiltonian','Momentum','Separation'])
 }
 const tabs={cce:tr('CCE 波形','CCE waveforms'),sxs:tr('SXS 余留黑洞','SXS remnant'),local:tr('本机 Z4c','Local Z4c')}
 for(const button of document.querySelectorAll('[data-study31]')){
  const g=button.dataset.study31
  button.textContent=tabs[g];button.setAttribute('aria-pressed',String(g===group))
 }
 if(!all)return
 mode=keys[group][chosen[group]]
 log=group==='sxs'||(group==='local'&&mode!=='separation')
 const facts=info()
 const buttons=opts[group].map((label,j)=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.dataset.quantity=keys[group][j]
  b.setAttribute('aria-pressed',String(chosen[group]===j))
  b.onclick=()=>{chosen[group]=j;update();$('modes31').children[j].focus({preventScroll:true})}
  return b
 })
 $('modes31').replaceChildren(...buttons)
 put('what31',facts.title);put('axes31',facts.axis);put('convention31',facts.note)
 put('finding31',facts.verdict);put('interpret31',facts.method);put('caveat31',facts.limit)
 put('paper31',facts.ref[0]);$('paper31').href=facts.ref[1]
 put('where31',group==='sxs'?tr('分辨率','Level'):tr('时刻','Time'))
 $('metrics31').replaceChildren()
 for(const [name,value] of facts.stats){
  const dt=document.createElement('dt'),dd=document.createElement('dd')
  dt.textContent=name;dd.textContent=value;$('metrics31').append(dt,dd)
 }
 slider.max=String(rows.length-1)
 slider.value=String(pos[group]??rows.length-1)
 canvas.setAttribute('aria-label',facts.title+' · '+facts.axis)
 if(blob)URL.revokeObjectURL(blob)
 const csv=[group==='cce'?'u_over_M,'+mode+(mode==='amplitude'?'_percent':'_rad'):group==='sxs'?'upper_level,absolute_'+mode+'_gap':'t_over_M,'+labels.map(n=>mode+'_'+n).join(','),...rows.map(r=>r.join(','))].join('\r\n')
 blob=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
 const dl=$('csv31');dl.href=blob;dl.download='GWLab-NR31-'+group+'-'+mode+'.csv';dl.textContent=tr('曲线 CSV ↓','Curve CSV ↓')
 $('analysis31').dataset.quantity=mode;render()
}
function seek(event){
 const f=(event.clientX-canvas.getBoundingClientRect().left-53)/(canvas.clientWidth-68)
 slider.value=String(Math.round(f*(rows.length-1)));render()
}
for(const b of document.querySelectorAll('[data-study31]'))b.onclick=()=>{group=b.dataset.study31;update()}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);seek(e)}
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))seek(e)}
slider.oninput=render
window.addEventListener('gw-language',update)
new ResizeObserver(render).observe(canvas)
update()
try{
 const response=await fetch('results31.json')
 if(!response.ok)throw Error(String(response.status))
 const d=await response.json()
 if(d.schema!=='gwlab-nr31/1'||d.preview!==false)throw Error('Invalid NR31 data')
 pos.cce=Math.round((d.cce.peakTimes[1]-d.cce.start)/d.cce.step)
 all=d;$('loading31').hidden=true;$('analysis31').hidden=false
 update()
}catch(err){
 all=null;$('analysis31').hidden=true;$('loading31').hidden=false
 put('loading31',tr('归档加载失败，请刷新重试。下方仍可查看 MPI 记录。','Could not load this archive. Reload to retry or browse the MPI records below.'))
 console.error(err)
}
