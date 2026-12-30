import {catalog,sourceFor} from './population33.mjs'
import {IDS,DAY} from './model.mjs'
import {read,params,periods,years} from './galaxy-io.mjs'
import {chooseNodes} from './bands34.mjs'
import {coordinates} from './bayes-model.mjs'
import {sky,profile,fraction,fmt} from './bayes-plots.mjs'

const $=id=>document.getElementById(id),root=$('bayes')
const tr=(zh,en)=>window.GWEnglish.lang==='en'?en:zh
const texts=[...root.querySelectorAll('[data-en]')].map(x=>[x,x.textContent])
const par=new URL(location.href).searchParams
const pick=(k,def,values)=>values.find(x=>String(x)===par.get(k))??def
let state=read(par),fine=par.get('fine')==='1',noise=par.get('noise')!=='0',
    seed=/^\d{1,10}$/.test(par.get('seed'))&&+par.get('seed')<=4294967295? +par.get('seed'):104,
    scale=pick('prior',1,[.3,1,3]),level=pick('level',.9,[.5,.9]),all=par.get('view')==='all'
const custom=state.id==='custom'?{...state.s}:null
let worker,job=0,data,busy=false,error='',first=true
const percent=v=>(100*v).toFixed(1)+'%'
const name=id=>({taiji:tr('太极','Taiji'),lisa:'LISA',tianqin:tr('天琴','TianQin')})[id]
const selected=()=>state.plan.selected.map(k=>name(k)+' '+Math.round(100*state.plan.duty[k])+'%').join('  ·  ')
function options(k,rows,id){
 $(k).replaceChildren(...rows.map(([v,l])=>new Option(l,v)));$(k).value=id
}
function urlParams(){
 const p=params(state)
 for(const [key,v] of Object.entries({level,prior:scale,noise:+noise,seed,fine:+fine,view:all?'all':'local'}))p.set(key,v)
 return p
}
function sync(){
 $('return').href='./galaxy.html?'+params(state)
 if(!first)history.replaceState(null,'','?'+urlParams())
}
function controls(){
 for(const [el,s] of texts)el.textContent=tr(s,el.dataset.en)
 document.title=root.querySelector('h1').textContent+' · GWLab'
 const sources=catalog.filter(q=>q.kind==='verification'||q.id===state.id).map(q=>[q.id,q.name])
 if(custom)sources.unshift(['custom',tr('自定义双星','Custom binary')])
 options('binary',sources,state.id)
 options('fg',years.map(y=>[y,y?y+tr(' 年残余',' yr residual'):tr('关闭','Off')]),state.settings.foreground)
 options('span',periods.map(d=>[d,d+tr(' 天',' d')]),state.plan.days)
 $('detectors').replaceChildren(...IDS.map((id,i)=>{
   const label=document.createElement('label'),b=document.createElement('input')
   b.type='checkbox';b.id='use-'+id;b.checked=state.plan.selected.includes(id)
   label.style.color=['#88e8de','#ffc677','#bdaaff'][i]
   b.onchange=()=>{
     const ids=IDS.filter(k=>$('use-'+k).checked)
     if(!ids.length){b.checked=true;return}
     state.plan.selected=ids;run()
   }
   label.append(b,name(id));return label
 }))
 $('seed').value=seed;$('noise').value=+noise;$('scale').value=scale
 $('fine').checked=fine;$('season').checked=state.plan.seasonal
 $('sky').setAttribute('aria-label',tr('后验天区与 Fisher 椭圆','Sky posterior and Fisher ellipse'))
 $('profile').setAttribute('aria-label',tr('累计概率与面积','Enclosed probability by area'))
}
function message(){
 const {s,plan,settings}=state
 $('seed').disabled=$('resample').disabled=!noise
 $('context').textContent=tr('固定频率 ','Fixed frequency ')+(s.frequency*1e3).toFixed(5)+' mHz  ·  '+
   tr('起始日 ','Day ')+plan.start/DAY+'  ·  '+selected()+(settings.foreground?settings.angular==='fixed'?tr('  ·  固定模板','  ·  Fixed template'):tr('  ·  频变前景','  ·  Evolving foreground'):'')
 $('progress').textContent=busy?tr('计算中…','Computing…'):error==='off'?tr('没有有效观测，请修改星座或时长。','No exposure. Change network or span.'):
   error?tr('计算失败，请重置或换一个波源。','Unable to compute. Reset or choose another source.'):
   data?data.evals.toLocaleString('en-US')+tr(' 次似然计算',' likelihood evaluations'):''
}
function draw(){
 message()
 for(const [id,active] of Object.entries({local:!all,all,half:level===.5,outer:level===.9}))$(id).setAttribute('aria-pressed',active)
 const title=Math.round(100*level)+'%'
 $('hpd').textContent=title+tr(' 最高密度区',' HPD region')
 $('pred').textContent=title+' Fisher'
 if(!data)return
 const res=level===.9?data.p90:data.p50,f=data.fisher,area=f.area*fraction(level)
 const vis=sky($('sky'),data,level,all,tr)
 profile($('profile'),data,level,tr)
 $('ba').textContent=fmt(res.area)+' deg²';$('fi').textContent=area?fmt(area)+' deg²':'—'
 $('ratio').textContent=area?fmt(res.area/area)+' ×':'—'
 $('offset').textContent=fmt(data.map.offset)+'°'
 $('inside').textContent=data.truth>=res.cut?tr('是','Yes'):tr('否','No')
 $('snr').textContent=fmt(data.snr)
 const diff=data.history.at(-1).relative
 $('error').textContent=percent(diff)
 const explain=area?tr('在相同的固定频率模型下，贝叶斯区域面积与 Fisher 预测之比为 ','For the same fixed frequency the ratio of Bayesian to Fisher area is ')+fmt(res.area/area)+tr('。','. '):
  f.status==='weak'?tr('信噪比低于 8，局部预测已隐藏。','SNR is below 8. The local forecast is hidden. '):
  tr('局部预测退化或跨度过大，无法可靠绘制椭圆。','The local forecast is degenerate or too broad for an ellipse. ')
 $('verdict').textContent=explain+tr('网格圈内概率 ','Grid mass ')+percent(res.mass)+
  tr('，当前视野包含约 ',' · Visible mass ≈ ')+percent(vis)+tr('。','.')+
  (!data.stable||state.s.frequency>.01||state.plan.days<=30&&state.s.frequency>=.004?tr(' 网格可能漏掉窄峰，请加密对比。',' Narrow modes may be unresolved. Check the finer grid.'):'')+
  (state.settings.foreground&&state.settings.angular!=='fixed'&&state.s.frequency>.004?tr(' 角权重沿用 4 mHz 边界。',' Angular weights use the 4 mHz edge.'):'')
 $('audit').textContent=tr('以注入方向为原点的等面积圆柱投影，向左为东，向上为北。青色边界圈出最高密度网格。','Equal-area cylinder centred on the injection. East is left and north is up at the centre. Cyan marks highest-density cells. ')+
  data.cells.length.toLocaleString('en-US')+tr(' 个天区单元，',' sky cells, ')+data.rows+tr(' 个复观测量。末轮变化只衡量网格稳定性。',' complex measurements. The last change tests grid stability only.')
 Object.assign(root.dataset,{level,area:res.area,fisher:area||'',visible:vis,inside:data.truth>=res.cut,offset:data.map.offset,snr:data.snr,source:state.id,seed,stable:data.stable})
}
function run(){
 worker?.terminate();worker=null
 const ticket=++job
 sync();first=false
 error='';busy=true;data=null
 root.dataset.ready='false';root.setAttribute('aria-busy','true');$('download').disabled=true
 for(const id of ['ba','fi','ratio','offset','inside','snr','error','coords','verdict','audit'])$(id).textContent='—'
 for(const id of ['sky','profile'])$(id).width=$(id).width
 draw()
 const payload={s:state.s,plan:structuredClone(state.plan),settings:structuredClone(state.settings),nodes:chooseNodes(state.s,state.settings),scale,noise,seed,fine}
 const finish=(r,backend)=>{
   if(ticket!==job)return
   worker?.terminate();worker=null;busy=false;data=r.result;error=r.error||''
   root.dataset.backend=backend;root.setAttribute('aria-busy','false')
   root.dataset.ready=String(!!data);$('download').disabled=!data
   draw()
 }
 const progress=n=>{if(ticket===job)$('progress').textContent=n.toLocaleString('en-US')+tr(' 次计算…',' evaluations…')}
 const fallback=async()=>{
   if(ticket!==job)return
   worker?.terminate();worker=null
   try{
     const {skyPosterior}=await import('./bayes-model.mjs')
     const gen=skyPosterior(payload)
     while(ticket===job){
       const r=gen.next()
       if(r.done){finish({result:r.value},'main');return}
       progress(r.value.evals);await new Promise(resolve=>setTimeout(resolve,0))
     }
   }catch(e){finish({error:e.message},'main')}
 }
 if(!globalThis.Worker){fallback();return}
 try{
   worker=new Worker(new URL('./bayes-worker.mjs',import.meta.url),{type:'module'})
   worker.onmessage=({data:r})=>r.evals?progress(r.evals):finish(r,'worker')
   worker.onerror=e=>{e.preventDefault();fallback()}
   worker.postMessage(payload)
 }catch{fallback()}
}
$('binary').onchange=e=>{state.id=e.target.value;state.s=state.id==='custom'?{...custom}:sourceFor(state.id);run()}
$('fg').onchange=e=>{state.settings.foreground=+e.target.value;run()}
$('span').onchange=e=>{state.plan.days=+e.target.value;state.plan.start=Math.min(state.plan.start,Math.floor(365.25-state.plan.days)*DAY);run()}
$('noise').onchange=e=>{noise=!!+e.target.value;run()}
$('season').onchange=e=>{state.plan.seasonal=e.target.checked;run()}
$('fine').onchange=e=>{fine=e.target.checked;run()}
$('seed').onchange=e=>{seed=Math.max(0,Math.min(4294967295,Math.round(+e.target.value||0)));e.target.value=seed;run()}
$('scale').onchange=e=>{scale=+e.target.value;run()}
$('resample').onclick=()=>{seed=(seed+1)>>>0;$('seed').value=seed;run()}
for(const [id,val] of Object.entries({half:.5,outer:.9,all:true,local:false}))$(id).onclick=()=>{
 if(typeof val==='boolean')all=val;else level=val
 sync();draw()
}
$('reset').onclick=()=>{
 state=read(new URLSearchParams());level=.9;seed=104;all=fine=false;noise=true;scale=1
 controls();run()
}
$('share').onclick=async()=>{
 sync()
 try{await navigator.clipboard.writeText(location.href);$('progress').textContent=tr('链接已复制','Link copied')}catch{$('progress').textContent=tr('请复制地址栏链接','Copy the address from your browser')}
}
$('download').onclick=()=>{
 if(!data)return
 const rows=['source,frequency_Hz,seed,noise,prior_scale,lon_deg,lat_deg,u_rad,sin_beta,du_rad,d_sin_beta,solid_sr,log_density_relative,probability,hpd50,hpd90,settings_url']
 for(const c of data.cells){
   const {l,b}=coordinates(data.center,c.u,c.v)
   rows.push([state.id,state.s.frequency,seed,+noise,scale,(l*180/Math.PI%360+360)%360,b*180/Math.PI,c.u,c.v,2*c.a,2*c.h,c.solid,c.logp-data.p90.peak,c.prob,+(c.logp>=data.p50.cut),+(c.logp>=data.p90.cut),rows.length===1?new URL('?'+urlParams(),location.href).href:'' ].join(','))
 }
 const el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'text/csv'}))
 el.download='GWLab-'+state.id+'-sky.csv';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),2000)
}
window.addEventListener('gw-language',()=>{controls();draw()})
new ResizeObserver(()=>{if(data)draw()}).observe($('mapPane'))
controls();run()
