// One wavefront label and one Taiji reception instant, even after a page change.
let tripWarning27=''
function updateTrip27(v){
 const h=v.h
 write('j27-note',tripWarning27||(!low()?'进入 TDI 需选择毫赫兹源':fmtF(h.f)+' · '+(Number.isFinite(v.c?.b)?'同一波前':'星历窗外')))
 $('j27-mosa').textContent=Math.round(roam5.state().p)===3?'返回编队':'进入 MOSA'
}
function startJourney27(){
 const store=window.GWJourney27
 let notice
 const msg=t=>{
   clearTimeout(notice);tripWarning27=t;write('j27-note',t)
   notice=setTimeout(()=>{tripWarning27='';roam5.rebuild()},6000)
 }
 const restore=store?.read(),src=restore?.source
 if(src){
   const {kind,distFactor,ra,dec,inc,psi,pair,rev,day,sec}=src
   Object.assign(s,{kind,distFactor,ra,dec,inc,psi,pair,rev,day,sec,playing:false,frame:'sky',focused:false})
   if(Number.isFinite(src.rate))s.rate=src.rate
   sync6.aligned=true
   m=sourceModel();s.sec=clamp(sec,0,m.duration)
   refresh()
   // Cursor measures detector seconds. Re-evaluate the retarded wavefront,
   // including the spacecraft centroid motion, before moving the source slider.
   const B=baseline6(sky,g.day)
   const elapsed=((restore.cursor??src.cursor0)-src.cursor0)*2
   const back=B.phase(B.align(s.sec)+elapsed)
   if(elapsed){
     if(Number.isFinite(back)&&back>=0&&back<=m.duration)s.sec=back
     else msg('游标超出波源窗口，已回到传入的参考帧')
   }
   for(const axis of ['X','Y']){
    const input=$('r-dws'+axis)
    if(input&&Number.isFinite(src['dws'+axis])){
      input.value=src['dws'+axis];input.dispatchEvent(new Event('input'))
    }
   }
   roam5.rebuild()
   if(s.mode==='solar'&&!roam5.active)taiji.state.tripDay=g.day
 }else if(low()&&['#solar','#space'].includes(location.hash)){
   sync6.aligned=true;roam5.rebuild()
 }
 $('travel27').onclick=()=>{
   // The solar overview uses a schematic orbital phase. Its native TCB
   // sampling index is kept when entering a numerical Triangle snapshot.
   const day=taiji.state.tripDay??taiji.state.idx/window.__TAIJI_DATA__.samplesPerDay
   if(Number.isFinite(day))setRelativeDay(clamp(day,0,orbit3.measuredEnd))
   if(s.frame!=='sky')s.frame='sky'
   s.playing=false;sync6.aligned=true;refresh()
   roam5.select('space',0);roam5.rebuild()
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)roam5.travel(1)
 }
 $('j27-mosa').onclick=()=>{
   const n=Math.round(roam5.state().p)
   roam5.travel(n===3?1:3)
 }
 function transfer(name){
   if(!store)return msg('无法保存联动状态，请重新载入工作区')
   if(!low()){
     $('r').classList.add('scopeOpen')
     $('r-source').focus()
     return msg('请在事件监视器选择双白矮星或大质量双黑洞')
   }
   if(s.frame!=='sky'||!sync6.advanced){
     return msg('请在快照视图选择天球坐标后再连接')
   }
   const old=store.read()
   const B=baseline6(sky,g.day),time=B.align(s.sec)
   // Fit the whole recorded interval without changing the selected arrival.
   const offset=g.day*86400+time-512
   const cursor=clamp(Math.round(s.sec/2),Math.max(0,Math.ceil((offset-363.9466*86400)/2)),Math.min(2047,Math.floor(offset/2)))
   const day=g.day+(time-512-2*cursor)/86400
   if(cursor<0||cursor>2047||!Number.isFinite(day)||day<0||day>363.9466)return msg('星历余量不足，请在星座快照中调整观测日')
   const h=m.at(s.sec),p=sky.ecl.p.toArray(),q=sky.ecl.q.toArray()
   const source={kind:s.kind,sec:s.sec,phase:h.phase,inc:s.inc,ra:s.ra,dec:s.dec,psi:s.psi,
     h:m.peak*(h.f/m.f1)**(2/3)*1e21,f:h.f*1000,tc:m.tc,cursor0:cursor,duration:m.duration,
     k:sky.ecl.n.toArray().map(x=>-x),p,q,distFactor:s.distFactor,
     day:s.day,rate:s.rate,rev:s.rev,pair:s.pair,dwsX:Number($('r-dwsX')?.value),dwsY:Number($('r-dwsY')?.value)}
   const vertex=old?.source&&old.source.pair===s.pair&&old.source.rev===s.rev?old.tdi.vertex:g.rx+1
   const result=store.save({source,cursor,tdi:{...old?.tdi,vertex:vertex||g.rx+1,day},timeline:true,mode:old?.mode??2})
   if(!result.source)return msg('参数超出支持范围，已留在当前场景')
   const host=window.frameElement?.id==='gw20-legacy'?window.parent:window
   host.location.assign(store.link(name))
 }
 $('j27-tdi').onclick=()=>transfer('tdi')
 $('j27-inst').onclick=()=>transfer('instrument')
}
startJourney27()
