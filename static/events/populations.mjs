import {reflectURL} from './location.mjs'
import {verify,csvEvents,periods,colors,format} from './gwtc3-model.mjs'
import {comparison} from './populations-cdf.mjs'
import {axes,networks,value,limits,norm,scale,distribution,quantile,select,fromParams,params} from './populations-model.mjs'
const $=id=>document.getElementById(id),root=$('populations'),canvas=$('scatter')
const tr=(zh,en)=>window.GWEnglish?.lang==='en'?en:zh
const label=k=>tr(...axes[k].label)
const fixed=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
let s=fromParams(new URLSearchParams(location.search)),events,selected=[],active,points=[],box,drag
const number=n=>n==null?'—':String(+n.toFixed(3)).replace(/^-/,'−')
const tag=(type,text)=>{const e=document.createElement(type);e.textContent=text;return e}
const options=(id,values,now)=>{
 $(id).replaceChildren(...values.map(([v,t])=>new Option(t,v)));$(id).value=now
}
const dark='#a7c6d9',light='#eef8ff'
const tones={primary:'#66d7fc',secondary:'#66d7fc',chirp:'#66d7fc',spin:'#edac80',z:'#64ddcb'}
const color=v=>{
 const set=[[102,215,252],[101,235,192],[255,188,105],[237,141,173]]
 const x=Math.min(1,Math.max(0,v))*3,i=Math.min(2,Math.floor(x))
 return 'rgb('+set[i].map((a,k)=>Math.round(a+(x-i)*(set[i+1][k]-a))).join(',')+')'
}
const keys=()=>[s.mass,'spin','z']
const colorKey=()=>s.y==='z'?'spin':'z'
const clamp=x=>Math.min(1,Math.max(0,x))
const coordinate=(px,k,a,b)=>scale(clamp((px-a)/(b-a)),k)
function plot(){
 if(!events)return
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio||1)
 if(!w||!h)return
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 const ctx=canvas.getContext('2d')
 ctx.scale(d,d)
 const l=40,r=w-17,t=26,b=h-42
 box={l,r,t,b}
 const line=(x,y,X,Y,c,w=1)=>{
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
 }
 const text=(a,x,y,align='center',c=dark)=>{
   ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.font='12px system-ui';ctx.fillText(a,x,y)
 }
 const fx=v=>l+(r-l)*norm(v,s.mass),fy=v=>b-(b-t)*norm(v,s.y)
 ctx.fillStyle='#071624';ctx.fillRect(l,t,r-l,b-t)
 for(const v of axes[s.mass].ticks){
   if(w<410&&[2,5,20,50].includes(v))continue
   line(fx(v),t,fx(v),b,'#1e354a');text(v,fx(v),b+14)
 }
 for(const v of axes[s.y].ticks){
   line(l,fy(v),r,fy(v),v===0?'#537088':'#1e354a')
   text(number(v),l-8,fy(v),'right')
 }
 text(label(s.y)+' · '+axes[s.y].key,l,9,'left',light)
 text(label(s.mass)+' · '+axes[s.mass].key+tr('（对数）',' (log)'),(l+r)/2,h-6,'center',light)
 points=[]
 const draw=(e,chosen)=>{
   const x=fx(value(e,s.mass)),y=fy(value(e,s.y)),k=colorKey(),main=e===active
   const ink=color(norm(value(e,k),k))
   if(chosen)points.push({e,x,y})
   ctx.save()
   ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip()
   if(chosen&&(s.bars||main)){
     const m=limits(e,s.mass),v=limits(e,s.y)
     ctx.globalAlpha=main?.85:.27
     if(m)line(fx(m[0]),y,fx(m[1]),y,ink,1.4)
     if(v)line(x,fy(v[0]),x,fy(v[1]),ink,1.4)
   }
   ctx.globalAlpha=main?1:chosen?.84:.25
   ctx.beginPath();ctx.arc(x,y,main?6:chosen?(w<430?3.8:5.2):3.5,0,Math.PI*2)
   ctx.fillStyle=chosen?ink:'#7c9bb8';ctx.fill();ctx.strokeStyle=main?'white':'#071522';ctx.lineWidth=1.3;ctx.stroke()
   if(main){
     ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.strokeStyle='#f2fafc';ctx.stroke()
     const isLeft=x<(l+r)/2
     const q=Math.max(l+4,Math.min(r-131,x+(isLeft?14:-145))),j=Math.min(b-14,Math.max(t+13,y-21))
     ctx.fillStyle='#091d2ffa';ctx.fillRect(q-4,j-10,133,20);text(e.name,q,j,'left',light)
   }
   ctx.restore()
 }
 const chosen=new Set(selected)
 for(const e of events)if(!chosen.has(e))draw(e,false)
 for(const e of selected)if(e!==active)draw(e,true)
 if(active)draw(active,true)
 if(drag){
   ctx.fillStyle='#55ccdd2b';ctx.strokeStyle='#92ecf9'
   for(const action of ['fillRect','strokeRect'])ctx[action](drag.x,drag.y,drag.u-drag.x,drag.v-drag.y)
 }
}
function controls(){
 document.title=tr('GWTC-3 双星群体','GWTC-3 binary populations')+' · GWLab'
 for(const [el,zh] of fixed)el.textContent=tr(zh,el.dataset.en)
 options('run',[['all',tr('全部轮次','All runs')],...periods.map(k=>[k,k])],s.run)
 options('mass',['primary','secondary','chirp'].map(k=>[k,label(k)]),s.mass)
 options('snr',[0,8,12,16,20].map(v=>[v,v?'≥ '+v:tr('不限','Any')]),s.snr)
 options('site',networks.map(n=>[n,n==='any'?tr('不限','Any'):n]),s.site)
 $('onlyWave').disabled=s.site!=='any'
 $('onlyWave').checked=s.wave||s.site!=='any';$('bars').checked=s.bars
 $('reset').title=tr('恢复全部事件与初始参数','Show all events with default settings')
 for(const k of ['spin','z'])$(k).setAttribute('aria-pressed',String(s.y===k))
 const count=selected.length+' / '+events.length
 $('count').textContent=count+tr(' 个事件',' events')
 const k=colorKey(),ramp=tag('i','')
 ramp.className='ramp'
 $('legend').replaceChildren(tag('span',label(k)+' · '+axes[k].key),tag('span',number(axes[k].low)),ramp,tag('span',number(axes[k].high)))
 $('ranges').replaceChildren()
 for(const [key,[a,b]] of Object.entries(s.ranges)){
   const button=tag('button',label(key)+'  '+String(+a.toPrecision(5))+' – '+String(+b.toPrecision(5))+'   ×')
   button.onclick=()=>{delete s.ranges[key];render()}
   $('ranges').append(button)
 }
 $('undo').disabled=!Object.keys(s.ranges).length
 canvas.setAttribute('aria-label',count+' · '+label(s.mass)+' × '+label(s.y))
}
function detail(){
 const empty=!active
 $('which').disabled=empty;$('saveSubset').disabled=empty
 $('detail').hidden=empty;$('strain').hidden=!active?.strain
 $('hover').textContent=active?.name||'—'
 options('which',selected.map(e=>[e.name,e.name]),s.id)
 if(!active){
   $('summary').textContent=tr('当前筛选没有匹配项。','No matching events.')
   $('mode').textContent=tr('请放宽筛选范围或重置。','Broaden the filters or reset.')
   return
 }
 $('detail').href='./gwtc3.html?event='+s.id
 const station=s.site.split('+')[0]
 $('strain').href=$('detail').href+(/^[HLV]1$/.test(station)?'&site='+station:'')+'#record'
 $('summary').textContent=[active.run,...keys().map(k=>axes[k].key+'  '+format(value(active,k))),'SNR  '+format(active.fields[5][0])].join('   ·   ')
 $('mode').textContent=tr('一维 90% 区间  ','Marginal 90% intervals  ')+keys().map(k=>{
   const range=limits(active,k)
   return axes[k].key+' '+(range?'['+range.map(number).join(', ')+']':'—')
 }).join('   ·   ')
 if(active.strain)$('mode').textContent+='   ·   '+Object.keys(active.strain.files).join(' + ')+(active.strain.product?' · BayesWave':active.strain.gwpy?tr(' · GWOSC / GWpy · 无质量标志',' · GWOSC / GWpy · No quality flags'):' · GWOSC')
}
function charts(){
 $('histograms').replaceChildren()
 for(const key of keys()){
   const all=distribution(events,key),sub=distribution(selected,key),bins=all.length
   const max=Math.max(...all.map(b=>b.events.length))
   const hist=tag('div',''),top=tag('div',''),chart=tag('div',''),ticks=tag('div','')
   hist.className='hist';top.className='row';chart.className='chart';ticks.className='ticks'
   chart.id='hist-'+key;chart.style.setProperty('--color',tones[key])
   const read=tag('span','')
   const fallback=tr('中位数 ','Median ')+number(quantile(selected,key,.5))
   top.append(tag('b',axes[key].key),read);read.textContent=fallback
   for(const [i,{lo,hi,events:data}] of all.entries()){
     const button=tag('button',''),base=tag('i',''),filtered=tag('b','')
     const n=sub[i].events.length
     button.disabled=!data.length
     const info=number(lo)+' – '+number(hi)+'  ·  '+n+' / '+data.length
     button.setAttribute('aria-label',label(key)+' '+info)
     button.title=info
     button.setAttribute('aria-pressed',String(s.ranges[key]?.[0]===lo&&s.ranges[key]?.[1]===hi))
     base.style.height=data.length/max*100+'%';filtered.style.height=n/max*100+'%'
     button.append(base,filtered)
     button.onfocus=button.onpointerenter=()=>{read.textContent=info}
     button.onblur=button.onpointerleave=()=>{read.textContent=fallback}
     button.onclick=()=>{
       if(s.ranges[key]?.[0]===lo&&s.ranges[key]?.[1]===hi)delete s.ranges[key]
       else s.ranges[key]=[lo,hi]
       render()
     }
     chart.append(button)
   }
   for(const i of [0,.25,.5,.75,1])ticks.append(tag('span',number(scale(i,key))))
   hist.append(top,chart,ticks);$('histograms').append(hist)
 }
 const head=tag('tr','')
 for(const h of [tr('轮次','Run'),'N',...keys().map(k=>axes[k].key)])head.append(tag('th',h))
 $('groups').replaceChildren(head)
 for(const run of [...periods,'all']){
   const row=tag('tr',''),cells=run==='all'?selected:selected.filter(e=>e.run===run)
   const tagRun=tag('td',run==='all'?tr('合计','Total'):run)
   tagRun.style.color=colors[run]||light
   row.append(tagRun,tag('td',cells.length))
   for(const k of keys()){
     const stats=[.5,.25,.75].map(p=>number(quantile(cells,k,p)))
     row.append(tag('td',cells.length?stats[0]+' ['+stats.slice(1).join(', ')+']':'—'))
   }
   $('groups').append(row)
 }
}
const cumulative=comparison({$,tr,tag,label,number,options,download})
function render(){
 if(!events)return
 selected=select(events,s)
 active=selected.find(e=>e.name===s.id)||selected[0]
 if(active)s.id=active.name
 Object.assign(root.dataset,{ready:'true',count:selected.length,event:active?.name||''})
 $('notice').textContent=''
 controls();charts();detail();plot();cumulative(selected,s)
 const url=new URL(location.href);url.search=params(s)
 reflectURL(url)
}
for(const k of ['run','mass','snr','site','split','metric'])$(k).onchange=e=>{
 if(k==='mass')delete s.ranges[s.mass]
 s[k]=k==='snr'?+e.target.value:e.target.value;render()
}
for(const k of ['z','spin'])$(k).onclick=()=>{s.y=k;render()}
$('onlyWave').onchange=e=>{s.wave=e.target.checked;render()}
$('bars').onchange=e=>{s.bars=e.target.checked;render()}
$('which').onchange=e=>{s.id=e.target.value;render()}
$('reset').onclick=()=>{s=fromParams(new URLSearchParams());render()}
$('undo').onclick=()=>{s.ranges={};render()}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);$('notice').textContent=tr('已复制链接','Link copied')}
 catch{$('notice').textContent=location.href}
}
$('saveSubset').onclick=()=>download('GWLab-GWTC3-'+selected.length,csvEvents(selected))
function download(name,data){
 const a=tag('a','')
 a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
 a.download=name+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function nearest(e){
 let d=15,hit
 for(const p of points){
   const r=Math.hypot(e.offsetX-p.x,e.offsetY-p.y)
   if(r<d){d=r;hit=p.e}
 }
 return hit
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 drag={x:e.offsetX,y:e.offsetY,u:e.offsetX,v:e.offsetY}
}
canvas.onpointermove=e=>{
 if(drag){drag.u=e.offsetX;drag.v=e.offsetY;plot()}
 else $('hover').textContent=nearest(e)?.name||active?.name||'—'
}
canvas.onpointerleave=()=>{$('hover').textContent=active?.name||'—'}
canvas.onpointercancel=()=>{drag=null;plot()}
canvas.onpointerup=e=>{
 if(!drag)return
 const {x,y}=drag,{l,r,t,b}=box
 drag=null
 if(Math.hypot(x-e.offsetX,y-e.offsetY)<5){
   const hit=nearest(e)
   if(hit)s.id=hit.name
 }else{
   for(const [k,a,c,lo,hi] of [[s.mass,x,e.offsetX,l,r],[s.y,y,e.offsetY,b,t]]){
     if(Math.abs(a-c)<4)continue
     s.ranges[k]=[a,c].map(q=>coordinate(q,k,lo,hi)).sort((i,j)=>i-j)
   }
 }
 render()
}
canvas.onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)&&active){
   e.preventDefault()
   s.id=selected[(selected.indexOf(active)+selected.length+(e.key==='ArrowRight'?1:-1))%selected.length].name
   render()
 }
}
async function load(){
 try{
   const res=await fetch('gwtc3.json')
   if(!res.ok)throw Error('catalog')
   events=verify(await res.json()).events
 }catch{
   $('notice').textContent=tr('目录读取或校验失败。','Catalog unavailable or invalid.')
   $('retry').hidden=false
   return
 }
 $('retry').hidden=true;render()
 // The first fragment navigation can occur before the catalog has expanded the figures.
 if(location.hash==='#comparison')$('comparison').scrollIntoView({block:'start'})
}
$('retry').onclick=load
new ResizeObserver(plot).observe(canvas)
window.addEventListener('gw-language',render)
load()
