function sceneFor(key){
 if(registry[key])return registry[key]
 const scene=newScene()
 let update
 if(key==='earth'){
   const globe=gwEarth3d(scene)
   return registry[key]={scene,globe,update:(h,w,m,g,sky)=>globe.update(sky)}
 }
 if(key==='groundInside'||key==='spaceInside')update=gwInside4(scene,key==='spaceInside')
 else if(key==='space')update=spaceStage(scene)
 else if(key==='ground'){
    const place=gwSite3d(scene),layer=makeField(scene,false)
    update=(h,w,m)=>{
      const k=.136*s.gain/m.peak
      const dx=w.proj(w.x,h)*k,dy=w.proj(w.y,h)*k
      const tensor=groundDeformation11.tensor(h,w.p.toArray(),w.q.toArray())
      place({dx,dy,tensor,display:k,phase:h.phase,field:s.field,physicalPlus:h.plus,physicalCross:h.cross});layer(h,w,m)
      if(globalThis.groundInteraction12)groundInteraction12.update({h,tensor,display:k,dx,dy})
      mark('x','X 臂 · 4 km',V(4+8*dx,1.3,4),'#8aeeff')
      mark('y','Y 臂 · 4 km',V(-4,1.3,-4-8*dy),'#ffca83')
      mark('bs','分束器',V(-4,1.25,4))
    }
 }else if(key==='field')update=makeField(scene,true)
 else{
   const star=key==='cw'?gwCW3d(scene):gwBinary3d(scene)
   update=(h,w,m)=>star({...h,kind:s.kind,q:m.q,field:s.field})
 }
 return registry[key]={scene,update}
}

