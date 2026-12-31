import {axes,norm,groups,compare,curvesCSV} from './populations-model.mjs'

// Share the scatter plot's physical domains. Each group has its own denominator.
export function comparison({$,tr,tag,label,number,options,download}){
 const canvas=$('ecdf'),inks=['#68e1df','#ffbd76']
 let data,at=0,position
 function draw(){
  if(!data)return
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio||1)
  if(!w||!h)return
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  const ctx=canvas.getContext('2d')
  ctx.scale(d,d)
  const left=44,right=w-18,top=14,bottom=h-44,k=data.key
  const fx=v=>left+(right-left)*norm(v,k),fy=p=>bottom-(bottom-top)*p
  position=fx
  const line=(x,y,X,Y,color,width=1)=>{
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y)
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  const text=(v,x,y,anchor='center')=>{
   ctx.fillStyle='#c2dbeb';ctx.font='12px system-ui';ctx.textAlign=anchor;ctx.textBaseline='middle';ctx.fillText(v,x,y)
  }
  ctx.fillStyle='#071624';ctx.fillRect(left,top,right-left,bottom-top)
  for(const p of [0,.25,.5,.75,1]){
   line(left,fy(p),right,fy(p),'#254058');text(100*p+'%',left-6,fy(p),'right')
  }
  for(const [i,v] of axes[k].ticks.entries()){
   if(w<380&&i%2)continue
   line(fx(v),top,fx(v),bottom,'#1b3449');text(number(v),fx(v),bottom+13)
  }
  text(label(k)+' · '+axes[k].key+(axes[k].log?tr('（对数）',' (log)'):''),(left+right)/2,h-7)
  for(let i=0;i<2;i++){
   if(!data.counts[i])continue
   let y=bottom
   ctx.beginPath();ctx.moveTo(left,y)
   for(const r of data.rows){
    const x=fx(r.x)
    ctx.lineTo(x,y);y=fy(r.f[i]);ctx.lineTo(x,y)
   }
   ctx.lineTo(right,top);ctx.lineJoin='round';ctx.strokeStyle=inks[i];ctx.lineWidth=2
   ctx.setLineDash(i?[7,3]:[]);ctx.stroke();ctx.setLineDash([])
  }
  $('probe').replaceChildren()
  const row=data.rows[at]
  if(!row)return
  const x=fx(row.x)
  line(x,top,x,bottom,'#acbfd2aa')
  if(row.gap!==null)line(x,fy(row.f[0]),x,fy(row.f[1]),'#e1e8ef',2)
  $('probe').append(tag('span',axes[k].key+' ≤ '+number(row.x)))
  for(const [i,f] of row.f.entries()){
   if(f===null)continue
   ctx.fillStyle=inks[i];ctx.beginPath();ctx.arc(x,fy(f),4,0,2*Math.PI);ctx.fill()
   const read=tag('b','AB'[i]+'  '+row.n[i]+' / '+data.counts[i]+'  ·  '+(f*100).toFixed(1)+'%')
   read.style.color=inks[i];$('probe').append(read)
  }
 }
 const peakIndex=()=>Math.max(0,data.rows.indexOf(data.peak))
 const inspect=e=>{
  if(!data?.rows.length||!position)return
  const dist=r=>Math.abs(position(r.x)-e.offsetX)
  at=data.rows.reduce((a,r,i)=>dist(r)<dist(data.rows[a])?i:a,0)
  draw()
 }
 canvas.onpointermove=canvas.onclick=inspect
 canvas.onpointerleave=ev=>{if(data&&ev.pointerType==='mouse'&&document.activeElement!==canvas){at=peakIndex();draw()}}
 canvas.onkeydown=e=>{
  if(!data?.rows.length)return
  if(e.key==='Home')at=peakIndex()
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')at=Math.max(0,Math.min(data.rows.length-1,at+(e.key==='ArrowLeft'?-1:1)))
  else return
  e.preventDefault();draw()
 }
 new ResizeObserver(draw).observe(canvas)
 $('saveCurves').onclick=()=>download('GWLab-GWTC3-'+data.kind+'-'+data.key,curvesCSV(data))
 return (events,s)=>{
  const splits={
   O3:['O3a','O3b'],epoch:['O1 + O2','O3'],
   wave:[tr('未收录应变','No local strain'),tr('含应变','With strain')],
   loud:['SNR < 12','SNR ≥ 12']
  }
  const variable=m=>m==='mass'?s.mass:m
  options('split',groups.map(g=>[g,splits[g].join('  /  ')]),s.split)
  options('metric',['mass','spin','z'].map(m=>[m,label(variable(m))]),s.metric)
  data=compare(events,s.split,variable(s.metric));at=peakIndex()
  $('saveCurves').disabled=!data.rows.length
  const {peak,counts,medians}=data
  const names=splits[s.split]
  names.forEach((name,i)=>{
   $('sample'+'AB'[i]).replaceChildren(tag('b','AB'[i]+'  ·  '+name),tag('span','N = '+counts[i]+tr('  ·  中位数 ','  ·  Median ')+number(medians[i])))
  })
  $('separation').textContent=peak?
   tr('最大差异  ','Largest gap  ')+'D = '+number(peak.gap)+'  ·  '+axes[data.key].key+' = '+number(peak.x):
   tr('缺少一组或两组数据，无法比较。','Both groups need data to compare.')
  const skipped=events.length-counts[0]-counts[1]
  $('compareInfo').textContent=skipped?tr('该分组不含 O1、O2，跳过 '+skipped+' 个事件。','This split excludes '+skipped+' O1/O2 events.'):
   tr('使用当前选集的 '+events.length+' 个事件。','Using '+events.length+' selected events.')
  canvas.setAttribute('aria-label',label(data.key)+' · '+names.join(' / ')+' · '+$('separation').textContent)
  draw()
 }
}
