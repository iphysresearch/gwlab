// Independent evolutions, SXS observables and CCE share only a specified clock map.
const study26=@@STUDY@@
const key26=()=>$('zrun').value
const clock26=()=>study26.runs[key26()]
const name26=()=>({coarse:'BY · 粗',base:'BY25',fine:'BY · 细',target:'目标双星'})[key26()]
const fine26=()=>$('zdetail').getAttribute('aria-pressed')==='true'
const near26=(a,t,key=x=>x.t)=>a.reduce((b,v)=>Math.abs(key(v)-t)<Math.abs(key(b)-t)?v:b)
function surface26(t){
 const {frames}=study26.horizons[key26()]
 if(!frames.length||t<frames[0].t||t>frames.at(-1).t)return
 const h=near26(frames,t)
 if(Math.abs(h.t-t)<(key26()==='target'?.41:.29))return h
}
function paintMots26(canvas,yaw,tilt,args){
 const {frame,mode,ref,zt}=args,h=surface26(zt),c=canvas.getContext('2d')
 const w=canvas.width,b=canvas.height,s=b/canvas.clientHeight
 const attr=canvas.dataset
 Object.assign(attr,{case:key26()==='base'?'BY25':key26(),zt:zt.toFixed(6),mode,ref,frame,nrStatus:h?'ready':'gap',surface:h?.t??'',resolution:'24×48'})
 c.setTransform(1,0,0,1,0,0)
 const g=c.createRadialGradient(w*.50,b*.45,0,w*.50,b*.45,b*.69)
 g.addColorStop(0,'#15374a');g.addColorStop(1,'#040f1c')
 c.fillStyle=g;c.fillRect(0,0,w,b)
 c.textAlign='center';c.font=(13*s)+'px system-ui';c.fillStyle='#badfeb'
 if(!h){c.fillText('此时段没有通过检验的共同面 · 点击“回到网格”',w/2,b/2,w*.94);return}
 const {nTheta:n,nPhi:m}=study26.horizons[key26()]
 const sa=Math.sin(yaw),ca=Math.cos(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
 const k=Math.min(w,b)*.365/Math.max(1.05,h.rMax)
 const vertices=h.r.map((r,i)=>{
   const u=Math.PI*Math.floor(i/m)/n,v=2*Math.PI*(i%m)/m
   const x=r*Math.sin(u)*Math.cos(v),y=r*Math.sin(u)*Math.sin(v),z=r*Math.cos(u)
   const p=sa*x+ca*y
   return [w/2+k*(ca*x-sa*y),b/2+k*(ct*p-st*z),st*p+ct*z,r]
 })
 const faces=[]
 for(let j=0;j<n;j++)for(let i=0;i<m;i++){
   const a=j*m+i,d=j*m+(i+1)%m
   const pts=[vertices[a],vertices[d],vertices[d+m],vertices[a+m]]
   faces.push({pts,z:pts.reduce((v,p)=>v+p[2],0)})
 }
 for(const {pts} of faces.sort((a,b)=>a.z-b.z)){
   const [u,v,x,y]=pts,[a,d]=[x.map((p,i)=>p-u[i]),y.map((p,i)=>p-v[i])]
   a[0]/=k;a[1]/=k;d[0]/=k;d[1]/=k
   const A=a[1]*d[2]-a[2]*d[1],B=a[2]*d[0]-a[0]*d[2],C=a[0]*d[1]-a[1]*d[0]
   const l=Math.min(1,Math.abs(-.55*A-.65*B+.52*C)/(Math.hypot(A,B,C)||1))
   const f=Math.min(1,Math.max(0,(u[3]+v[3]+x[3]+y[3])/4-.3))
   c.beginPath();for(const p of pts)c.lineTo(p[0],p[1]);c.closePath()
   c.fillStyle='hsl('+(218-53*f)+' 70% '+(22+40*l)+'%)';c.fill()
   c.strokeStyle='rgba(180,241,249,.40)';c.lineWidth=.65*s;c.stroke()
 }
 c.textAlign='left';c.fillStyle='#b9eaf8'
 c.fillText('切片 '+h.t.toFixed(3)+' M',14*s,49*s)
 c.fillRect(14*s,b-19*s,.5*k,s);c.fillText('0.5 M',14*s,b-26*s)
 c.textAlign='right';c.fillText('A = '+h.area.toFixed(3)+' M²',w-14*s,b-43*s)
}
function setupStudy26(canvas,seek,show){
 setupLong27(canvas)
 setupRestart28(canvas)
 const moving=setupMesh27(canvas)
 const {comparison:{frames},cce}=study26
 const palette=['#ffba7c','#78e4df','#bba9ff']
 const exp=x=>x.toExponential(2).replace('e-','e−')
 const lbl=(k,s)=>'<span style="color:'+palette[k]+'">'+s+'</span>'
 const traces=cce.series.map(s=>s.re.map((x,i)=>[cce.start+cce.step*i,x]))
 const raw=cce.series[1].peak
 const maxU=cce.start+(cce.series[1].re.length-1)*cce.step
 function graph(id,a,b,t,limits,lines,log,valid,select){
  const {c,w,b:height,line,text}=canvas(id)
  const l=42,r=w-14,f=height-23,X=v=>l+(v-a)*(r-l)/(b-a)
  const [low,high]=limits,Y=v=>f-(v-low)*(f-12)/(high-low)
  c.fillStyle='#112c40';c.fillRect(X(Math.max(valid[0],a)),10,X(Math.min(valid[1],b))-X(Math.max(valid[0],a)),f-10)
  const ticks=log?high-low:4
  for(let k=0;k<=ticks;k++){
   const u=low+k*(high-low)/ticks,y=Y(u)
   line(l,y,r,y,'#274051');text(log?'1e'+u:u.toFixed(1),l-5,y)
  }
  for(let k=0;k<=4;k++){
   const x=a+(b-a)*k/4
   text(Math.round(x),X(x),f+12,'center')
  }
  c.save();c.beginPath();c.rect(l,8,r-l,f-4);c.clip()
  lines.forEach((series,i)=>{
   c.beginPath()
   for(const [x,y] of series)if(x>=a-1&&x<=b+1)c.lineTo(X(x),Y(log?Math.log10(y):y))
   c.lineWidth=1.6;c.strokeStyle=palette[i];c.stroke()
  })
  if(t>=a&&t<=b)line(X(t),8,X(t),f,'#ffffff')
  c.restore()
  const el=$(id)
  el.dataset.cursor=t.toFixed(6)
  el.onclick=e=>{
   const x=a+(e.offsetX-l)*(b-a)/(r-l)
   if(x>=valid[0]&&x<=valid[1]&&x>=a&&x<=b)select(x)
  }
 }
 $('zzoom').onclick=()=>{
  const all=$('zzoom').getAttribute('aria-pressed')==='true'
  $('zzoom').setAttribute('aria-pressed',String(!all));write('zzoom',all?'全时段':'查看峰值')
  show()
 }
 $('zmetric').onchange=show
 $('zstudy').onclick=()=>$('study').scrollIntoView({block:'start'})
 $('zreturn').onclick=()=>$('mcanvas').scrollIntoView({block:'center'})
 return function update({du,zt,unit,peak,last,origin}){
  const key=$('zmetric').value,diff=key==='alpha'||key==='logK'
  const isTarget=key26()==='target',end=frames.at(-1).t
  const present=zt>=0&&zt<=clock26().times.at(-1)
  const compareT=isTarget?du+origin:zt
  moving(compareT)
  const row=near26(frames,compareT)
  const series=frames.map(p=>diff?p[key].norms:p[key].p90)
  const lines=series[0].map((_,j)=>frames.map((p,i)=>[p.t,series[i][j]]))
  const low=Math.floor(Math.log10(Math.min(...series.flat()))),high=Math.ceil(Math.log10(Math.max(...series.flat())))
  write('ztrack',name26()+' · '+(present?'T = '+zt.toFixed(3)+' M':'超出近场网格')+'　|　Δu = '+du.toFixed(3)+' M')
  write('zaxis','BY 三档 · '+(diff?'相邻差 RMS':key==='Hrel'?'无量纲 · P90':'P90 / M⁻²')+'　横轴 T / M')
  graph('zerrors',0,end,compareT,[low,high],lines,true,[0,end],x=>{
    if(isTarget)$('zrun').value='base'
    seek(peak+Math.round((x-origin)*unit))
  })
  const inside=compareT>=0&&compareT<=end
  const values=series[row.t],names=diff?['粗−中','中−细']:['粗','中','细']
  $('zseries').innerHTML=names.map((s,i)=>lbl(i,s+(inside?' '+exp(values[i]):''))).join('')
  write('znorm',!inside?'当前帧超出三档比较时段':('最近切片 '+row.t+' M · '+row.count+' 点'+(diff?' · 表观阶 '+(row[key].order?.toFixed(2)??'无解')+' · 差场余弦 '+(row[key].cos?.toFixed(2)??'—'):'')))
  const u=raw+du,all=$('zzoom').getAttribute('aria-pressed')==='true'
  const t0=all?cce.start:Math.min(Math.max(u-88,cce.start),maxU-150)
  const t1=all?maxU:t0+150
  const osc=traces
  graph('zlong',t0,t1,u,[-.4,.4],osc,false,[raw-peak/unit,raw+(last-peak)/unit],x=>seek(peak+Math.round((x-raw)*unit)))
  const j=(u-cce.start)/cce.step,q=Math.floor(j),interp=v=>v[q]+(v[q+1]-v[q])*(j-q)
  const val=cce.series.map(s=>[interp(s.re),interp(s.im)])
  const [[a,b],[c,d]]=val
  const phase=Math.atan2(b*c-a*d,a*c+b*d)
  $('zcce').innerHTML=val.map(([r],i)=>lbl(i,'N'+cce.series[i].nx+'　'+r.toFixed(5))).join('')+'u = '+u.toFixed(2)+' M'
  write('zphase','Δφ₁₂₈₋₁₉₂ = '+phase.toFixed(3)+' rad · 峰时差 +'+cce.atFinePeak.dt.toFixed(3)+' M')
  const h=surface26(zt),m=clock26(),v=near26(m.times,zt,x=>x),[H,M]=m.diagnostics[m.times.indexOf(v)]
  const summary=present?'全域有效外区 · 最近切片 '+v.toFixed(3)+' M　P90　|H| '+exp(H)+'　‖ℳ‖ '+exp(M)+' M⁻²。':'当前帧没有可用的近场度规。'
  const candidate=h?'共同面切片 '+h.t.toFixed(3)+' M　面积 '+h.area.toFixed(3)+' M²　外向膨胀 Θ₊ 的 RMS '+exp(h.rms)+' M⁻¹　独立差分 '+exp(h.checkRms)+' M⁻¹。':'此时没有通过筛选的共同面，不能据此判定视界不存在。'
  const md=h?Math.sqrt(h.area/(16*Math.PI))/m.adm:null
  const warning=isTarget&&zt>=27.764&&present||md>1
  $('zsurface').classList.toggle('z-drift',warning)
  const caution=h?.inward>0?' 入向膨胀在 '+(h.inward*100).toFixed(2)+'% 的面积上非负。':''
  const crossing=h?.crossesLevel?' 候选面涉及网格加密过渡区。':''
  write('zsurface',summary+' '+candidate+caution+crossing+(h?' 不可约质量与截断 ADM 初值之比 '+md.toFixed(4)+'。':'')+(warning?' 质量估计异常，后段仅供诊断。':'')+(isTarget?' 目标轨道单独计算，不参加左图三档比较。后期面积与约束残差受数值漂移影响。':''))
 }
}
