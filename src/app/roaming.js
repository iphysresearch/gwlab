function setupRoaming5(){
 const panel=$('r'),ui=id=>$('r-'+id),set=(id,t)=>write('r-'+id,t)
 const R={route:'ground',p:0,yaw:0,pitch:0,zoom:1,speed:1},hit=ui('hit')
 let active=false,engine=null,E=null,needs=true,paused=null,destination=null,nextRoute=null,wave=false,restore=null,layers=[],graph=null,response=null,loadFrames=0
 window.addEventListener('gw29texture',()=>{needs=true})
 const names=()=>R.route==='ground'?['太阳系','地球台网',s.site+' 台站','X 臂光腔','悬挂端镜']:['太阳系','太极编队','单星近景','MOSA','检验质量']
 const labels=()=>R.route==='ground'?['太阳系','地球台网',s.site+' · '+stationText[s.site],'干涉仪臂腔','悬挂端镜']:['太阳系','太极三星编队','单星近景','可移动光学组件','自由检验质量']
 const focus=()=>Math.round(R.p),v5=v=>Number.isFinite(v)?sci(v):'窗口外'
 const markButtons=[],stops=[],moving=()=>destination!==null
 const halt=()=>{paused=null;destination=null;nextRoute=null;needs=true}
 const zero=()=>{R.yaw=R.pitch=0;R.zoom=1;needs=true}
 function travel(to){
   halt();to=clamp(to,0,4)
   if(Math.abs(to-R.p)<1e-6)return
   destination=to
 }
 function play(){
   if(moving()){
     paused={destination,nextRoute};destination=nextRoute=null;needs=true;return
   }
   if(paused){({destination,nextRoute}=paused);paused=null;needs=true;return}
   destination=R.p>=3.99999?0:4
   needs=true
 }
 function routeTo(route){
   if(route===R.route){if(nextRoute||paused?.nextRoute)halt();return}
   halt()
   if(R.p<.00001){R.route=route;needs=true}
   else{nextRoute={route,to:R.p};destination=0}
 }
 function seek(t){halt();R.p=clamp(t,0,4);needs=true}
 function select(route,where){
   if(!['ground','space'].includes(route)||!Number.isFinite(where))throw Error('无效的路线或位置')
   if(!active)open()
   R.route=route;seek(where)
 }
 function resetCache(){E=sync6.advanced&&s.frame==='sky'?createWave6():createWave5();response=graph=null;needs=true}
 function open(fromStart=false){
   if(active)return
   restore={mode:s.mode,inside:s.inside,zoom:s.zoom,eye:camera.position.clone(),target:controls.target.clone(),clean:root.classList.contains('clean')}
   stopSweep();cancelShot()
   s.playing=false;wave=false;halt();zero()
   R.route=s.mode==='space'?'space':s.mode==='ground'||s.mode==='earth'?'ground':low()?'space':'ground'
   R.p=fromStart?0:s.mode==='earth'?1:s.mode==='ground'||s.mode==='space'?(s.inside?s.zoom?4:3:s.mode==='ground'||s.zoom?2:1):0
   window.__gwLocal=true;solar.controls.enabled=false;controls.enabled=false
   root.classList.add('roaming');root.classList.remove('clean','phoneopen')
   document.body.classList.add('gw-local');panel.hidden=false;panel.classList.remove('scopeOpen')
   active=true;resetCache()
   if(!engine)engine=renderTour5()
   engine.resize();loadFrames=2
   if(restore.mode==='solar')taiji.stopFollow()
 }
 function exit(inspect=false){
   if(!active)return
   const old=restore,n=focus(),sp=R.route==='space'
   teach.show(false);infer.show(false);lab.show(false);chain.show(false);joint.show(false);active=false;halt();wave=false;s.playing=false
   if(s.sec<viewWindow()[0]||s.sec>viewWindow()[1])s.focused=false
   root.classList.remove('roaming');panel.hidden=true
   camera.near=.015;camera.far=600
   renderer.setRenderTarget(null);renderer.setViewport(0,0,innerWidth,innerHeight)
   if(inspect){
     const dest=n===0?'solar':sp?'space':n===1&&E.geo?'earth':'ground'
     if(dest==='space'&&s.channel==='orbit')s.channel='y'
     go(dest,n>=3)
     if(n===4||(n===2&&sp)){s.zoom=true;resetEye();arrange()}
   }else{
     if(old.clean)root.classList.add('clean')
     go(old.mode,old.inside)
     if(old.mode!=='solar'){
       s.zoom=old.zoom;controls.enableDamping=false;controls.update()
       camera.position.copy(old.eye);controls.target.copy(old.target);controls.update()
       controls.enableDamping=true;camera.updateMatrixWorld(true);arrange();sizes()
     }
   }
   dirty=true;cameraMoved=true;hideLabel()
 }
 function changeSource(kind){
   if(s.kind===kind)return
   wave=false;s.kind=kind;s.useBg=false;s.distFactor=1;s.focused=false
   if(low()&&R.route==="space"&&s.frame==="sky")sync6.aligned=true
   m=sourceModel();s.sec=imr()?m.tPeak-.048:m.duration*.185
   resetCache()
 }
 function changeDetector(){
   sky=skySnapshot();g=geometry(sky);resetCache()
 }
 for(let i=0;i<5;i++){
   const a=document.createElement('button'),b=document.createElement('button')
   a.innerHTML='<i></i><span></span>';a.dataset.stop=i;b.dataset.land=i;b.style.left=25*i+'%'
   ui('stops').appendChild(a);ui('marks').appendChild(b);stops.push(a);markButtons.push(b)
   a.onclick=b.onclick=()=>travel(i)
 }
 function leaveJoint(route,z){
   joint.show(false);halt();R.route=route;R.p=z;zero();response=graph=null;loadFrames=6
 }
 const joint=jointPanel6(()=>E,()=>{
   m=sourceModel();changeDetector()
 },leaveJoint,()=>{halt();wave=false})
 const chain=chainPanel7(()=>E,changeDetector,()=>ui('joint').click(),(route,p)=>{chain.show(false);leaveJoint(route,p)},()=>{halt();wave=false;joint.halt();joint.show(false)})
 const lab=lab8(()=>E,changeDetector,()=>{halt();wave=false;chain.show(false);joint.halt();joint.show(false)})
 const infer=infer9(lab,()=>{halt();wave=false;lab.show(false);chain.show(false);joint.halt();joint.show(false)})
 const teach=teaching10(infer,lab,()=>{halt();wave=false;infer.show(false);lab.show(false);chain.show(false);joint.halt();joint.show(false)})
 ui('teach').onclick=()=>{if(!teach.active)teach.show(true)}
 ui('infer').onclick=()=>{teach.show(false);if(!infer.active)infer.show(true)}
 ui('lab').onclick=()=>{teach.show(false);infer.show(false);if(!lab.active)lab.show(true)}
 ui('chain').onclick=()=>{teach.show(false);infer.show(false);lab.show(false);if(!chain.active)chain.show(true)}
 ui('joint').onclick=()=>{teach.show(false);infer.show(false);lab.show(false);chain.show(false);joint.show(true)}
 for(const b of all('button[data-tour]'))b.onclick=()=>{
   if(teach.active||infer.active||chain.active||lab.active){teach.show(false);infer.show(false);lab.show(false);chain.show(false);leaveJoint(b.dataset.tour,0)}
   else if(sync6.joint)leaveJoint(b.dataset.tour,0)
   else routeTo(b.dataset.tour)
 }
 ui('source').innerHTML=$('kind').innerHTML
 ui('receiver').innerHTML=links.directions.map(([a,b],i)=>'<option value="'+i+'">'+(a+1)+' → '+(b+1)+'</option>').join('')
 ui('site').onchange=e=>{s.site=e.target.value;changeDetector()}
 ui('receiver').onchange=e=>{const k=Number(e.target.value);s.rev=!!(k%2);s.pair=Math.floor(k/2);changeDetector()}
 ui('source').onchange=e=>changeSource(e.target.value)
 ui('dwd').onclick=()=>changeSource('dwd')
 ui('play').onclick=play
 ui('reverse').onclick=()=>travel(0)
 ui('back').onclick=()=>travel(Math.ceil(R.p-.0001)-1)
 ui('next').onclick=()=>travel(Math.floor(R.p+.0001)+1)
 ui('path').oninput=e=>seek(Number(e.target.value)/1e4)
 ui('speed').onchange=e=>{R.speed=Number(e.target.value)}
 ui('camera').onclick=zero
 ui('exit').onclick=()=>exit()
 ui('inspect').onclick=()=>exit(true)
 ui('open').onclick=()=>{panel.classList.toggle('scopeOpen');needs=true}
 ui('closeScope').onclick=()=>{panel.classList.remove('scopeOpen');ui('open').focus({preventScroll:true})}
 new MutationObserver(()=>ui('open').setAttribute('aria-expanded',String(panel.classList.contains('scopeOpen')))).observe(panel,{attributes:true,attributeFilter:['class']})
 ui('peak').onclick=()=>{wave=false;s.sec=imr()?m.tPeak:m.duration*.5;needs=true}
 ui('tick').onclick=()=>{if(s.sec>=m.duration)s.sec=0;wave=!wave;needs=true}
 $('enterRoam').onclick=()=>{open();if(s.frame==='sky'&&sync6.advanced&&s.mode==='source')joint.show(true)}
 ui('file').onclick=()=>{
    if(!active)return $('scene').click()
    halt();wave=false;joint.halt()
    chain.halt();lab.halt()
    $('save').disabled=teach.active&&!teach.portable();$('csv').disabled=teach.active&&!teach.hasCSV()
    write('files-msg',teach.active?teach.hint():infer.active?infer.hint():lab.active?lab.hint():chain.active?'JSON 保存事件、波面游标、仪器设置和噪声种子。CSV 导出均匀接收时序，is_nearest 标记最近的游标样本。噪声预算面板可单独导出频谱。':E.advanced?'JSON 保存两地仪器、传播进度和波面游标。CSV 按波面标签 u 导出两地动态读数和各自到时，is_cursor = 1 标记当前行。空白为窗口外或不适用。':'JSON 保留路线和镜头，也可导入 v0.3 与 v0.4 场景。CSV 按同一波形游标列出地面与太极模拟值，is_cursor 为 1 的行对应当前时刻。空白表示不适用或超出数据窗。')
    $('files').showModal()
 }
 const pcanvas=ui('plot'),detectorCanvas=ui('response')
 function probe(e){
   const box=e.currentTarget.getBoundingClientRect()
   s.sec=clamp((e.clientX-box.left)/box.width,0,1)*m.duration
   wave=false;needs=true
 }
 for(const surface of [pcanvas,detectorCanvas]){
   surface.onpointerdown=e=>{surface.setPointerCapture(e.pointerId);probe(e)}
   surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId))probe(e)}
 }
 const touches=new Map()
 function pinch(){const [a,b]=[...touches.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
 hit.onpointerdown=e=>{
   panel.classList.remove('scopeOpen')
   hit.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY])
 }
 hit.onpointermove=e=>{
   if(!touches.has(e.pointerId))return
   const old=touches.get(e.pointerId),d=touches.size===2?pinch():0
   touches.set(e.pointerId,[e.clientX,e.clientY])
   if(d){seek(R.p+Math.log(Math.max(.01,pinch())/Math.max(.01,d))*.41);return}
   R.yaw-=(e.clientX-old[0])*.005
   R.pitch=clamp(R.pitch-(e.clientY-old[1])*.005,-.76,.76)
   needs=true
 }
 hit.onlostpointercapture=e=>touches.delete(e.pointerId)
 hit.onpointerup=hit.onpointercancel=e=>touches.delete(e.pointerId)
 hit.ondblclick=zero
 hit.addEventListener('wheel',e=>{
   e.preventDefault()
   if(e.shiftKey){R.zoom=clamp(R.zoom*Math.exp(clamp(e.deltaY*.001,-.3,.3)),.79,1.36);needs=true}
   else seek(R.p+clamp(-e.deltaY*(e.deltaMode===1?.038:.0012),-.20,.20))
 },{passive:false})
 window.addEventListener('keydown',e=>{
   if(!active||teach.active||infer.active||lab.active||chain.active||sync6.joint||$('files').open||$('modal').open||$('event').open||e.target.closest('#gw-header')||e.target.matches('input,select'))return
   if(e.key==='Escape'){if(panel.classList.contains('scopeOpen'))panel.classList.remove('scopeOpen');else if(moving())play();else exit();return}
   if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();play()}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();ui(e.key==='ArrowRight'?'next':'back').click()}
 })
 function trace(canvas,cache,series){
   const W=canvas.clientWidth*2,H=canvas.clientHeight*2
   if(!W||!H)return null
   if(!cache||cache.width!==W||cache.height!==H){
     cache=document.createElement('canvas');cache.width=W;cache.height=H
     const c=cache.getContext('2d')
     c.strokeStyle='#29455b';c.lineWidth=1.5
     c.beginPath();c.moveTo(0,H/2);c.lineTo(W,H/2)
     for(let i=1;i<6;i++){c.moveTo(W*i/6,0);c.lineTo(W*i/6,H)}
     c.stroke()
     for(const [sample,col,scale] of series){
       const a=Array.from({length:2*W+1},(_,i)=>sample(m.duration*(i/(2*W))))
       const norm=scale||Math.max(1e-45,...a.filter(Number.isFinite).map(Math.abs))
       c.beginPath();c.strokeStyle=col;c.lineWidth=1.9
       let visible=false
       for(let j=0;j<a.length;j++){
         if(!Number.isFinite(a[j])){visible=false;continue}
         const y=H*(.5-.46*a[j]/norm)
         if(visible)c.lineTo(j/2,y);else c.moveTo(j/2,y)
         visible=true
       }c.stroke()
     }
     canvas.width=W;canvas.height=H
   }
   const c=canvas.getContext('2d')
   c.clearRect(0,0,W,H);c.drawImage(cache,0,0)
   c.fillStyle='#fff';c.fillRect(clamp(s.sec/m.duration*W,1,W-2),0,2,H)
   return cache
 }
 function waveform(){
   graph=trace(pcanvas,graph,[[t=>m.at(t).plus,'#8eeaff',m.peak],[t=>m.at(t).cross,'#bea6ff',m.peak]])
   const sp=R.route==='space'
   detectorCanvas.hidden=sp&&!E.directed
   if(detectorCanvas.hidden)return
   if(response?.route!==R.route)response=null
   const projected=t=>{
     if(E.advanced){const v=E.sample(t,false);return sp?v.y:v.geoStrain}
     if(sp)return E.directed.y(g.tx,g.rx,t)
     const u=groundAt5(m,t)
     return u.valid?E.ground.response(u):NaN
   }
   response=trace(detectorCanvas,response,[[projected,'#ffca7c']])
   if(response){
     response.route=R.route
     detectorCanvas.title=(sp?'所选单向频移 y':'双臂差分应变')+' · 按窗内峰值归一，白线与上图同步。点击选时刻'
   }
 }
 function hud(v,measured){
    const n=focus(),sp=R.route==='space',list=names(),h=v.h
    $('voyage').hidden=!sp
    const citation='../sources/#'+(!n?'solar':sp?'taiji':'ground')
    if($('trip-cite').getAttribute('href')!==citation)$('trip-cite').setAttribute('href',citation)
    if(sp)updateTrip27(v)
    ui('meter').hidden=!measured
    if(measured)set('phase7',sci(measured.read)+' rad')
    set('count','0'+(n+1)+'　·　05');set('title',labels()[n])
    const dim=sp?['日心轨道 · 比例示意','三臂双向 · 所选臂 '+(g.len/1e7).toFixed(2)+' 万 km','两套 MOSA · 各指向一颗邻星','MOSA · 望远镜、光学平台与 GRS','自由落体参考体']:['内太阳系 · 比例示意','H1 与 L1 · 地球台网','正交双臂 · 4 km',s.site+'　/　X 臂剖面','ETM　/　末级测试质量']
    set('scale',dim[n])
    for(const [i,t] of list.entries()){
      stops[i].lastChild.textContent=t;markButtons[i].textContent=t
      for(const el of [stops[i],markButtons[i]])el.classList.toggle('on',n===i)
      stops[i].classList.toggle('passed',R.p>i)
    }
    all('[data-tour]').forEach(b=>b.classList.toggle('on',b.dataset.tour===(nextRoute?.route??R.route)))
    ui('path').value=R.p*1e4;ui('path').style.setProperty('--done',R.p*25+'%')
    ui('site').hidden=sp;ui('receiver').hidden=!sp
    ui('site').value=s.site;ui('receiver').value=s.pair*2+Number(s.rev)
    ui('source').value=s.kind;ui('speed').value=R.speed
    ui('dwd').hidden=!sp||low()
    set('play',moving()?'暂停漫游':R.p>=3.99999?'反向漫游':R.p<.00001?'开始漫游':'继续漫游')
    set('status',wave?'波形推进中':'时刻锁定')
    set('tick',wave?'锁定时刻':'播放波形');set('peak',imr()?'到峰值':'到中点')
    set('ref',imr()?'相对包络峰值':'波形游标')
    set('time',imr()?signed(h.dtPeak*1e3,2)+' ms':fmtT(s.sec))
    set('phase',(((h.phase/T)%1+1)%1).toFixed(5)+' 周')
    set('hp',sci(h.plus));set('hc',sci(h.cross));set('f',h.frequencyValid===false?'低于阈值':fmtF(h.f))
    set('mass',mass(m.m1)+(m.m2?' + '+mass(m.m2):'')+' M☉');set('distance',m.D<.1?+(m.D*1e3).toPrecision(3)+' kpc':+m.D.toPrecision(3)+' Mpc')
    set('param',(E.geo?'α '+s.ra+'°　δ '+s.dec+'°':'局部 θ '+s.theta+'°　φ '+s.phi+'°')+'　ψ '+s.psi+'°　ι '+s.inc+'°')
    set('probe',sp?'单向读数':E.geo?'地面台站':'理想局部臂')
    let rows=sp?[['单向 y',low()?v5(v.y):'不适用'],['一代 X',low()?v5(v.X):'不适用'],['冻结光时',(g.len/C).toFixed(6)+' s']]:[['差分应变',v5(v.geoStrain)],['X 臂变化',v.u.valid?v5(v.dx)+' m':'窗口外'],[low()?'低频几何投影':E.chain?.background?'背景注入':'模拟读出',low()?'仅示意':v5(v.readout)]]
    if(E.advanced){
     rows=sp?[['单向 y',low()?v5(v.y):'不适用'],['一代 X',low()?v5(v.X):'不适用'],['二代 X₂',low()?v5(v.X2):'不适用']]:[['有限臂差分',v5(v.geoStrain)],['X 臂等效变化',v.det.valid?v5(v.dx)+' m':'窗口外'],['X 臂往返',(v.det.arm.rtX*1e6).toFixed(4)+' μs']]
    }
    set('clockNote',E.advanced?(sync6.aligned?'同一波面':'同一时刻')+' · 模型 Δt '+(Number.isFinite(v.c.lag)?signed(v.c.lag,3)+' s':'窗外'):'快照模式 · 未启用地空传播')
    for(const [i,key] of ['a','b','c'].entries()){set('k'+key,rows[i][0]);set('v'+key,rows[i][1])}
    set('hint',sp?(low()?'轨道日 '+g.day.toFixed(3)+' · 星座质心时标':'保留当前波源。地面高频源不计算空间通道。'):E.geo?iso().slice(0,16).replace('T',' ')+' UTC\n'+s.site+' 到时 '+signed(v.lag*1e3,3)+' ms · 相对地心':'理想局部投影，无地心时差')
    if(E.advanced){
      set('ref',imr()?'参考波面 · 相对峰值':'参考波面 u')
      set('hint',sp?(low()?'运动光时 '+(Number.isFinite(v.space.light)?v.space.light.toFixed(6)+' s':'窗外'):'高频仅演示两地到时'):(Number.isFinite(v.c.a)?s.site+' 相对地心 '+signed(v.lag*1e3,4)+' ms':'超出轨道日')+(low()?' · 几何对照':''))
      if(n===1&&sp)set('scale','三臂双向 · 所选臂 '+(v.orbit.len/1e7).toFixed(3)+' 万 km')
      if(n===2&&!sp)set('scale','X 臂 '+v.det.arm.Lx.toFixed(3)+' m')
    }
    const desc=sp?['地球与太极位置按演示历元联动，天体与编队大小已放大。','各星均收发，共六路单向测量。双色分开绘制，光点只示意方向。','以任一卫星为例，沿其中一套收发望远镜进入星内。','星间、参考与检验质量干涉在光学平台上读出。借鉴 LISA 原理，布局为示意。','引力基准传感器（GRS）内的检验质量提供自由落体参考。未模拟无拖曳控制。']:['从日心视角出发，沿地球、台站、光学腔逐级接近端镜。','按台站坐标和臂向转入局部视角。近地地貌为程序示意。','青色为 X 臂，橙色为 Y 臂。沿 X 臂进入两镜之间。','光束在输入镜和端镜之间往返。右侧读数来自双臂差分。','悬挂端镜的相对位移已放大。切换尺度不会改变波形游标。']
    const caption=measured&&n>=(sp?4:3)?(sp?'引力基准传感器（GRS）中的检验质量位移已放大，紫色为测量光。':'端镜显示有限臂等效位移，测量相位包含腔场累积与所选噪声。'):sp&&E.advanced&&n===2?'以任一卫星为例，两套组件分别与邻星互发激光。卫星与光束已放大。':!sp&&R.p>1.34&&R.p<1.88?'沿 '+s.site+' 的站址和臂向下降。地形、道路与灯光均为程序化示意。':desc[n]
    set('desc',nextRoute?'经日心视角转入另一条路线，保留当前事件。':caption)
    set('inspect',n===0?'原版太阳系 ↗':E.advanced?'快照对照 ↗':'在此实验 ↗')
    waveform()
 }
 function tick(t,dt){
    if($('files').open||$('modal').open)return
    if(teach.active||infer.active||lab.active||chain.active||sync6.joint){
      // Separate analysis canvases own their own renderers.
      gpu30.show([])
      GW29.textures(teach.active?'earth':'none')
    }
    if(teach.active){teach.tick(dt);return}
    if(infer.active)return
    if(lab.active){lab.tick(dt);return}
    if(chain.active){chain.tick(dt);return}
    if(sync6.joint){joint.tick(dt);return}
    if(moving()){
      const d=destination-R.p
      const speed=R.speed*dt/(R.p>1&&R.p<2&&R.route==='ground'?6:4.7)
      R.p+=Math.sign(d)*Math.min(Math.abs(d),speed)
      if(Math.abs(R.p-destination)<1e-8){
        R.p=destination;destination=null
        if(nextRoute){R.route=nextRoute.route;destination=nextRoute.to;nextRoute=null}
      }
      needs=true
    }
    if(wave){s.sec=Math.min(m.duration,s.sec+dt*s.rate/m.f0);if(s.sec>=m.duration)wave=false;needs=true}
    if(!needs&&loadFrames<=0)return
    loadFrames--;needs=false
    GW29.textures(R.p<1?'all':R.route==='ground'&&R.p<1.8?'earth':'none')
    const measured=R.p>=2.1?chain.local(R.route):null
    layers=engine.draw(R,E,measured)
    hud(E.at(s.sec),measured)
 }
 return {get active(){return active},open,exit,select,travel,tick,resize(){engine?.resize();joint.resize();chain.resize();needs=true},
   joint:joint.show,sync:()=>({...sync6,running:joint.playing()}),
   teach,infer,lab,chain,csv:()=>teach.active?teach.csv():infer.active?infer.csv():lab.active?lab.csv():chain.active?chain.csv():E.advanced?exportTwin6(E,R):exportTour5(E,R),sample:()=>E.at(s.sec),get layers(){return layers},state:()=>({...R,moving:moving(),wave}),
   restore(state){const safe=tourSelection(state);open();Object.assign(R,safe);halt();wave=false;resetCache()},
   rebuild:resetCache,get old(){return restore}}
}

;
const all=sel=>Array.from(root.querySelectorAll(sel))