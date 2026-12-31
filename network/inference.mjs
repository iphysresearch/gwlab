import {instrument,simulate,challenge,decode} from './blind-model.mjs'
import {sampleMixture,summarize,settings} from './inference-model.mjs'
import {colors,skyPlot,jointPlot,tracePlot,barPlot} from './inference-plots.mjs'
const $=id=>document.getElementById(id),page=$('mixture')
const tr=(zh,en)=>window.GWEnglish?.lang==='en'?en:zh
const labels=[...page.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const key='gwlab.ae36',params=new URLSearchParams(location.search)
const scenarios={standard:{},close:{days:90,spacing:.25},short:{days:90,count:2,seed:106},noise:{count:0}}
let generation=0,worker,file,local,source='standard',result,summary,active=0,targets=[],digest='',running=false,stage,issue
const fmt=(v,d=2)=>v==null?'—':Number(v).toFixed(d)
function error(code){
 issue=code
 const messages={
  input:tr('无法读取这份观测。请打开由多源盲搜或四频带页导出的 3 mHz A/E JSON。','Cannot read this observation. Open a 3 mHz A/E JSON exported by Blind search or Four bands.'),
  session:tr('当前标签页没有可用观测。请从盲搜页重新进入，或打开 A/E 文件。','No observation in this tab. Return to Blind search or open an A/E file.'),
  stopped:tr('已停止，未使用未完成的采样链。','Stopped. Partial chains were discarded.'),
  worker:tr('推断失败。请检查输入或减小步数后重试。','Inference failed. Check the file or reduce the step count.'),
  seed:tr('采样种子需为 0 至 4294967295 的整数。','Enter an integer seed from 0 to 4294967295.'),
  dirty:tr('设置已更改。重新运行后查看新区间。','Settings changed. Run again to see updated intervals.')
 }
 $('error').hidden=!code;$('error').textContent=messages[code]||''
}
function label(){
 const title=source==='blind'?tr('来自盲搜 · 原始混合观测','From Blind search · original mixture'):
 source==='global'?tr('四频带原始观测 · 3 mHz','Original band from global fit · 3 mHz'):
 source==='file'?tr('本地文件 · 原始混合观测','Local file · original mixture'):tr('模拟混合观测','Simulated mixture')
 $('origin').textContent=file?title+' · '+file.days+' d · 6 × 512 · SHA-256 '+(digest?digest.slice(0,14)+'…':'—'):''
 $('origin').title=digest
 $('progress').textContent=running?(stage?.stage==='chain'?tr('并行回火采样 ','Parallel tempering ')+stage.step+' / '+stage.total:
 tr('全天区盲搜初始化…','Initializing from an all-sky search…')):result?
 tr('冷链保留 ','Cold draws ')+result.summary.n+' · '+tr('两组 × 三温度','Two ensembles × three temperatures'):''
}
function toggle(){
 for(const id of ['save','csv'])$(id).disabled=!result
 $('stop').disabled=!running
 $('data').disabled=!file
 $('run').disabled=running||!file
 $('clear').disabled=!local
 $('result').hidden=!result
 $('meter').hidden=!running
 $('meter').value=stage?.step/stage?.total||0
 page.setAttribute('aria-busy',running)
 label()
}
function translate(){
 for(const [el,cn] of labels)el.textContent=tr(cn,el.dataset.en)
 document.title=page.querySelector('h1').textContent+' · GWLab'
 $('sky').setAttribute('aria-label',tr('黄道全天区条件样本','Conditional ecliptic all-sky samples'))
 $('cloud').setAttribute('aria-label',tr('两条冷链的频偏联合分布','Frequency-offset pairs in both cold chains'))
 $('trace').setAttribute('aria-label',tr('按保留步排列的链轨迹','Traces by retained step'))
 $('bars').setAttribute('aria-label',tr('不同源数的冷链访问比例','Cold-chain visits by source count'))
 label();error(issue)
 if(result)render()
}
function paint(){
 // A hidden tab, collapsed parent or pending navigation may have no layout.
 // ResizeObserver will repaint when the projection has a positive radius.
 if(!result||$('result').hidden||$('sky').clientWidth<=12||$('sky').clientHeight<=15)return
 const k=summary.k,chains=result.chains.map(c=>c.filter(s=>s.k===k))
 const sets=summary.source.map((s,i)=>{
  const a=chains.flat().map(x=>x.sources[i])
  a.center=s.regions[0].center
  return a
 })
 targets=skyPlot($('sky'),sets,active)
 jointPlot($('cloud'),k?chains.map(c=>c.map(s=>s.sources[active])):[],$('coord').value)
 tracePlot($('trace'),result.chains,$('traceMode').value,tr('保留步序','Retained step'))
 barPlot($('bars'),summary.count,k)
}
function marker(i){
 const button=document.createElement('button')
 button.style.setProperty('--key',colors[i]);button.textContent=i+1
 button.setAttribute('aria-pressed',i===active)
 button.setAttribute('aria-label',tr('选择频序 ','Select rank ')+(i+1))
 button.onclick=()=>{active=i;render();$('keys').children[i].focus({preventScroll:true})}
 return button
}
function render(){
 const {k,source:stars,count,n,logLike}=summary,s=stars[active]
 $('keys').replaceChildren(...stars.map((_,i)=>marker(i)))
 $('count').replaceChildren(...count.flatMap((v,i)=>v?[new Option('K = '+i+'  ·  '+v+'/'+n,i)]:[]))
 $('count').value=k
 $('focus').textContent=k?tr('频序 ','Rank ')+(active+1)+tr(' · 联合样本',' · paired samples'):tr('未分辨出波源','No resolved source')
 $('mode').textContent=k?tr('按频率排序 · K = ','Frequency ranks · K = ')+k:tr('仅噪声模型','Noise model only')
 $('coord').disabled=!k
 $('ess').textContent=s?'Δf  R̂ '+fmt(s.diagnostics.frequency.rhat)+' · ESS '+fmt(s.diagnostics.frequency.ess,0):''
 const regions=s?.regions.filter(q=>q.p>=.02)||[]
 $('regionInfo').textContent=!k?'':tr('样本簇 ≥ 2%  ','Clusters ≥ 2%  ')+regions.length+' · '+regions.slice(0,4).map(q=>fmt(q.p*100,1)+'%').join(' / ')
 $('rows').replaceChildren()
 stars.forEach((x,i)=>{
  const row=$('rows').insertRow()
  if(i===active)row.className='selected'
  row.insertCell().append(marker(i))
  for(const [v,d,scale] of [[x.f,2,1],[x.lon,2,1],[x.lat,2,1],[x.h0,2,1e22],[x.inclination,1,1]]){
   const cell=row.insertCell(),small=document.createElement('small')
   small.textContent=' ['+fmt(v[0]*scale,d)+', '+fmt(v[2]*scale,d)+']'
   cell.append(fmt(v[1]*scale,d),small)
  }
 })
 $('visits').textContent=tr('盲搜起点 K = ','Initial K = ')+result.initialization.k
 $('counts').textContent=tr('前景 α  ','Foreground α  ')+summary.foreground[1]+' ['+summary.foreground[0]+', '+summary.foreground[2]+'] · K R̂ '+fmt(summary.number.rhat)
 const stats=result.stats
 let accepted=0,attempts=0
 for(const c of stats)for(const t of ['birth','death']){
  accepted+=c[t]?.accepted||0;attempts+=c[t]?.attempts||0
 }
 $('diagnosis').textContent='log L   R̂ '+fmt(logLike.rhat)+' · ESS '+fmt(logLike.ess,0)+' · '+tr('冷链增删接受数 ','Cold birth/death accepts ')+accepted+'/'+attempts
 const weak=[logLike,...stars.flatMap(q=>Object.values(q.diagnostics))].some(q=>q.rhat===null||q.rhat>1.05||q.ess<100)
 const notes=[]
 if(weak)notes.push(tr('链间差异或自相关较大，区间仅供探索。请增加步数并更换种子复核。','Chains disagree or mix slowly. Treat intervals as exploratory. Run longer and compare seeds.'))
 if(count.filter(Boolean).length===1)notes.push(tr('两条冷链只访问一个源数，不能据此认定源数确定。','Only one count visited by the cold chains. Count uncertainty remains unresolved.'))
 if(k===result.config.maxK)notes.push(tr('已到源数上限。','Source-count ceiling reached.'))
 if(regions.length>1)notes.push(tr('多个样本簇可能是简并解或频序交换。','Separate clusters can reflect degeneracies or rank exchanges.'))
 $('warning').hidden=!notes.length;$('warning').textContent=notes.join(' ')
 page.dataset.k=k;page.dataset.rank=active+1
 paint()
}
function cancel(reason){
 generation++;worker?.terminate();worker=null
 running=false;result=null;stage=null
 page.dataset.ready='false'
 for(const k of ['rank','k','backend'])delete page.dataset[k]
 error(reason);toggle()
}
function start(){
 cancel(null)
 if(!file){error('session');return}
 const id=generation
 let config
 try{config=settings({steps:+$('steps').value,rate:+$('rate').value,scale:+$('scale').value,seed:$('seed').valueAsNumber,noise:$('noise').value})}
 catch{error('seed');return}
 running=true;toggle()
 const fail=()=>{if(generation===id){cancel('worker');page.dataset.ready='error'}}
 const finish=(data,backend)=>{
  if(generation!==id)return
  worker?.terminate();worker=null
  result=data;summary=data.summary;active=0;running=false
  page.dataset.backend=backend
  toggle();render();page.dataset.ready='true'
 }
 const fallback=()=>{
  if(generation!==id)return
  worker?.terminate()
  const it=sampleMixture(file,config)
  function batch(){
   if(generation!==id)return
   try{
    const next=it.next()
    if(next.done)finish(next.value,'main')
    else{stage=next.value;toggle();setTimeout(batch,0)}
   }catch{fail()}
  }
  setTimeout(batch,0)
 }
 try{
  worker=new Worker(new URL('./inference-worker.mjs',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>{
   if(generation!==id)return
   if(data.failed)fail()
   else if(data.progress){stage=data.progress;toggle()}
   else finish(data.result,'worker')
  }
  worker.onerror=e=>{e.preventDefault();fallback()}
  worker.postMessage({file,config})
 }catch{fallback()}
}
async function inspect(record){
 const bytes=new TextEncoder().encode(JSON.stringify(record))
 let sha=''
 if(crypto.subtle){
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  sha=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
 }
 if(file===record){digest=sha;page.dataset.sha256=sha;label()}
}
function load(name,record){
 cancel(null)
 source=name
 if(record){
  local={name,record};$('opened').disabled=false
  $('case').value='file';file=record
 }else{
  const cfg=scenarios[name],m=instrument(cfg.days||365.25)
  file=challenge({T:m.T,data:simulate(m,cfg).data})
  $('case').value=name
 }
 digest='';page.dataset.sha256='';page.dataset.origin=name
 inspect(file);start()
}
function download(name,data,type='json'){
 const a=document.createElement('a'),u=URL.createObjectURL(new Blob([type==='json'?JSON.stringify(data):data],{type:'application/octet-stream'}))
 a.href=u;a.download='GWLab-mixture-'+name+'.'+type;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
}
$('data').onclick=()=>download('AE',file)
$('save').onclick=()=>download('chains',{...result,observationSHA256:digest})
$('csv').onclick=()=>{
 const rows=['sha256,chain,step,k,alpha,log_likelihood,rank,longitude_deg,latitude_deg,df_nHz,h0,inclination_deg,psi_rad,phase_rad']
 result.chains.forEach((c,i)=>c.forEach(({k,alpha,logLike,sources},j)=>{
  const base=[digest,i+1,j+1,k,alpha,logLike]
  if(!k)rows.push(base.concat(Array(8).fill('')).join(','))
  sources.forEach((p,t)=>rows.push([...base,t+1,p.lon,p.lat,p.f_nHz,p.h0,p.inclination,p.psi_rad,p.phase_rad].join(',')))
 }))
 download('samples',rows.join('\n')+'\n','csv')
}
$('case').onchange=()=>{
 history.replaceState(null,'',location.pathname)
 const name=$('case').value
 if(name==='file')load(local.name,local.record)
 else load(name)
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 const f=$('file').files[0];$('file').value=''
 if(!f)return
 const before=generation
 try{
  if(f.size>1024*1024)throw Error()
  const o=JSON.parse(await f.text())
  if(generation!==before)return
  decode(o)
  history.replaceState(null,'',location.pathname)
  load('file',o)
 }catch{if(before===generation)error('input')}
}
$('clear').onclick=()=>{
 try{sessionStorage.removeItem(key)}catch{}
 local=null;$('opened').disabled=true
 history.replaceState(null,'',location.pathname)
 load('standard')
}
$('count').onchange=()=>{
 summary=summarize(result.chains,file.days*86400,+$('count').value);active=0;render()
}
$('sky').onclick=e=>{
 const box=e.currentTarget.getBoundingClientRect()
 const x=e.clientX-box.left,y=e.clientY-box.top
 const i=targets.findIndex(q=>Math.min(Math.hypot(q.x-x,q.y-y),Math.hypot(q.lx-x,q.ly-y))<22)
 if(i>=0){active=i;render()}
}
$('coord').onchange=$('traceMode').onchange=paint
$('run').onclick=start
$('stop').onclick=()=>cancel('stopped')
for(const id of ['steps','noise','seed','rate','scale'])$(id).oninput=()=>cancel('dirty')
window.addEventListener('gw-language',translate)
new ResizeObserver(paint).observe($('sky'))
translate()
const from=params.get('from')
if(from==='blind'||from==='global'){
 try{
  const record=JSON.parse(sessionStorage.getItem(key))
  decode(record);load(from,record)
 }catch{cancel('session');page.dataset.ready='missing'}
}else load(Object.hasOwn(scenarios,params.get('case'))?params.get('case'):'standard')