;
// An explicit allowlist prevents scene files from altering DOM or model code.
const sceneEnums={pole:['coupled','arm'],mode:['solar','earth','ground','space','field','source'],kind:Object.keys(sources),frame:['sky','local'],site:['H1','L1'],channel:['x','y','strain','orbit'],rate:[.25,1,3,8],pair:[0,1,2]}
const sceneBools=['inside','focused','inject','useBg','field','aligned','zoom','rev']
const sceneLimits={noise:[0,8],seed:[0,999999],day:[0,364],sec:[0,3e4],gain:[0,1.5],distFactor:[.1,10],ra:[0,360],dec:[-90,90],inc:[0,180],theta:[0,180],phi:[0,360],psi:[0,180]}
const sceneKeys=[...Object.keys(sceneEnums),...sceneBools,...Object.keys(sceneLimits)]
function tourSelection(raw){
 const {route,p,yaw,pitch,zoom,speed}=raw
 if(!['ground','space'].includes(route)||![p,yaw,pitch,zoom].every(Number.isFinite)
    ||p<0||p>4||Math.abs(yaw)>1e6||Math.abs(pitch)>.76||zoom<.79||zoom>1.36
    ||![.5,1,2,4].includes(speed))throw Error('漫游镜头参数无效。')
 return {route,p,yaw,pitch,zoom,speed}
}
function serializeScene(){
 const old=roam5?.active?roam5.old:null,selection=Object.fromEntries(sceneKeys.map(k=>[k,s[k]]))
 const tour=old?tourSelection(roam5.state()):null
 if(tour&&selection.focused&&(s.sec<viewWindow()[0]||s.sec>viewWindow()[1]))selection.focused=false
 return {version:'gwlab-1.0',teaching:roam5.teach.state(),inference:roam5.infer.state(),discovery:roam5.lab.state(),measurement:check7(roam5.chain.state()),propagation:syncSelection6(sync6),utcAnchor:earth3data.utc,orbitRevision:'e6c7d0d',selection,tour,
    view:{eye:(old?.eye??camera.position).toArray(),target:(old?.target??controls.target).toArray()},previous:lastView,previousInside:lastInside}
}
async function loadScene(raw){
 const out={},a=raw?.version==="gwlab-0.3"?{...raw.selection,inside:false,focused:false,inject:true,useBg:false,pole:"coupled",noise:1,seed:17}:raw?.selection,v=raw?.view
 if(!['gwlab-0.3','gwlab-0.4','gwlab-0.5','gwlab-0.6','gwlab-0.7','gwlab-0.8','gwlab-0.9','gwlab-1.0'].includes(raw?.version)||raw?.utcAnchor!==earth3data.utc||raw.orbitRevision!=='e6c7d0d'||!a||!v)throw Error('需要 v0.3 至 v1.0 场景与对应历元。')
 const tour=['gwlab-0.5','gwlab-0.6','gwlab-0.7','gwlab-0.8','gwlab-0.9','gwlab-1.0'].includes(raw.version)&&raw.tour!=null?tourSelection(raw.tour):null
 const teaching=raw.version==='gwlab-1.0'?check10(raw.teaching):null
 const infer=['gwlab-0.9','gwlab-1.0'].includes(raw.version)?check9(raw.inference):null
 const lab=['gwlab-0.8','gwlab-0.9','gwlab-1.0'].includes(raw.version)?check8(raw.discovery):null
 const measure=['gwlab-0.7','gwlab-0.8','gwlab-0.9','gwlab-1.0'].includes(raw.version)?check7(raw.measurement):null
 const joint=['gwlab-0.6','gwlab-0.7','gwlab-0.8','gwlab-0.9','gwlab-1.0'].includes(raw.version)?syncSelection6(raw.propagation??{}):{joint:false,advanced:!tour,aligned:false,fraction:0,channel:'y',speed:1}
 if(teaching?.active&&(!tour||infer?.active||lab?.active||measure?.active||joint.joint))throw Error('三维课堂场景不兼容。')
 if(infer?.active&&(!tour||lab?.active||measure?.active||joint.joint))throw Error('科学推断与其他工作台不能同时打开。')
 if(lab?.active&&(!tour||a.frame!=='sky'||measure?.active||joint.joint||!joint.advanced||(lab.mode==='tdi'?!['mbhb','dwd'].includes(a.kind):lab.mode==='sim'&&a.kind!=='imr')))throw Error('发现实验场景不兼容。')
 if(measure?.active&&(!tour||a.frame!=='sky'||joint.joint||!joint.advanced||!joint.aligned))throw Error('测量链需要同一波面和天球坐标。')
 if(joint.joint&&(!tour||a.frame!=='sky'))throw Error('联测需要天球坐标与漫游场景。')
 for(const k of sceneKeys){
  const u=a[k],r=sceneLimits[k]
  if(sceneEnums[k]?!sceneEnums[k].includes(u):r?(!Number.isFinite(u)||u<r[0]||u>r[1]):typeof u!=='boolean')throw Error('参数无效 '+k)
  out[k]=u
 }
 if((out.mode==='solar'&&!tour)||!Number.isInteger(out.seed)||out.inside&&!['ground','space'].includes(out.mode)||out.focused&&out.kind!=='imr')throw Error('场景选项不兼容。')
 for(const q of [v.eye,v.target]){
  if(!Array.isArray(q)||q.length!==3||!q.every(x=>Number.isFinite(x)&&Math.abs(x)<10000))throw Error('不支持的镜头位置。')
 }
 if(V(...v.eye).distanceTo(V(...v.target))<.01)throw Error('镜头距离无效。')
 if(out.useBg)await GW29.get('gw150914-raw')
 if(roam5?.active)roam5.exit()
 Object.assign(sync6,joint,{joint:false})
 Object.assign(s,out,{playing:false,zoom:false,sweep:false})
 setDay(s.day)
 m=sourceModel();s.sec=clamp(s.sec,...viewWindow())
 root.classList.remove('clean')
 if(['earth','ground','space'].includes(raw.previous)){lastView=raw.previous;lastInside=raw.previousInside===true}
 go(out.mode,out.inside)
 s.zoom=out.zoom&&(s.mode==='ground'||s.mode==='space');s.field=out.field
 controls.enableDamping=false;controls.update();camera.position.fromArray(v.eye);controls.target.fromArray(v.target)
 controls.update();controls.enableDamping=true;camera.updateMatrixWorld(true);refresh()
 if(tour)roam5.restore(tour)
 roam5.chain.restore(measure)
 roam5.lab.restore(lab)
 roam5.infer.restore(infer)
 roam5.teach.restore(teaching)
 if(teaching?.active)roam5.teach.show(true,true)
 else if(infer?.active)roam5.infer.show(true,true)
 else if(lab?.active)roam5.lab.show(true,true)
 else if(measure?.active)roam5.chain.show(true)
 else if(joint.joint)roam5.joint(true)
}
function saveContent(str,suffix,type,name){
 const u=URL.createObjectURL(new Blob([str],{type})),a=document.createElement('a')
 a.href=u;a.download=(name||'GWLab-'+(roam5?.active?roam5.teach.active?'teach-'+roam5.teach.state().id:roam5.infer.active?'inference-'+roam5.infer.state().page:roam5.lab.active?'discovery-'+roam5.lab.state().mode:roam5.chain.active?'chain':sync6.joint?'linked':'roam-'+roam5.state().route:s.mode)+'-'+s.kind+'-v10')+'.'+suffix;document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(u),30000)
}
function exportCSV(){
 if(roam5?.active)return roam5.csv()
 const asOrbit=orbiting(),network=s.mode==='earth',sp=s.mode==='space',gr=s.mode==='ground'
 const keys=['snapshot_utc','relative_tcb_day','direction_frame','a_deg','b_deg','psi_deg','inc_deg','source','distance_mpc']
 const fixed=[iso(),g.day,s.frame==='sky'?'RA_DEC':'theta_phi',s.frame==='sky'?s.ra:s.theta,s.frame==='sky'?s.dec:s.phi,s.psi,s.inc,s.kind,m.D]
 const body=[]
 if(asOrbit){
    body.push(['tcb_day','L12_m','L23_m','L31_m'])
    for(let i=0;i<=1456;i++)body.push([i/4,...[0,1,2].map(j=>V(...orbit3.pos(i/4,j)).distanceTo(V(...orbit3.pos(i/4,(j+1)%3))))])
 }else{
  const header=[...keys,'wave_time_s','gw_Hz','h_plus','h_cross']
  if(network)header.push('H1_lag_s','L1_lag_s','L1_minus_H1_s','H1_Fp','H1_Fx','L1_Fp','L1_Fx','H1_arrival','L1_arrival','H1_aligned','L1_aligned')
  if(gr)header.push(s.frame==='local'?'ideal_strain':s.site+'_strain','site_lag_s','geocentric_time_s')
  if(sp){
    header.push('TX','RX','L_m','frozen_s','moving_s','triangle_PN2_s')
    if(low())header.push('dL_over_L_lw','y12','y21','y23','y32','y31','y13','X_first_generation')
  }
  if(sensing)header.push('pole_Hz','sigma','seed','injected','processed_signal','noise','readout','background_gps_start','processing')
  if(imr())header.push('seconds_from_envelope_peak','illustrative_stage','mode')
  body.push(header)
  const last=sensing?Math.floor(m.duration*4096):imr()?Math.round(m.duration*m.fs):2048
  for(let j=0;j<=last;j++){
   const t=sensing?j/4096:m.duration*j/last,h=m.at(t),row=[...fixed,t,h.frequencyValid===false?'':h.f,h.plus,h.cross]
   if(network){
      const a=sky.sites.H1,b=sky.sites.L1
      row.push(a.lag,b.lag,sky.diff,a.plus,a.cross,b.plus,b.cross,detectorSample(m,a,t),detectorSample(m,b,t),detectorSample(m,a,t,true),detectorSample(m,b,t,true))
   }
   if(gr)row.push(w.response(h),s.frame==='sky'?sky.sites[s.site].lag:'',s.frame==='sky'?t+sky.sites[s.site].lag:'')
   if(sp){
     row.push(g.tx+1,g.rx+1,g.len,g.len/C,g.canSolve?g.delay:'',g.refDelay)
     if(low())row.push(w.response(h),...links.all(t),links.x(t))
   }
   if(sensing){
     const r=sensing.at(t)
     row.push(sensing.fp??'',sensing.std??'',sensing.background?'':s.seed,Number(s.inject),r.optical,r.noise,r.readout,sensing.bgStart??'',sensing.background?'GWOSC_LOSC_V2_bandpass_notches':'DC_normalized_single_pole')
   }
   if(imr())row.push(h.dtPeak,h.stage,m.model)
   body.push(row)
  }
 }
 return body.map(a=>a.map(v=>typeof v==='number'&&!Number.isFinite(v)?'':v).join(',')).join('\r\n')+'\r\n'
}
function setupFiles(){
 $('scene').onclick=()=>{$('save').disabled=$('csv').disabled=false;cancelShot();stopSweep();s.playing=false;dirty=true;write('files-msg',(s.mode==='ground'&&s.frame==='sky'?'wave_time_s 为台站波形自变量，geocentric_time_s 对应地心游标。':'')+(sensing?'CSV 按 4,096 Hz 导出几何、处理后的信号、背景和读出。'+(sensing.background?'背景为事件前实测数据。':'噪声由场景种子生成。'):'CSV 导出当前快照下的模拟曲线，年度臂长图导出轨道曲线。'));$('files').showModal()}
 $('closefiles').onclick=()=>$('files').close()
 $('save').onclick=()=>saveContent(JSON.stringify(serializeScene(),null,2),'json','application/json;charset=utf-8')
 $('csv').onclick=()=>{const data=exportCSV();if(data)saveContent(data,'csv','text/csv;charset=utf-8');else write('files-msg','暂无可导出结果。请等计算完成或调整门限。')}
 $('import').onclick=()=>$('input').click()
 $('input').onchange=async e=>{
   const file=e.target.files?.[0];e.target.value=''
   if(!file)return
   try{
     if(file.size>65536)throw Error('文件大于 64 KB。')
     await loadScene(JSON.parse(await file.text()));$('files').close()
   }catch(err){write('files-msg','导入失败。'+String(err.message).slice(0,120))}
 }
}

;