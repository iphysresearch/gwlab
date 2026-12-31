import {catalog} from './population33.mjs'
import {targets,defaults,settings,solve,calibration} from './joint-model.mjs'
import {jointPlot,frequencyPlot,ppPlot,units} from './joint-plots.mjs'

const $=id=>document.getElementById(id),root=$('joint')
const tr=(cn,en)=>window.GWEnglish?.lang==='en'?en:cn
const words=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const rad=Math.PI/180
const par=new URLSearchParams(location.search)
const num=(k,d)=>par.get(k)?.trim()&&Number.isFinite(Number(par.get(k)))?+par.get(k):d
const pick=(k,values,d)=>values.find(v=>String(v)===par.get(k))??d
const names=['sky','east','north']
let mode=names.indexOf(pick('view',names,'sky')),n=pick('trials',[8,16,32,64,128],16)
let candidate=null,invalid=false
let offsetInvalid=par.has('offset')&&!(Math.abs(num('offset',NaN))<=.35)
if(par.get('source')==='candidate'){
 const p={source:'candidate',lon:num('lon',NaN),lat:num('lat',NaN),frequency:num('frequency',NaN),
          amplitude:num('amplitude',NaN),inclination:num('inclination',60)}
 try{settings({...p,days:num('days',365.25)});candidate=p}catch{invalid=true}
}
let config=settings({
 ...(candidate||{source:pick('source',targets,defaults.source)}),
 network:pick('network',['all','solar','taiji','lisa','tianqin'],'all'),days:pick('days',[90,180,365.25],defaults.days),
 foreground:pick('foreground',[0,.5,1,2,4],1),seasonal:par.get('seasonal')!=='0',seed:/^\d{1,10}$/.test(par.get('seed'))&&+par.get('seed')<=4294967295?+par.get('seed'):35,
 noise:par.get('noise')!=='0',fine:par.get('fine')==='1',offset:offsetInvalid ? .125 : Math.round(num('offset',.125)*200)/200
})
let worker,job=0,data,batch,progress=0,busy=false,batching=false,error=false,calError=false
const percent=p=>(100*p).toFixed(1)+'%'
const sign=(x,d=3)=>(x>0?'+':'')+x.toFixed(d)
const fmt=x=>Number(x.toPrecision(4)).toString()
const range=(a,b)=>a+' – '+b
function address(){
 const o={...config,view:names[mode],trials:n}
 if(config.source!=='candidate'){
   for(const k of ['lon','lat','frequency','amplitude','inclination'])delete o[k]
 }else o.from='blind'
 const p=new URLSearchParams()
 for(const [k,v] of Object.entries(o))p.set(k,typeof v==='boolean'?+v:v)
 return new URL('?'+p,location.href).href
}
function sync(){history.replaceState(null,'',address())}
function controls(){
 for(const [el,cn] of words)el.textContent=tr(cn,el.dataset.en)
 document.title=root.querySelector('h1').textContent+' · GWLab'
 $('source').replaceChildren(...targets.map(id=>new Option(catalog.find(s=>s.id===id).name,id)))
 if(candidate)$('source').append(new Option(tr('盲搜候选','Candidate'),'candidate'))
 for(const k of ['source','network','days','foreground','offset','seed'])$(k).value=String(config[k])
 for(const k of ['seasonal','noise','fine'])$(k).checked=config[k]
 $('shift').textContent=sign(config.offset)
 $('trials').value=String(n)
 $('seasonal').disabled=!['all','tianqin'].includes(config.network)
 $('next').disabled=!config.noise
 $('candidate').hidden=!invalid&&!offsetInvalid&&config.source!=='candidate'
 const info=offsetInvalid?tr('频偏无效或超出允许范围，已恢复默认注入频偏。','Invalid offset or outside the allowed range. Using the default injection offset. '):''
 $('candidate').textContent=info+(invalid?tr('候选参数无效，已回到参考双星。','Invalid candidate. Using the reference binary.'):
  config.source==='candidate'?tr('独立单源模拟。只从盲搜页带入方向、载频、振幅、倾角与时长。新注入另加频偏 Δf，偏振角和初相设为零，未沿用原始观测或噪声。',
   'Independent simulation. Only direction, carrier, amplitude, inclination and duration carry over. The new injection adds Δf and sets polarization angle and initial phase to zero. No original data or noise are reused.'):'')
 $('fixed').href='./bayes.html'+(config.source!=='candidate'?'?source='+config.source+'&days='+config.days+'&fg='+config.foreground+'&season='+(+config.seasonal)+'&include='+({all:'taiji,lisa,tianqin',solar:'taiji,lisa'}[config.network]||config.network):'')
 $('jointPlot').setAttribute('aria-label',tr('天区与频偏的二维边缘概率密度','Pairwise marginal sky and frequency density'))
 $('frequencyPlot').setAttribute('aria-label',tr('频偏边缘后验与等尾区间','Marginal frequency posterior and equal-tailed interval'))
 $('pp').setAttribute('aria-label',tr('注入批次的标称概率与实测覆盖率','Nominal versus empirical coverage for simulated injections'))
}
function updateStatus(){
 $('progress').textContent=busy?tr('正在积分 ','Integrating ')+percent(progress):
   error?tr('积分失败，请重置。','Integration failed. Reset to retry.'):
   data?data.voxel.length.toLocaleString('en-US')+tr(' 个联合网格点',' joint grid points'):''
 $('run').disabled=busy||error
 $('run').textContent=batching?tr('中止批次','Cancel batch'):tr('运行注入检验','Run calibration')
 $('records').disabled=!batch
 $('trials').disabled=batching
 $('calibration').dataset.state=batching?'running':calError?'error':batch?'ready':'idle'
 $('completion').hidden=!batching
 $('completion').value=progress
 if(!batch)$('calStatus').textContent=batching?tr('已完成 ','Completed ')+Math.round(n*progress)+' / '+n:
   calError?tr('批次中断，请重试。','Interrupted. Run the batch again.'):
   tr('选择样本数开始。每次都重新求解完整网格，加密模式会更慢。','Choose a batch size. Each trial fits the full grid. Finer grids take longer.')
}
function table(header,rows,accent=-1){
 const tab=document.createElement('table')
 for(const [i,row] of [header,...rows].entries()){
   const line=tab.insertRow()
   for(const [j,t] of row.entries()){
     const cell=document.createElement(i?'td':'th')
     if(i&&j===accent)cell.className='actual'
     cell.textContent=t;line.append(cell)
   }
 }
 return tab
}
function showBatch(){
 updateStatus()
 $('ppPane').hidden=!batch
 $('counts').replaceChildren()
 if(!batch)return
 const counts=batch.stats.filter(q=>q.level===.5||q.level===.9)
 const fraction=q=>q.k+'/'+q.n+' · '+percent(q.p)
 const limits=q=>percent(q.lo)+'–'+percent(q.hi)
 const rows=counts.flatMap(q=>['sky','freq','joint'].map(k=>[(q.level*100)+'% '+({sky:tr('天区','Sky'),freq:'Δf',joint:'3D'})[k],fraction(q[k]),limits(q[k])]))
 $('counts').append(table([tr('标称','Nominal'),tr('覆盖','Covered'),'95% Wilson'],rows))
 const bad=batch.trials.filter(q=>q.coarse).length,edge=batch.trials.filter(q=>q.boundary).length
 $('calStatus').textContent=tr('天区与三维联合后验（3D）按最高密度排序，频偏用等尾区间。误差线为逐点 95% Wilson 区间。','HPD ranks for the sky and the joint 3D posterior. Equal tails for Δf. Error bars give pointwise 95% Wilson intervals. ')+
 tr('欠分辨预警 ','Resolution warnings ')+bad+'/'+n+tr('，边界预警 ',' · Edge warnings ')+edge+'/'+n+tr('。小批次波动较大。','. Small batches fluctuate.')
 ppPlot($('pp'),batch.stats,tr)
}
function draw(){
 updateStatus()
 for(const [i,k] of names.entries())$(k).setAttribute('aria-pressed',mode===i)
 if(!data)return
 const r=data,t=r.recovered,q=r.prediction,area=r.regions[0][1].count*r.solid/rad**2
 $('context').textContent=tr('局部模拟 · 载频 ','Local simulation · Carrier ')+(r.carrier*1e3).toFixed(9)+' mHz  ·  '+
  tr('先验频偏 ±','Prior Δf ±')+fmt(.4/r.T*1e9)+' nHz  ·  '+r.axes.map(a=>a.n).join(' × ')
 $('area').textContent=fmt(area)+' deg²';$('fisher').textContent=q.area?fmt(q.area)+' deg²':'—'
 $('snr').textContent=fmt(t.snr)
 $('fkey').hidden=!q.cov
 $('offsetResult').textContent=tr('中位误差 ','Median error ')+sign(t.delta)+' nHz'
 const rows=r.intervals.map((d,i)=>{
   const f=x=>units(r,i,x).toFixed(i===2?3:2)
   return [['λ (°)','β (°)','Δf (nHz)'][i],f(t.truth[i]),f(d.mid),range(f(d.lo),f(d.hi))]
 })
 $('intervals').replaceChildren(table([tr('参数','Parameter'),tr('注入','Injected'),tr('中位','Median'),tr('90% 等尾区间','90% equal tails')],rows,1))
 const inside=p=>p<=.9?tr('区内','inside'):tr('区外','outside')
 $('diagnostic').textContent=tr('注入方向在 90% 天区','Injected sky position ')+inside(t.sky)+tr('，注入频偏在 90% 等尾区间',' the 90% HPD region. Injected Δf ')+inside(t.freq)+
  tr('，三维注入点在 90% 联合可信区',' the 90% interval. Injection ')+inside(t.joint)+
  tr('。方向偏差 ',' the 90% joint HPD region. Sky offset ')+fmt(t.offset)+'°. '+
  (q.area?tr('天区面积比（后验 / Fisher）','Sky area ratio (posterior / Fisher) ')+fmt(area/q.area)+tr('。频偏 Fisher 标准差 ','. Fisher frequency σ ')+fmt(q.sigma*1e9/r.T)+' nHz. ':
    tr('信噪比过低或信息矩阵退化，隐藏局部 Fisher 预测。','Fisher hidden because of weak signal or poorly constrained geometry. '))+
  (r.coarse?tr('网格可能欠分辨，请加密检验。','Narrow peak. Verify with the finer grid. '):'')+
  (r.boundary?tr('边界概率较高，结果受先验范围限制。','High edge mass. Results depend on the prior bounds. '):'')+
  (r.carrier>.004&&config.foreground?tr('4 mHz 以上沿用边界角分布。','Above 4 mHz the angular model uses edge weights.'):'')
 $('prior').textContent='λ '+range(...[r.axes[0].lower,r.axes[0].upper].map(x=>(x/rad).toFixed(2)+'°'))+' · β '+
  range(...[r.axes[1].lower,r.axes[1].upper].map(x=>(Math.asin(x)/rad).toFixed(2)+'°'))+'. '+
  tr('在 λ、sin β 与 Δf · T 上取均匀先验。四个实偏振振幅按独立零均值高斯先验解析积分，标准差 ',
     'Uniform priors on λ, sin β and Δf · T. Four polarization quadratures are integrated out with independent zero-mean Gaussian priors of width ')+
  (r.unitStrain*r.scale).toExponential(2)+'. '+tr('频偏以参考双星的频率为零点。','Frequency offsets are relative to the reference binary.')
 $('diagnostic').classList.toggle('warn',r.coarse||r.boundary)
 jointPlot($('jointPlot'),r,mode,tr)
 frequencyPlot($('frequencyPlot'),r,tr)
 Object.assign(root.dataset,{source:config.source,seed:config.seed,view:names[mode],area,fisher:q.area||'',snr:t.snr,
   offset:config.offset,median:r.intervals[2].mid,grid:r.voxel.length})
}
function start(nTrials=0){
 worker?.terminate();worker=null
 const ticket=++job
 batch=null;batching=!!nTrials;busy=!batching;progress=0;error=false;calError=false
 showBatch()
 if(!batching){
   data=null;root.dataset.ready='false'
   for(const id of ['diagnostic','prior','coordinates','context','offsetResult','intervals','area','snr','fisher'])$(id).replaceChildren()
   for(const id of ['jointPlot','frequencyPlot'])$(id).width=$(id).width
   $('jointPlot').onpointermove=$('jointPlot').onfocus=$('jointPlot').onpointerleave=$('jointPlot').onblur=$('jointPlot').onkeydown=null
   $('save').disabled=$('voxel').disabled=true
 }
 root.setAttribute('aria-busy','true')
 const payload={settings:{...config},n:nTrials}
 const finish=(result,backend)=>{
   if(ticket!==job)return
   worker?.terminate();worker=null
   batching=busy=false;progress=0
   root.setAttribute('aria-busy','false')
   if(nTrials){batch=result;calError=!result;showBatch();return}
   data=result;error=!data
   $('save').disabled=$('voxel').disabled=!data
   root.dataset.backend=backend
   draw()
   root.dataset.ready=String(!!data)
 }
 const tick=value=>{
   if(ticket!==job)return
   progress=nTrials?value.done/value.total:value
   updateStatus()
 }
 const fallback=async()=>{
   if(ticket!==job)return
   worker?.terminate();worker=null
   try{
     const it=nTrials?calibration(payload.settings,nTrials):solve(payload.settings)
     while(ticket===job){
       const r=it.next()
       if(r.done){finish(r.value,'main');break}
       tick(r.value);await new Promise(resolve=>setTimeout(resolve,0))
     }
   }catch{finish(null,'main')}
 }
 if(!globalThis.Worker){fallback();return}
 try{
   worker=new Worker(new URL('./joint-worker.mjs',import.meta.url),{type:'module'})
   worker.onmessage=({data:v})=>v.progress!==undefined?tick(v.progress):finish(v.result,'worker')
   worker.onerror=e=>{e.preventDefault();fallback()}
   worker.postMessage(payload)
 }catch{fallback()}
}
function refresh(){
 invalid=offsetInvalid=false
 sync();controls();start()
}
for(const k of ['source','network','days','seed','offset','foreground','fine','noise','seasonal']){
 const el=$(k)
 el.onchange=()=>{
   if(k==='source'&&el.value==='candidate')Object.assign(config,candidate)
   if(k==='seed')config.seed=Math.max(0,Math.min(4294967295,Math.round(+el.value||0)))
   else config[k]=el.type==='checkbox'?el.checked:k==='source'||k==='network'?el.value:+el.value
   refresh()
 }
}
$('offset').oninput=()=>$('shift').textContent=sign(+$('offset').value)
$('reset').onclick=()=>{config={...defaults};mode=0;n=16;refresh()}
$('next').onclick=()=>{config.seed=(config.seed+1)>>>0;refresh()}
for(const [i,id] of names.entries())$(id).onclick=()=>{mode=i;sync();draw()}
$('share').onclick=async()=>{
 sync()
 try{await navigator.clipboard.writeText(address());$('progress').textContent=tr('已复制实验链接','Experiment link copied')}
 catch{$('progress').textContent=tr('请复制地址栏链接','Copy the URL from your browser')}
}
$('trials').onchange=()=>{n=+$('trials').value;batch=null;calError=false;sync();showBatch()}
$('run').onclick=()=>{
 if(batching){
   job++;worker?.terminate();worker=null;batching=false
   root.setAttribute('aria-busy','false');showBatch()
 }else start(n)
}
function download(name,parts,type='text/csv'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(parts,{type}));a.download='GWLab-joint-'+name
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('records').onclick=()=>{
 const rows=['seed,snr,longitude_rad,sin_latitude,df_T,Aplus_real,Aplus_imag,Across_real,Across_imag,median_longitude_rad,median_sin_latitude,median_df_T,offset_deg,frequency_error_nHz,sky_HPD_rank,frequency_equal_tail_rank,joint_HPD_rank,coarse,edge,settings']
 for(const q of batch.trials)rows.push([q.seed,q.snr,...q.truth,...q.amplitudes,...q.midpoint,q.offset,q.delta,q.sky,q.freq,q.joint,+q.coarse,+q.boundary,rows.length===1?address():''].join(','))
 download('coverage.csv',[rows.join('\n')+'\n'])
}
$('save').onclick=()=>{
 const r=data,[X,Y,F]=r.axes,rows=['x_coordinate,y_coordinate,x_index,y_index,x_center,y_center,x_step,y_step,probability,hpd50,hpd90,carrier_Hz,seconds,settings']
 const labels=['longitude_rad','sin_latitude','df_T']
 for(const [k,[a,b]] of [[0,1],[0,2],[1,2]].entries()){
   const x=r.axes[a],y=r.axes[b]
   for(let j=0;j<y.n;j++)for(let i=0;i<x.n;i++){
     const p=r.projection[k][j*x.n+i]
     rows.push([labels[a],labels[b],i,j,x.points[i],y.points[j],x.step,y.step,p,+ (p>=r.regions[k][0].cut),+(p>=r.regions[k][1].cut),r.carrier,r.T,rows.length===1?address():''].join(','))
   }
 }
 download('pairs.csv',[rows.join('\n')+'\n'])
}
$('voxel').onclick=()=>{
 const [x,y,f]=data.axes
 const h="{'descr': '<f8', 'fortran_order': False, 'shape': ("+[y.n,x.n,f.n].join(', ')+"), }"
 const header=new TextEncoder().encode(h+' '.repeat((64-(11+h.length)%64)%64)+'\n')
 const magic=new Uint8Array([147,78,85,77,80,89,1,0,header.length%256,header.length>>8])
 const array=data.voxel.slice()
 if(new Uint8Array(new Uint16Array([1]).buffer)[0]!==1){
   const view=new DataView(array.buffer)
   for(let i=0;i<array.length;i++)view.setFloat64(i*8,array[i],true)
 }
 download('mass.npy',[magic,header,array],'application/octet-stream')
}
window.addEventListener('gw-language',()=>{controls();draw();showBatch()})
new ResizeObserver(()=>{if(data)draw();if(batch)ppPlot($('pp'),batch.stats,tr)}).observe($('mapPane'))
controls();draw();start()
