function setupReplay23(state,tools){
 const {canvas,fmt,tag,download,bind,nearest,at}=tools
 let id='0305',V,fetching,fields
 const bank=new Map()
 let M,H,D,W,scene,frame=0,loaded=-1,playing=false,raf=0
 const dt=1000/4096,peak=760,last=916
 const gtime=(j)=>M.rows[state.ref].peakMs+(j-peak)*dt
 const toframe=ms=>clamp(peak+Math.round((ms-M.rows[state.ref].peakMs)/dt),0,last)
 const mode=()=>$('nrfield').value
 function window25(){
  const unit=D.rows[state.ref].massMs/dt
  const at=Math.round(peak+unit*(D.peakPsiU-D.peakU))
  const h=study26.horizons[key26()].frames,mots=mode()==='mots'&&h.length
  const pos=t=>peak+unit*(t-zOrigin25(D))
  const lo=Math.ceil(pos(mots?h[0].t:0)),hi=Math.floor(pos(mots?h.at(-1).t:zEnd25()))
  return [lo,hi,mots?Math.round((lo+hi)/2):clamp(at,lo,hi)]
 }
 function reset25(){seek(window25()[2])}
 const study=setupStudy26(canvas,seek,()=>{stop();render()})
 for(const opt of $('zrun').options)opt.disabled=!study26.runs[opt.value]
 $('zreset').onclick=reset25
 $('zrun').onchange=()=>{stop();render()}
 $('zdetail').onclick=()=>{stop();$('zdetail').setAttribute('aria-pressed',String(!fine26()));render()}
 $('zindex').oninput=e=>seek(+e.target.value)
 for(const [key,polar] of [['zpolar',0],['zoblique',60],['zedge',90]]){
  $(key).onclick=()=>{stop();scene.angle(Math.PI/2,polar*Math.PI/180);render()}
 }
 const mag=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—'
 function cubic(values,x){
  const j=Math.floor(x),d=x-j
  const a=values[j-1],b=values[j],c=values[j+1],e=values[j+2]
  return b+.5*d*(c-a+d*(2*a-5*b+4*c-e+d*(3*(b-c)+e-a)))
 }
 function evaluate(j){
  const {P,ps,ref}=state,model=P.refs[ref],r=M.rows[ref],nr=D.rows[ref],g=gtime(j)
  const du=(j-peak)*dt/nr.massMs,code=(D.peakU+du)*D.codeMass,ah=H.at(code)
  const x=(du-W.u0)/W.du
  const ex={T:cubic(W.T,x),rings:W.shells.map(s=>({r:s.r,R:cubic(s.areal,x),re:cubic(s.re,x),im:cubic(s.im,x)}))}
  const k=Math.round((g-M.t0ms)/M.stepMs)
  const a={g,du,code,ah,ex,k,freq:g<=r.endMs?r.freq[k]:null}
  for(const s of ['H1','L1']){
   const q=model.det[s],ms=g+q.delay
   a[s]={ms,data:at(P.sites[s][ps].data,ms),pred:at(q[ps].template,ms),nr:at(nr[s][ps],ms),
    fit:at(q.plus,ms)+at(q.cross,ms),nrStrain:at(nr[s].strain,ms)}
  }
  return a
 }
 let trace=[],traceKey=''
 function waves(j){
  const {P,ps,ref,level}=state
  const key=[id,ref,ps,level].join('|')
  if(traceKey!==key){
   traceKey=key
   trace=['H1','L1'].map(s=>{
    const q=P.sites[s][ps].q,a=P.refs[ref].det[s],k=(100-level)/2
    return Array.from({length:last+1},(_,i)=>{
     const t=gtime(i)+a.delay
     return [at(P.sites[s][ps].data,t),at(a[ps].template,t),at(D.rows[ref][s][ps],t),level?at(q[k],t):0,level?at(q[100-k],t):0]
    })
   })
  }
  const p=canvas('mwave'),{w,b,c,line,text}=p
  const l=33,r=w-8,X=i=>l+(r-l)*i/last,vh=(b-19)/2
  const ticks=w<430?[-150,-100,-50,0]:[-175,-150,-125,-100,-75,-50,-25,0,25,50]
  for(const [m,s] of ['H1','L1'].entries()){
   const a=2+m*vh,z=a+vh-3,Y=y=>(a+z)/2-y*(z-a)/14
   c.fillStyle='#081827';c.fillRect(l,a,r-l,z-a)
   for(const ms of ticks){
    const x=X((ms-gtime(0))/dt)
    if(x<l+1||x>r-6)continue
    line(x,a,x,z,'#20364a')
    if(m)text(ms,x,b-8,'center')
   }
   text('6',l-6,Y(6));text('−6',l-6,Y(-6))
   c.fillStyle=tag(s);c.textAlign='right';c.fillText(s,l-6,Y(0))
   line(l,Y(0),r,Y(0),'#334b5f')
   c.save();c.beginPath();c.rect(l,a,r-l,z-a);c.clip()
   function path(n,reverse=false){
    for(let i=0;i<=last;i++){const k=reverse?last-i:i;c.lineTo(X(k),Y(trace[m][k][n]))}
   }
   if(level){c.beginPath();path(3);path(4,true);c.closePath();c.fillStyle='#cb8df84a';c.fill()}
   for(const [n,ink,lw] of [[0,'#bcd0e2aa',1],[1,'#e0b0ff',1.9],[2,'#72eac2',1.5]]){
    c.beginPath();path(n);c.strokeStyle=ink;c.lineWidth=lw;c.stroke()
   }
   line(X(peak),a,X(peak),z,'#ffc47c',[3,3]);line(X(j),a,X(j),z,'#f3fbff')
   c.restore()
  }
 }
 // Separate clocks: the six real finite-radius traces are at one extraction T.
 // The near-zone chart has its own coordinate epoch; the two are not simultaneous.
 let span,seekSpan
 function propagation(a,nr){
  const {w,b,c,line,text}=canvas('mshells'),l=33,r=w-8
  const start=clamp(a.du-80,-600,-46)
  const end=Math.min(start+164,(last-peak)*dt/nr.massMs)
  span=[start,end]
  const X=u=>l+(u-start)*(r-l)/(end-start)
  const dh=(b-18)/6
  c.fillStyle='#081827';c.fillRect(l,0,r-l,b-18)
  for(let tick=Math.ceil(start/40)*40;tick<=end;tick+=40){
   const x=X(tick)
   line(x,0,x,b-18,'#243b50')
   if(x<r-6)text(tick,x,b-7,'center')
  }
  for(const [k,s] of W.shells.entries()){
   const y=(5.5-k)*dh
   text(s.r,l-6,y)
   line(l,y,r,y,'#172d42')
   c.beginPath()
   for(let i=0;i<=360;i++){
    const u=start+(end-start)*i/360,x=(u-W.u0)/W.du
    c.lineTo(X(u),y-cubic(s.re,x)*dh*.49/W.maxAbs)
   }
   c.strokeStyle='#83d9ed';c.lineWidth=1.1;c.stroke()
   if(s.peak>=start&&s.peak<=end){
    c.beginPath();c.arc(X(s.peak),y,2.3,0,Math.PI*2);c.fillStyle='#ffbf70';c.fill()
   }
   const p=a.ex.rings[k],amp=Math.hypot(p.re,p.im)/W.maxAbs
   c.fillStyle='#ffbe70';c.fillRect(l-3,y-amp*dh*.45,2,amp*dh*.9)
  }
  line(X(a.du),0,X(a.du),b-18,'#ffffff')
 }
 function render(){
  M??=gwOrbit22()
  if(!D){
   D=gwProjection23();W=gwPropagation23()
   H=decodeHorizons23(gwHorizons23());V=decodeVolume24(gwVolume24())
   bank.set(id,{D,W,H,V})
   fields=fields25($('mcanvas'))
   scene=createNR23($('mcanvas'),H,fields)
  }
  const {P,ref,site,t,level}=state,nr=D.rows[ref],m=P.refs[ref]
  if(loaded!==ref){
   if(loaded===-1)frame=toframe(t[state.i]-m.det[site].delay)
   loaded=ref
  }
  for(const opt of $('nrfield').options)if(zMode25(opt.value))opt.disabled=id!=='0305'
  if(id!=='0305'&&zMode25(mode()))$('nrfield').value='ricci'
  const a=evaluate(frame),k=mode(),f=k==='enn'?'enn':'ricci',common=!!a.ah.C
  const gap=!a.ah.A&&!a.ah.B&&!common,far=k==='wave'||k==='radiation'
  const slice=Number($('mslice').value)/100
  const z=zMode25(k),zt=z?zOrigin25(D)+a.du:null
  const extra={id,ref,frame,mode:k,V,W,zt,du:a.du,slice,playing,limits:[a.ex.rings[0].R,a.ex.rings.at(-1).R]}
  const asyncFrame=playing&&(z||['volume','radiation','rays'].includes(k))
  // During playback commit all clocks and readouts together with the image.
  if(asyncFrame)extra.commit=()=>{if(playing&&frame===extra.frame)present()}
  scene.draw(a.code,a.ah,k,a.ex,W.maxAbs,extra)
  if(!asyncFrame)present()
  function present(){
  state.setI(nearest(a[site].ms))
  write('mname',z?'GWLab · Z4c / '+name26():D.sxs+' / Lev'+D.lev)
  $('zcontrols').hidden=!z
  $('study').hidden=id!=='0305'
  if(id==='0305')study({du:a.du,zt:zOrigin25(D)+a.du,unit:nr.massMs/dt,peak,last,origin:clock25.peaks['5']-(D.peakPsiU-D.peakU)})
  if(z){
   const [lo,hi]=window25()
   const inside=frame>=lo&&frame<=hi
   Object.assign($('zindex'),{min:lo,max:hi,value:clamp(frame,lo,hi)})
   $('zindex').setAttribute('aria-valuetext',inside?zt.toFixed(3)+' M':'网格外')
   $('zindex').disabled=!inside
   write('ztime',inside?'T / M  '+zt.toFixed(3):'超出时段')
   $('zlegend').dataset.scale=k
   $('zdetail').hidden=k==='mots'
   const h=surface26(zt)
   const origin=key26()==='target'?'目标质量比与自旋 · 3.5 M 起始内落':'三档同初值 · 共用中档峰时'
   const drift=(key26()==='target'&&zt>=27.764&&zt<=zEnd25())||(h&&Math.sqrt(h.area/(16*Math.PI))>clock26().adm)
   $('zsource').style.color=drift?'#ffad87':''
   write('zsource',drift?'不可约质量高于初始外场估计 · 仅作数值漂移演示':origin+' · SXS 对时')
   write('zlegend',k==='mots'?(h?'切片 '+h.t.toFixed(3)+' M　Θ₊ RMS '+h.rms.toExponential(2)+' / M':'缺少共同面'):k==='curved'?'log₁₀ 𝒦　−3.5 至 +0.65':'黑 · 低 lapse　紫灰 · 回溯到起点')
  }
  write('mrun',({'0305':z?'SXS 波形参照':'参考模拟','0180':'等质量 · 无自旋对照','0306':'高自旋对照'})[id])
  write('mq',mag(D.q,3))
  write('mspins','('+D.spins.map(x=>Math.abs(x)<.0005?'0':fmt(x,3)).join(', ')+')')
  write('magreement',mag(nr.agreement,3))
  write('mcode','当前模拟 M / M₀ = '+mag(D.codeMass,7)+'，共同表观视界首见于 t / M₀ = '+mag(D.common,3)+'。')
  $('mslicewrap').hidden=!['volume','radiation','curved'].includes(k)
  write('msliced',fmt(slice*(k==='volume'?8:k==='curved'?5.6:196),1)+(k==='volume'?' M₀':' M'))
  $('mindex').value=frame;$('mindex').setAttribute('aria-valuetext',fmt(a.g,3)+' ms')
  $('mback').disabled=frame===0;$('mnext').disabled=frame===last
  write('mstage',z?(k==='mots'?'共同面候选':k==='dynamic'?'时变光线':'数值曲率体'):k==='wave'?'辐射曲率':k==='radiation'?'四极辐射 · NR':gap?'视界记录缺失':k==='volume'?'曲率强度 · 近似':k==='rays'?'零测地线 · 近似':common?(a.ah.A?'三视界共存':'共同视界 C'):'双视界 A · B')
  write('mclock','距辐射峰 '+fmt(a.g-gtime(peak),3)+' ms')
  write('mgeo','地心 '+fmt(a.g,3)+' ms')
  write('mrow','#'+m.index)
  write('mmass',mag(m.mass_1)+' + '+mag(m.mass_2)+' M☉')
  write('mdistance',mag(m.luminosity_distance,1)+' Mpc')
  write('mfreq',a.freq==null?'—':mag(a.freq,1)+' Hz')
  write('moffset',fmt(m.det.L1.delay-m.det.H1.delay,3)+' ms')
  write('mband',level?level+'% 可信带':'')
  write('mtime','t / M₀  '+mag(a.code,3))
  write('mrange',f==='enn'?'法向潮汐范围':'内禀曲率范围')
  write('mfront',far?'返回视界':'查看波前')
  for(const name of ['A','B','C']){
   const o=a.ah[name]
   $('mbody'+name).hidden=!o
   if(!o)continue
   write('marea'+name,mag(o.area,3))
   write('mfield'+name,mag(o[f+'Min'],3)+' … '+mag(o[f+'Max'],3))
  }
  const remarks={
   mots:'最近已求解切片 · 以曲面中心为原点。颜色反映坐标半径，网格为角向采样。外向膨胀接近零，尚未证明为最外层。右表为独立的 SXS 参考值。',
   dynamic:'观察者半径 5 M。每步更新度规，星图放在 5.1 M 球面。紫灰区光线缺少更早数据，黑区为数值截断。角度只影响成像。双站与视界仍按 SXS 0305 对照。',
   curved:'从独立 Z4c 网格的空间度规与外曲率重建真空 Weyl 不变量。拖动剖切，悬停读取数值。显示采样间距 '+(key26()==='fine'?'0.25':'0.30')+' M，暗区含掩膜。右表为 SXS 参考值。',
   volume:common?'以 C 的质量与自旋计算单体 Kerr 曲率强度。颜色为对数刻度，明暗随累积深度变化。':'用 A、B 各自的 Kerr 曲率模长之和近似强场分布。未计入相互作用项。暗区为截断内部。',
   rays:(common?'以 C 的质量与自旋近似静止 Kerr 遗迹。':'固定 A、B 当前的位置、质量和自旋，用近似双体度规追迹。')+'黑色为到达截断面，深灰为步数用尽。星空为网格测试图。',
   radiation:'14 个 SXS 提取球 · 五个四极模。蓝负橙正，剖切观察传播中的曲率波。内球无数据，沿视线可见后方壳层。'
  }
  write('mnote',z?remarks[k]:gap?'本帧缺少视界记录。保留远区提取数据和双站波形，不补绘近区。':remarks[k]||(k==='wave'?'环的颜色表示曲率波实部，蓝负橙正。各个半径共用色标，表格仍显示近区视界。':common?(a.ah.A?'半透明的 C 包围 A 与 B。三个表观视界在这次切片中共存。':'仅显示外层共同视界。个体视界轨迹已停止记录。'):'视界来自数值网格，色标为表面曲率。轨迹与标尺使用模拟坐标。'))
  write('mshelltime','T / M  '+mag(a.ex.T,2))
  write('mshellnote','横轴为距辐射峰的 Δu / M。橙点标出包络峰，从 100 到 '+W.shells.at(-1).r+' 号球相隔 '+mag(nr.massMs*W.shells.at(-1).dT,2)+' ms。提取区与近区分开对时。')
  for(const s of ['H1','L1']){
   const id='m'+s[0],v=a[s]
   write(id,fmt(v.ms,3));write(id+'d',fmt(v.data));write(id+'p',fmt(v.pred));write(id+'n',fmt(v.nr))
  }
  waves(frame);propagation(a,nr)
  }
 }
 function stop(){
  const resume=playing
  playing=false;cancelAnimationFrame(raf);write('mplay','播放')
  if(resume&&fields&&$('event').open&&!$('merger22').hidden){
   frame=Number($('mindex').value)
   render()
  }
 }
 function seek(j){stop();frame=clamp(j,0,last);render()}
 function leave(){
  fetching?.abort();fetching=null
  $('nrcase').value=id;write('mload','')
  stop();fields?.hide(true);loaded=-1
 }
 $('nrcase').onchange=async e=>{
  stop()
  const next=e.target.value
  fetching?.abort()
  const controller=fetching=new AbortController()
  write('mload',bank.has(next)?'':'正在校验 '+next+'，当前仍显示 '+id)
  try{
   const pack=bank.get(next)||await loadCase24(next,controller.signal)
   if(controller.signal.aborted)return
   if(pack.D.rows.some((r,i)=>r.index!==state.P.refs[i].index))throw Error('后验行不匹配')
   bank.set(next,pack)
   stop();id=next;({D,W,H,V}=pack);scene.setCase(H)
   write('mload','');render()
  }catch(err){
   if(controller.signal.aborted)return
   $('nrcase').value=id;write('mload',next+' 载入失败，保留 '+id+' · '+err.message)
  }finally{if(fetching===controller)fetching=null}
 }
 $('mslice').oninput=()=>{stop();render()}
 $('msliceall').onclick=()=>{$('mslice').value=100;stop();render()}
 $('mplay').onclick=()=>{
  if(playing)return stop()
  const [lo,hi]=zMode25(mode())?window25():[0,last]
  if(frame>=hi||frame<lo){frame=lo;render()}
  playing=true;write('mplay','暂停')
  let prev=performance.now(),pos=frame
  function tick(now){
   if(!playing||$('merger22').hidden||!$('event').open||document.hidden)return stop()
   if(fields.busy()){prev=now;raf=requestAnimationFrame(tick);return}
   pos+=Math.max(0,now-prev)*.001*Number($('mspeed').value)/dt;prev=now
   const next=Math.min(hi,Math.floor(pos),zMode25(mode())?frame+1:last)
   if(next!==frame){frame=next;render()}
   if(frame>=hi&&!fields.busy())return stop()
   raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
 }
 $('mback').onclick=()=>seek(frame-1);$('mnext').onclick=()=>seek(frame+1)
 $('mpeak').onclick=()=>seek(peak)
 $('mcommon').onclick=()=>{
  if(zMode25(mode())||['wave','radiation'].includes(mode()))$('nrfield').value='ricci'
  seek(Math.ceil(D.rows[state.ref].ahFrame))
 }
 $('nrfield').onchange=()=>{
  stop()
  if(zMode25(mode())&&id==='0305'){
   const [lo,hi,zero]=window25()
   if(frame<lo||frame>hi)frame=mode()==='curved'?lo+6:zero
   $('mspeed').value='1'
   if(mode()==='curved')$('mslice').value=100
  }
  render()
 }
 $('mfront').onclick=()=>{
  if(['wave','radiation'].includes(mode())){$('nrfield').value='ricci';seek(frame)}
  else{
   $('nrfield').value='wave'
   seek(Math.round(peak+D.rows[state.ref].massMs*W.shells[2].peak/dt))
  }
 }
 $('mindex').oninput=e=>seek(Number(e.target.value))
 bind('mwave',x=>seek(Math.round(x*last)))
 $('mshells').addEventListener('pointerdown',()=>{seekSpan=span},true)
 bind('mshells',x=>seek(peak+Math.round((seekSpan[0]+x*(seekSpan[1]-seekSpan[0]))*D.rows[state.ref].massMs/dt)))
 $('mcanvas').addEventListener('pointerdown',stop)
 $('event').addEventListener('close',leave)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 function csv(){
  stop()
  const {P,ps,ref}=state,nr=D.rows[ref],a=P.refs[ref],r=M.rows[ref]
  const cols=['posterior_row','gps_reference','geo_ms','H1_ms','L1_ms','H1_projected','L1_projected','phase_proxy_rad','GW_Hz','separation_proxy_km','h22_normalized','stage',
   'NR','PSD','M_ms','delta_u_over_M','horizon_t_code','extraction_T_over_M','NR_h22_re','NR_h22_im','NR_Psi422_re','NR_Psi422_im','NR_phi_rad']
  for(const s of ['H1','L1'])cols.push(...['white_data','white_posterior','white_nr','nr_strain'].map(x=>s+'_'+x))
  for(const k of ['A','B','C'])cols.push(...['x','y','z','area','mass','ricciMin','ricciMax','ennMin','ennMax'].map(x=>k+'_'+x))
  for(const shell of W.shells)cols.push(...['areal_over_M','RMPsi4_re','RMPsi4_im'].map(x=>'R'+shell.r+'_'+x))
  const label=key26()==='base'?'BY25':'Z4c_'+key26()
  cols.push(label+'_T_over_M_at_observer',label+'_window')
  const rows=[cols.join(',')]
  for(let j=0;j<=last;j++){
   const v=evaluate(j),g=v.g,f=v.freq
   const stage=g<r.stopMs?'旋近':g<r.peakMs?'并合':g<=r.endMs?'振铃':'遗迹'
   const sep=g<r.stopMs?M.cKm*Math.cbrt((r.m1+r.m2)*M.solarTime/(Math.PI*f)**2):null
   const line=[a.index,P.meta.gps,g,v.H1.ms,v.L1.ms,v.H1.fit,v.L1.fit,g<r.peakMs?r.phase[v.k]:null,f,sep,f==null?0:r.amp[v.k],stage,
    D.sxs,ps,nr.massMs,v.du,v.code,v.ex.T,nr.h22r[j],nr.h22i[j],nr.p22r[j],nr.p22i[j],nr.phi]
   for(const s of ['H1','L1'])line.push(v[s].data,v[s].pred,v[s].nr,v[s].nrStrain)
   for(const o of [v.ah.A,v.ah.B,v.ah.C])line.push(...(o?[o.x,o.y,o.z,o.area,o.mass,o.ricciMin,o.ricciMax,o.ennMin,o.ennMax]:Array(9).fill(null)))
   for(const shell of v.ex.rings)line.push(shell.R,shell.re,shell.im)
   const t=zOrigin25(D)+v.du,ok=id==='0305'&&t>=0&&t<=zEnd25()
   line.push(ok?t:null,ok?'independent-Psi422-peak':'')
   rows.push(line.join(','))
  }
  download(rows,'SXS'+id+'-'+ps+'-'+a.index)
 }
 return {stop,leave,csv,render}
}
