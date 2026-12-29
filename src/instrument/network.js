// Earth and Taiji in an assumed common SSB, mean-ecliptic J2000 frame.
// The correspondence of Triangle's relative TCB day zero to earth3data.utc
// is an experiment setting, not an authenticated epoch of the orbit file.
function baseline6(sky,day){
 const n=sky.ecl.n.clone().normalize(),second=86400,limit=orbit3.measuredEnd
 const rows=earth3data.samples,axes=earth3data.ec.flat(),auEarth=149597870700
 const origin=day*second,minT=-origin,maxT=(limit-day)*second
 if(!Number.isFinite(day)||day<0||day>limit)throw RangeError('轨道快照超出有效日期。')
 const valid=t=>Number.isFinite(t)&&t>=minT&&t<=maxT
 const missing=()=>V(NaN,NaN,NaN)
 // Lagrange interpolation in relative TCB seconds, using the actual column 19
 // times of eight surrounding ERFA samples (nonuniform TCB spacing).
 function earthAt(t){
   if(!valid(t))return missing()
   const sec=origin+t
   let a=0,b=rows.length-1
   if(sec<rows[a][19]||sec>rows[b][19])return missing()
   while(b-a>1){const k=(a+b)>>1;if(rows[k][19]<=sec)a=k;else b=k}
   const start=Math.max(0,Math.min(rows.length-8,a-3)),ref=rows[a]
   let x=ref[23],y=ref[24],z=ref[25]
   for(let k=start;k<start+8;k++){
     if(k===a)continue
     const row=rows[k]
     let w=1
     for(let j=start;j<start+8;j++)if(j!==k)w*=(sec-rows[j][19])/(row[19]-rows[j][19])
     x+=(row[23]-ref[23])*w;y+=(row[24]-ref[24])*w;z+=(row[25]-ref[25])*w
   }
   return viaRows(axes,V(x,y,z)).multiplyScalar(auEarth)
 }
 // i=-1 is the geometric centroid of the three spacecraft. No spline
 // evaluations outside the native table, including during root iteration.
 function position(t,i=-1){
   if(!valid(t))return missing()
   const d=Math.min(limit,Math.max(0,day+t/second))
   if(i!==-1)return V(...orbit3.pos(d,i))
   const p=V()
   for(let j=0;j<3;j++){
     const v=orbit3.pos(d,j)
     p.x+=v[0];p.y+=v[1];p.z+=v[2]
   }
   return p.multiplyScalar(1/3)
 }
 const earth=earthAt(0),center=position(0),base=center.clone().sub(earth)
 const distance=base.length(),light=distance/C,staticLag=-n.dot(base)/C
 // A plane wave travels along -n. Samples of one wavefront share the same
 // time argument u; this is a time in seconds, not a phase angle in radians.
 const projection=p=>n.dot(p.sub(earth))/C
 const phase=(t,i=-1)=>valid(t)?t+projection(position(t,i)):NaN
 const earthPhase=t=>valid(t)?t+projection(earthAt(t)):NaN
 function inverse(u,clock,i){
   if(!Number.isFinite(u))return NaN
   // The inverse is unique since |v|/c << 1. Bound trial positions, never
   // the result: a wavefront outside the table must not pile up at its edge.
   let t=Math.min(maxT,Math.max(minT,u))
   for(let j=0;j<9;j++){
     const e=u-clock(t,i)
     if(!Number.isFinite(e))return NaN
     if((t===minT&&e<0)||(t===maxT&&e>0))return NaN
     if(Math.abs(e)<1e-12||t+e===t)return t
     t=Math.min(maxT,Math.max(minT,t+e))
   }
   return Math.abs(clock(t,i)-u)<1e-10?t:NaN
 }
 const align=(u,i=-1)=>inverse(u,phase,i)
 const earthAlign=u=>inverse(u,earthPhase)
 const lag=align(0),satLags=[0,1,2].map(i=>align(0,i))
 return {day,n,earth,center,base,distance,light,lag,staticLag,satLags,phase,align,
         earthAt,earthPhase,earthAlign,position,minT,maxT}
}

;
// LALDetectors.h, LAL 7.7.0, *_DETECTOR_ARM_[XY]_MIDPOINT_SI (m).
// The path is one round trip of a static Michelson, not a cavity feedback loop.
// Source n points toward the source. Reception at the vertex has waveform
// argument u, with the geocentre-to-site delay already removed exactly once.
// Rakhmanov, Romano & Whelan (2008), arXiv:0808.3805, Eqs. 10-14 and 19.
function groundTwin6(model,station,site){
 const mids=site==='H1'?[1997.542,1997.522]:site==='L1'?[1997.575,1997.575]:null
 if(!mids)throw new RangeError('需要 H1 或 L1 的臂长。')
 const Lx=2*mids[0],Ly=2*mids[1],rtX=2*Lx/299792458,rtY=2*Ly/299792458
 const [start,end]=model.support??(model.fixed?[-Infinity,Infinity]:[0,model.duration])
 const fs=model.fs||0,top=Math.max(model.f0||0,model.f1||0)
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 // Old snapshots store n in the local (X, X×Y, X×(X×Y)) frame.
 // Retain the measured deviation from 90 degrees when resolving the Y arm.
 function projectionY(){
   const {u,v,local:{n}}=station,c=dot(u,v)/dot(u,u)
   return c*n.x-Math.sqrt(Math.max(0,dot(v,v)-c*c*dot(u,u)))*n.z
 }
 const limit=z=>Math.max(-1,Math.min(1,z))
 const muX=limit(station.muX??station.local.n.x),muY=limit(station.muY??projectionY())
 const project=(a,h)=>a.a*h.plus+a.b*h.cross
 // Four-point Gauss-Legendre average. No division by 1±mu, even for grazing waves.
 function mean(a,t0,t1){
   const mid=(t0+t1)/2,r=(t1-t0)/2,x=r*.8611363115940526,y=r*.3399810435848563
   return .17392742256872693*(project(a,model.at(mid-x))+project(a,model.at(mid+x)))+
          .32607257743127307*(project(a,model.at(mid-y))+project(a,model.at(mid+y)))
 }
 function leg(a,t0,t1){
   const dt=t1-t0
   if(dt===0)return project(a,model.at(t0))
   // Split at interpolation knots and bound phase advance on analytic inputs.
   if(fs&&Math.floor(t0*fs)+1<t1*fs){
     const split=(Math.floor(t0*fs)+1)/fs
     if(split>t0&&split<t1)
       return ((split-t0)*leg(a,t0,split)+(t1-split)*leg(a,split,t1))/dt
   }
   if(dt*top<=.05)return mean(a,t0,t1)
   const N=Math.ceil(dt*top/.05)
   let sum=0
   for(let j=0;j<N;j++)sum+=mean(a,t0+dt*(j/N),t0+dt*((j+1)/N))
   return sum/N
 }
 function arm(a,rt,mu,u){
   if(u<start+rt)return NaN
   const bounce=u-rt*(1-mu)/2
   return .5*(leg(a,u-rt,bounce)+leg(a,bounce,u))
 }
 function at(u){
   const inside=Number.isFinite(u)&&u>=start&&u<=end
   const h=inside?model.at(u):null
   const x=inside?arm(station.x,rtX,muX,u):NaN,y=inside?arm(station.y,rtY,muY,u):NaN
   const dx=Lx*x,dy=Ly*y,darm=x-y
   const lw=inside?project(station.x,h)-project(station.y,h):NaN
   return {x,y,darm,lw,dx,dy,delta:dx-dy,dtX:rtX*x,dtY:rtY*y,valid:Number.isFinite(darm)}
 }
 return {Lx,Ly,rtX,rtY,fsrX:1/rtX,fsrY:1/rtY,muX,muY,at}
}

;
// Earth-referenced barycentric event coordinate, seconds. tx,rx are zero based.
// Slow-motion two-pulse GW response on retarded straight optical rays. See space.md.
function spaceTwin6(model,sky,day,dtEarth){
 const c=299792458,D=86400,Tmax=orbit3.measuredEnd,n=sky.ecl.n,p=sky.ecl.p,q=sky.ecl.q
 if(!Number.isFinite(day)||day<0||day>Tmax)throw RangeError('太极轨道日超出范围')
 const begin=-day*D,end=(Tmax-day)*D
 const directions=[[0,1],[1,0],[1,2],[2,1],[2,0],[0,2]]
 const inOrbit=t=>Number.isFinite(t)&&t>=begin&&t<=end
 const [loU,hiU]=model.support??(model.fixed?[-Infinity,Infinity]:[0,model.duration])
 const valid=u=>Number.isFinite(u)&&u>=loU&&u<=hiU
 const empty=()=>({y:NaN,light:NaN,rate:NaN,emit:NaN,receive:NaN,te:NaN,tr:NaN})
 // The supplied position splines have degree 3, knots only on integer days.
 // Change polynomial basis on one day for fast repeated evaluation and a
 // derivative of the SAME ephemeris. Do not use the separate SCV velocity file.
 const pieces=new Map()
 function coefficients(j,i){
   const key=j*3+i
   if(pieces.has(key))return pieces.get(key)
   const f=[0,1,2,3].map(k=>orbit3.pos(j+k/3,i))
   const poly=[]
   for(let k=0;k<3;k++){
     const d1=f[1][k]-f[0][k],d2=f[2][k]-f[1][k]-d1
     const d3=f[3][k]-f[2][k]-(f[2][k]-f[1][k])-d2
     poly.push(f[0][k],d1-d2/2+d3/3,(d2-d3)/2,d3/6)
   }
   pieces.set(key,poly)
   return poly
 }
 function state(t,i){
   if(!inOrbit(t))return null
   const j=Math.min(Tmax-1,Math.max(0,Math.floor(day+t/D)))
   const poly=coefficients(j,i),u=((day-j)*D+t)/(D/3)
   const a=[]
   for(let k=0;k<12;k+=4){
     a[k/4]=poly[k]+u*(poly[k+1]+u*(poly[k+2]+u*poly[k+3]))
     a[3+k/4]=(poly[k+1]+u*(2*poly[k+2]+3*u*poly[k+3]))/(D/3)
   }
   return a
 }
 const projected=b=>((b[0]-dtEarth.x)*n.x+(b[1]-dtEarth.y)*n.y+(b[2]-dtEarth.z)*n.z)/c
 function link(t,tx,rx){
   if(!Number.isInteger(tx)||!Number.isInteger(rx)||tx<0||tx>2||rx<0||rx>2||rx===tx)throw RangeError('太极链路编号无效')
   const b=state(t,rx)
   if(!b)return empty()
   const tr=t+projected(b)
   let a,L,h=0,x,y,z
   for(let k=0;k<10;k++){
     // A trial may touch the table start. Accept only a root inside the data.
     a=state(Math.max(begin,t-h),tx)
     x=b[0]-a[0];y=b[1]-a[1];z=b[2]-a[2]
     L=Math.hypot(x,y,z)
     const next=L/c
     if(Math.abs(next-h)<5e-14){h=next;break}
     h=next
   }
   if(!(L>0)||!inOrbit(t-h))return {...empty(),receive:t,tr}
   x/=L;y/=L;z/=L
   const den=c-(x*a[3]+y*a[4]+z*a[5])
   const rate=(x*(b[3]-a[3])+y*(b[4]-a[4])+z*(b[5]-a[5]))/den
   const up=x*p.x+y*p.y+z*p.z,uq=x*q.x+y*q.y+z*q.z
   const A=.5*(up*up-uq*uq),B=up*uq
   // 1+n.u as a squared chord, stable at near-collinearity.
   const d=.5*((x+n.x)**2+(y+n.y)**2+(z+n.z)**2)
   const te=tr-d*h
   let value=NaN
   if(valid(te)&&valid(tr)){
     if(d<1e-19)value=0
     else{
       const mid=.5*(tr+te),eps=Math.min(.005,1e-5/Math.max(model.f1||model.f0||.003,.0001))
       if(d<1e-6&&d*h<eps*.1&&valid(mid-eps)&&valid(mid+eps)){
         const lo=model.at(mid-eps),hi=model.at(mid+eps)
         value=h*(A*(lo.plus-hi.plus)+B*(lo.cross-hi.cross))/(2*eps)
       }else{
         const lo=model.at(te),hi=model.at(tr)
         value=(A*(lo.plus-hi.plus)+B*(lo.cross-hi.cross))/d
       }
     }
   }
   return {y:value,light:h,rate,emit:t-h,receive:t,te,tr}
 }
 // Start at the receiver and recurse towards earlier emitters. First four
 // links are the original X paths, all eight the flexing-arm Michelson X2.
 // Prefix frequency measurements by the chain rule product of (1 - d tau/dt).
 const left=[0,2,0,1,0,1,0,2,0],right=[0,1,0,2,0,2,0,1,0]
 function path(t,sequence){
   let sum=0,scale=1,delay=0,short=NaN,dshort=NaN
   for(let k=1;k<=8;k++){
     const l=link(t,sequence[k],sequence[k-1])
     if(!Number.isFinite(l.light))return {short,dshort,sum:NaN,delay:NaN}
     sum+=scale*l.y
     delay+=l.light
     scale*=1-l.rate
     t=l.emit
     if(k===4){short=sum;dshort=delay}
   }
   return {short,dshort,sum,delay}
 }
 let lastT,comb
 function tdi(t){
   if(comb&&lastT===t)return comb
   const l=path(t,left),r=path(t,right)
   lastT=t
   const X1=l.sum-r.sum
   comb={X:l.short-r.short,X1,X2:X1,d1:l.dshort-r.dshort,d2:l.delay-r.delay}
   return comb
 }
 return {link,at:(t,tx,rx)=>({...link(t,tx,rx),...tdi(t)}),
         y:(tx,rx,t)=>link(t,tx,rx).y,all:t=>directions.map(([a,b])=>link(t,a,b).y),
         x:t=>tdi(t).X,x2:t=>tdi(t).X2}
}

;
// A wavefront is labelled by its phase-time u at the fixed reference Earth.
// The two receivers may sample it at different coordinate times. A common
// reception time between these events is another, separate control.
const sync6={joint:false,advanced:true,aligned:false,fraction:0,channel:'y',speed:1}
function syncSelection6(raw){
 const {joint,advanced,aligned,fraction,channel,speed}=raw
 if([joint,advanced,aligned].some(k=>typeof k!=='boolean')||
    !Number.isFinite(fraction)||fraction<0||fraction>1||
    !['y','X','X2'].includes(channel)||![.25,1,4].includes(speed)||joint&&!advanced)throw Error('地空联测设置无效。')
 return {joint,advanced,aligned,fraction,channel,speed}
}
function createWave6(){
 const model=m,ref=sky,G=g,site=s.site,tx=g.tx,rx=g.rx
 const {day,ra,dec,psi,field}=s
 const B=baseline6(ref,G.day),D=spaceTwin6(model,ref,G.day,B.earth),sp=low()
 function skyAtTime(t){
   if(!Number.isFinite(t))return ref
   const tcb=G.day+t/86400
   // Invert the same tabulated UTC -> relative TCB mapping as the lab.
   let d=day+t/86400
   d+=tcb-terrestrial(d).tcb
   return skyAt(d,ra,dec,psi,site,field)
 }
 function clocks(u,choice=sync6){
   const e=B.earthAlign(u),t=B.align(u),lag=t-e,z=choice.fraction
   const now=z===0?e:z===1?t:e+z*lag
   const a=choice.aligned?e:now,b=choice.aligned?t:now
   // Avoid round-off at exact finite-record endpoints.
   const eg=Number.isFinite(a)&&a===e?u:B.earthPhase(a)
   const sc=Number.isFinite(b)&&b===t?u:B.phase(b)
   return {e,t,lag,now:choice.aligned?NaN:now,a,b,eg,sc}
 }
 function stationAt(st,id,eg){
   const arm=groundTwin6(model,st,id)
   const clock=eg-st.lag
   return {arm,clock,...arm.at(clock)}
 }
 function wave(u){
   const valid=Number.isFinite(u)&&sampled5(model,u)
   return valid?{...model.at(u),valid,clock:u}:{plus:0,cross:0,phase:0,f:model.f0,frequencyValid:false,valid:false,clock:u}
 }
 function sample(u,full=true,choice=sync6){
   const c=clocks(u,choice),sk=skyAtTime(c.a)
   const h=wave(u),earthWave=wave(c.eg),spaceWave=wave(c.sc)
   const H=stationAt(sk.sites.H1,'H1',c.eg),L=stationAt(sk.sites.L1,'L1',c.eg)
   const det=site==='H1'?H:L,st=sk.sites[site]
   const space=sp&&(full||choice.channel!=='y')?D.at(c.b,tx,rx):D.link(c.b,tx,rx)
   const y=sp?space.y:NaN,X=sp?space.X:NaN,X2=sp?space.X2:NaN
   const result={h,t:u,u:wave(det.clock),earthWave,spaceWave,st,c,sk,H,L,det,space,
    geoStrain:det.darm,dx:det.dx,delta:det.delta,H1:H.darm,L1:L.darm,lag:st.lag,y,X,X2}
   return result
 }
 function at(u,choice=sync6){
   const v=sample(u,true,choice),c=v.c
   const orbitDay=Number.isFinite(c.b)?clamp(G.day+c.b/86400,0,orbit3.measuredEnd):G.day
   const orbit=geometry({...ref,tcb:orbitDay})
   const ground=basis(G,v.sk,'ground'),space=basis(orbit,ref,'space')
   // Spatial geometry is illustrative. Drive all zoom levels by the SAME
   // finite-arm equivalent length. Keep the real tensor basis for comparison.
   const armView={...ground,proj:a=>v.det.valid?(a===ground.x?v.det.x:v.det.y):0}
   return {...v,orbit,armView,spaceView:space,arrival:[0,1,2].map(i=>B.align(u,i))}
 }
 // Uniform detector-time sampling for the instrument. Keep the same
 // time-dependent sky and single-trip integrals as the coupled display.
 function receiver7(t,u){
   if(sp)return D.link(t,tx,rx)
   const st=skyAtTime(t).sites[site]
   return {...stationAt(st,site,u),lag:st.lag}
 }
 return {advanced:true,geo:true,at,sample,B,clocks,sp,model,tx,rx,site,receiver7,space:basis(G,ref,'space'),
   ground:basis(G,ref,'ground'),directed:sp?D:null}
}
function exportTwin6(E,R){
 const header=['utc_assumed_origin','relative_day_TCB','frame','aligned','fraction_E_to_T','is_cursor',
 'source','m1_msun','m2_msun','distance_mpc','inc_deg','RA_deg','dec_deg','psi_deg','station','tx','rx',
 'wavefront_s','t_earth_arrival_s','t_taiji_arrival_s','lag_T_minus_E_s','baseline_m_at_origin','static_lag_s_at_origin',
 'earth_receive_s','taiji_receive_s','earth_u_s','taiji_u_s','earth_h_plus','earth_h_cross','taiji_h_plus','taiji_h_cross',
 'H1_lag_s','L1_lag_s','H1_u_s','L1_u_s','H1_finite','L1_finite','H1_lw','L1_lw','Lx_m','Ly_m','equiv_dx_m','equiv_dy_m','roundtrip_dx_s',
 'SC1_arrival_s','SC2_arrival_s','SC3_arrival_s','light_s','d_light_dt','emit_u_s','receive_u_s','y','X','X2','path1_delta_s','path2_delta_s','camera_path','camera_p']
 const lines=[header.join(',')],B=E.B,times=new Set([0,m.duration,s.sec])
 const n=E.sp?2048:Math.ceil(m.duration*4096)
 for(let j=0;j<n;j++)times.add(E.sp?m.duration*j/n:j/4096)
 const strain=(w,k)=>w.valid?w[k]:''
 for(const u of [...times].sort((a,b)=>a-b)){
   const v=E.sample(u),{c,sk,H,L,earthWave:h,spaceWave:b,det,space:d}=v
   const row=[iso(),B.day,'SSB_assumed_J2000',Number(sync6.aligned),sync6.aligned?'':sync6.fraction,Number(u===s.sec),
     s.kind,m.m1,m.m2,m.D,s.inc,s.ra,s.dec,s.psi,s.site,E.tx+1,E.rx+1,u,c.e,c.t,c.lag,B.distance,B.staticLag,
     c.a,c.b,c.eg,c.sc,strain(h,'plus'),strain(h,'cross'),strain(b,'plus'),strain(b,'cross'),
     Number.isFinite(c.a)?sk.sites.H1.lag:'',Number.isFinite(c.a)?sk.sites.L1.lag:'',H.clock,L.clock,H.darm,L.darm,H.lw,L.lw,
     det.arm.Lx,det.arm.Ly,det.dx,det.dy,det.dtX,...[0,1,2].map(i=>B.align(u,i)),
     d.light,d.rate,d.te,d.tr,v.y,v.X,v.X2,d.d1,d.d2,sync6.joint?'joint':R.route,sync6.joint?'':R.p]
   lines.push(row.map(x=>typeof x==='number'&&!Number.isFinite(x)?'':x).join(','))
 }
 return lines.join('\r\n')+'\r\n'
}

;
// The luminous line is the intersection of the physical plane wave with
// the plane containing the source direction and instantaneous baseline.
// Earth and constellation are enlarged, separately oriented inset models.
function stage6(canvas){
 const A=THREE,scene=new A.Scene(),camera=new A.OrthographicCamera(-1,1,.5,-.5,.1,25)
 const gpu=safeRenderer11(A,{canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 gpu.setClearColor(0x061321,1)
 camera.position.z=8
 const vec=(...x)=>new A.Vector3(...x)
 const parent=(where=scene)=>{const q=new A.Group();where.add(q);return q}
 function mesh(where,geometry,material){
    const q=new A.Mesh(geometry,material);where.add(q);return q
 }
 const unit=vec(0,1,0),flat=new A.PlaneGeometry(1,1)
 function thin(color,opacity=1){
   return new A.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})
 }
 function pbr(color,metalness=.15,roughness=.52){
   return new A.MeshStandardMaterial({color,metalness,roughness})
 }
 const cylinder=new A.CylinderGeometry(1,1,1,12)
 function rod(where,width,color,alpha=1){
    const o=mesh(where,cylinder,thin(color,alpha));o.scale.set(width,1,width)
    return o
 }
 function span(o,a,b){
    const v=b.clone().sub(a)
    o.position.copy(a).lerp(b,.5);o.scale.y=v.length()
    o.quaternion.setFromUnitVectors(unit,v.normalize())
 }
 function shader(body,uniforms={},params={}){
    return new A.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`varying vec2 st;
         void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:'varying vec2 st;\n'+body,...params})
 }
 function glow(where,tint,size,alpha){
   const o=mesh(where,flat,shader(`
      uniform vec3 tint;
      uniform float power;
      void main(){
        float r=dot(st,st);
        gl_FragColor=vec4(tint,power*(exp(-23.*r)+.65*exp(-110.*r))*(1.-smoothstep(.15,.25,r)));
      }`,{tint:{value:new A.Color(tint)},power:{value:alpha}},{blending:A.AdditiveBlending}))
   o.scale.set(size,size,1);return o
 }
 // A smooth, subtly graduated sky with deterministic star positions.
 const bg=mesh(scene,flat,shader(`
   void main(){
      float left=exp(-dot(st+vec2(.26,0.),st+vec2(.26,0.))*12.);
      float right=exp(-dot(st-vec2(.28,.04),st-vec2(.28,.04))*14.);
      vec3 c=vec3(.018,.052,.097)+left*vec3(.008,.047,.085)+right*vec3(.034,.032,.041);
      c+=vec3(.006,.014,.036)*exp(-40.*pow(abs(st.y-.23*st.x),2.));
      gl_FragColor=vec4(c,1.);
   }`,{},{transparent:false}))
 bg.position.z=-8;bg.renderOrder=-10
 let seed=123
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const sg=new A.BufferGeometry(),sp=[],sizes=[]
 for(let i=0;i<860;i++){
    sp.push(rnd()-.5,rnd()-.5,0)
    sizes.push(rnd()**5)
 }
 sg.setAttribute('position',new A.Float32BufferAttribute(sp,3))
 sg.setAttribute('size',new A.Float32BufferAttribute(sizes,1))
 const stars=new A.Points(sg,new A.ShaderMaterial({
    transparent:true,depthWrite:false,blending:A.AdditiveBlending,uniforms:{px:{value:1}},
    vertexShader:`uniform float px;attribute float size;varying float lum;
      void main(){lum=.27+size*.55;gl_PointSize=(1.03+1.48*size)*px;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float lum;
      void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.71,.84,1.,lum*(1.-smoothstep(.0,.53,r)));}`
 }))
 stars.position.z=-6;stars.renderOrder=-7;scene.add(stars)
 scene.add(new A.HemisphereLight(0xdeeaff,0x57708b,1.6))
 const sun=new A.DirectionalLight(0xffedcf,3.4);sun.position.set(-1,1,2);scene.add(sun)
 const rim=new A.DirectionalLight(0x70aaff,2.1);rim.position.set(2,-1,-2);scene.add(rim)
 const earth=parent(),ta=parent(),sphere=parent(earth),fleet=parent(ta)
 const globe=gwEarth3d(sphere,true)
 // gwEarth3d expects view and Sun directions in the original ECEF axes.
 // For this orthographic inset the sightline is constant in local coordinates.
 const ecef=(a)=>vec(a[0],a[2],-a[1])
 const view=globe.focus('both').eye.normalize()
 sphere.quaternion.setFromRotationMatrix(new A.Matrix4().lookAt(view,vec(),unit)).invert()
 sphere.traverse(q=>{
   const mat=q.material
   if(!mat?.isShaderMaterial||!mat.vertexShader.includes('toEye=cameraPosition-p.xyz;'))return
   mat.uniforms.toObserver6={value:view}
   mat.vertexShader='uniform vec3 toObserver6;\n'+mat.vertexShader.replace('toEye=cameraPosition-p.xyz;','toEye=toObserver6;')
 })
 const globeLight=glow(earth,0x308dff,1.17,.48),taLight=glow(ta,0xff9441,1.01,.087)
 globeLight.position.z=taLight.position.z=-.44
 const pin=['H1','L1'].map((id,i)=>{
   const q=parent(sphere)
   const dot=mesh(q,new A.SphereGeometry(.126,18,9),new A.MeshBasicMaterial({color:0xfff9e6}))
   const target=mesh(q,new A.RingGeometry(.238,.293,32),thin(i?0xffc279:0x88fcff,.94))
   target.quaternion.copy(sphere.quaternion).invert()
   dot.position.copy(view).multiplyScalar(.04)
   return {id,q,target}
 })
 const turn=Math.PI*2
 function guide(where,tint,radius){
   const arc=[]
   for(let i=0;i<116;i++){
      if(i%29===0)continue
      const ang=i*turn/116,a=Math.cos(ang),b=Math.sin(ang)
      const len=i%5===0?.014:.006
      arc.push(vec(a*radius,b*radius,0),vec(a*(radius+len),b*(radius+len),0))
   }
   const o=new A.LineSegments(new A.BufferGeometry().setFromPoints(arc),new A.LineBasicMaterial({color:tint,transparent:true,depthWrite:false,opacity:.44}))
   where.add(o)
   const q=mesh(where,new A.RingGeometry(radius-.009,radius-.007,160),thin(tint,.28))
   const l=mesh(where,new A.RingGeometry(radius-.01,radius-.005,140,1,.27*turn,.18*turn),thin(tint,.71))
   const h=mesh(where,l.geometry,thin(tint,.66));h.rotation.z=Math.PI
   q.position.z=l.position.z=h.position.z=o.position.z=-.292
   return (v)=>{o.material.opacity=.38+.56*v;q.material.opacity=.24+.72*v}
 }
 const glintE=guide(earth,0x77dfff,.288),glintT=guide(ta,0xffbd6c,.315)
 // A small hexagonal bus and two peer-facing telescope barrels per vehicle.
 fleet.rotation.order='ZXY';fleet.rotation.x=1.03;fleet.rotation.z=-.128
 const heads=[]
 for(let i=0;i<3;i++){
   const bus=parent(fleet)
   mesh(bus,new A.CylinderGeometry(.87,.83,.6,6),pbr(0xe7af5b,.31))
   for(const y of [-.31,.31]){
     const rim=mesh(bus,new A.CylinderGeometry(.88,.88,.049,6),pbr(0xffdf95,.35))
     rim.position.y=y
   }
   const panel=mesh(bus,new A.CylinderGeometry(.80,.80,.03,6),pbr(0x173969,.3))
   panel.position.y=.345
   const lines=[]
   for(let j=-4;j<=4;j++){
      const x=.151*j,z=.787-Math.abs(x)/Math.sqrt(3)
      lines.push(vec(x,.37,-z),vec(x,.37,z))
      const v=.135*j,a=Math.min(.675,(.787-Math.abs(v))*Math.sqrt(3))
      lines.push(vec(-a,.37,v),vec(a,.37,v))
   }
   bus.add(new A.LineSegments(new A.BufferGeometry().setFromPoints(lines),new A.LineBasicMaterial({color:0x7aa8da,transparent:true,opacity:.74})))
   const horns=[]
   for(let k=0;k<2;k++){
     const horn=parent(bus)
     for(const [y,r,len,c] of [[.77,.212,.73,0xacc5d4],[1.11,.232,.08,0xf6cf88],[1.16,.172,.026,0x1c2c40]]){
       const o=mesh(horn,new A.CylinderGeometry(r,r,len,16),pbr(c,.52))
       o.position.y=y
     }
     horns.push(horn)
   }
   const light=glow(bus,0xffbf67,4,.28);light.position.y=.40
   light.quaternion.copy(fleet.quaternion).invert()
   const beam=rod(fleet,.0024,0xffc660),haze=rod(fleet,.008,0xffb45a,.105)
   const dot=mesh(fleet,new A.SphereGeometry(.006,18,10),new A.MeshBasicMaterial({color:0xfff4ce}))
   const shine=glow(fleet,0xffcf7a,.102,.67);shine.quaternion.copy(fleet.quaternion).invert()
   heads.push({bus,horns,beam,haze,dot,shine,light})
 }
 const baseline=new A.Line(new A.BufferGeometry().setFromPoints([vec(),vec()]),
   new A.LineDashedMaterial({color:0x9cc8ee,dashSize:.022,gapSize:.015,transparent:true,depthWrite:false,opacity:.65}))
 baseline.frustumCulled=false;baseline.computeLineDistances();scene.add(baseline)
 // A stack of fading guide planes. Their separation is graphical and does
 // not encode the wavelength. Only the central bright section marks phase.
 const waves=parent()
 const sheet=mesh(waves,flat,shader(`
   uniform vec2 span6;
   float wire(float d,float pitch){
     float x=d/pitch;
     return 1.-smoothstep(.02,.95,abs(fract(x+.5)-.5)/max(.0001,fwidth(x)));
   }
   void main(){
      vec2 uv=st*span6;
      float trail=st.y+.5;
      float tt=abs(st.y);
      float feather=1.-smoothstep(.27,.5,abs(st.x));
      float a=max(wire(uv.x,.076),wire(uv.y,.076));
      float b=max(wire(uv.x,.38),wire(uv.y,.38));
      float core=exp(-abs(uv.y)*12.);
      float bands=.7*exp(-140.*abs(uv.y-.29))+.42*exp(-108.*abs(uv.y-.54));
      float glint=1.-smoothstep(.25,1.26,abs(uv.y)/max(.0001,fwidth(uv.y)));
      float mask=(1.-smoothstep(.04,.50,tt))*feather;
      vec3 c=mix(vec3(.58,.43,1.),vec3(.21,.84,1.),smoothstep(.08,.70,1.-trail));
      c=mix(c,vec3(.75,.97,1.),glint);
      float alpha=mask*(.078+core*.21+a*.18+b*.17+bands*.55+glint*.89);
      gl_FragColor=vec4(c,alpha);
   }`,{span6:{value:new A.Vector2(1,1)}},{side:A.DoubleSide,blending:A.AdditiveBlending}))
 sheet.renderOrder=3
 // Retain a faint line through occluding objects. It marks the plane's
 // intersection with the reference plane even while inside the enlarged globe.
 const ghost=mesh(waves,flat,shader(`
   void main(){
      float x=abs(st.y)/max(.0001,fwidth(st.y));
      float core=(1.-smoothstep(.25,1.36,x))*.62+.18*exp(-.34*x);
      gl_FragColor=vec4(.51,.93,1.,core*(1.-smoothstep(.27,.5,abs(st.x))));
   }`,{},{side:A.DoubleSide,depthFunc:A.GreaterDepth,blending:A.AdditiveBlending}))
 ghost.renderOrder=4
 const arrows=parent()
 const flow=[-1,0,1].map(j=>{
   const g=parent(arrows),size=j===0?1:.7
   const stem=rod(g,.0032*size,0xbff9ff)
   span(stem,vec(0,0,-.135*size),vec(0,0,.09*size))
   const cone=mesh(g,new A.ConeGeometry(.018*size,.055*size,16),thin(0xdeffff))
   cone.rotation.x=Math.PI/2;cone.position.z=.114*size
   return {g,j,stem,cone}
 })
 let W=0,H=0,dpr=0
 function draw(B,sky,g,phase,now){
   const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(window.devicePixelRatio||1,2)
   if(!(w>0&&h>0))return
   const a=w/h
   if(w!==W||h!==H||ratio!==dpr){
     W=w;H=h;dpr=ratio;gpu.setPixelRatio(dpr);gpu.setSize(w,h,false)
     camera.left=-a/2;camera.right=a/2;camera.updateProjectionMatrix()
     bg.scale.set(a,1,1);stars.scale.set(a,1,1)
     stars.material.uniforms.px.value=dpr*Math.min(1,Math.sqrt(w/720))
   }
   const ok=Number.isFinite(now)&&Number.isFinite(phase)&&now>=B.minT&&now<=B.maxT
   const rE=ok?B.earthAt(now):B.earth,rT=ok?B.position(now):B.center
   const axis=rT.clone().sub(rE),distance=axis.length(),dx=.29*a
   const mu=Math.min(1,Math.max(-1,-B.n.dot(axis)/distance)),sine=Math.sqrt(1-mu*mu)
   // Small oblique viewing tilt keeps the wavefront visible for parallel and
   // perpendicular propagation. Both signs retain the correct arrival order.
   const alpha=.31*mu,beta=.32,ca=Math.cos(alpha),sa=Math.sin(alpha)
   const U=vec(ca,0,sa),V=vec(-sa*Math.sin(beta),-Math.cos(beta),ca*Math.sin(beta))
   const k=U.clone().multiplyScalar(mu).addScaledVector(V,sine)
   const along=U.clone().multiplyScalar(sine).addScaledVector(V,-mu)
   const across=k.clone().cross(along)
   const M=vec(0,.02,0),L=dx/ca,scale=2*L*299792458/distance
   earth.position.copy(M).addScaledVector(U,-L);ta.position.copy(M).addScaledVector(U,L)
   const size=Math.min(1,a*.577)
   earth.scale.setScalar(size);ta.scale.setScalar(size)
   sphere.scale.setScalar(.238/5.8)
   globe.update(sky)
   for(const {id,q,target} of pin){
      q.position.copy(ecef(sky.sites[id].xyz)).multiplyScalar(5.8/6378137).addScaledVector(view,.067)
      target.scale.setScalar(sky.selected===id?1.30:.94)
   }
   const ds=ok?now-phase+B.n.dot(rE.clone().sub(B.earth))/299792458:0
   const shift=ds*scale-L*mu
   const ds2=ds*scale-2*L*mu
   glintE(ok?Math.exp(-Math.abs(ds*scale)*28):0)
   glintT(ok?Math.exp(-Math.abs(ds2)*28):0)
   waves.visible=ok
   waves.quaternion.setFromRotationMatrix(new A.Matrix4().makeBasis(along,across,k))
   waves.position.copy(M).addScaledVector(k,shift)
   sheet.scale.set(Math.max(2.4,a*1.92),1.73,1)
   sheet.material.uniforms.span6.value.set(sheet.scale.x,sheet.scale.y)
   ghost.scale.copy(sheet.scale)
   arrows.quaternion.copy(waves.quaternion)
   arrows.position.copy(M).addScaledVector(k,ok?Math.min(.135,Math.max(-.135,shift))+.072:0)
   for(const {j,g,stem,cone} of flow){
     g.position.x=j*.192*size
     g.scale.setScalar(size)
     stem.material.opacity=cone.material.opacity=j===0?.98:.52
   }
   for(const [i,z] of [earth,ta].entries()){
     const pt=z.position.clone().addScaledVector(U,(i===0?.31:-.34)*size)
     baseline.geometry.attributes.position.setXYZ(i,pt.x,pt.y,pt.z)
   }
   const attrs=baseline.geometry.attributes
   attrs.position.needsUpdate=true
   attrs.lineDistance.setX(1,Math.max(0,2*L-.65*size));attrs.lineDistance.needsUpdate=true
   const pos=g.p.map((p,i)=>{
     const current=ok?g.loc(B.position(now,i).sub(rT)):p.clone()
     return current.multiplyScalar(.252*3.6/6.23538e9)
   })
   for(let i=0;i<3;i++){
     const {bus,horns,beam,haze,dot,shine,light}=heads[i]
     const other=(i+1)%3,sel=(i===g.tx&&other===g.rx)||(i===g.rx&&other===g.tx)
     bus.position.copy(pos[i]);bus.scale.setScalar(.054)
     light.material.uniforms.power.value=i===g.rx?.54:.20
     let h=0
     for(let j=0;j<3;j++)if(i!==j)horns[h++].quaternion.setFromUnitVectors(unit,pos[j].clone().sub(pos[i]).normalize())
     const direction=pos[other].clone().sub(pos[i]).normalize()
     const x=pos[i].clone().addScaledVector(direction,.06),y=pos[other].clone().addScaledVector(direction,-.06)
     span(beam,x,y);span(haze,x,y)
     beam.material.color.setHex(sel?0xffe69c:0xffba5e)
     beam.material.opacity=sel?1:.77
     // Optical dots are flow markers, independent of the plane-wave trigger.
     const t=ok?now:Number.isFinite(phase)?phase:0,u=t/(g.edges[i].len/299792458),f=u-Math.floor(u)
     dot.position.lerpVectors(x,y,sel&&i===g.rx?1-f:f)
     shine.position.copy(dot.position)
     dot.scale.setScalar(sel?1.25:.61)
     shine.material.uniforms.power.value=sel?.9:.31
   }
   gpu.render(scene,camera)
   return {mu,scale,offset:shift,earthOffset:ds*scale,taijiOffset:ds2}
 }
 function dispose(){
   const seen=new Set()
   scene.traverse(q=>{
     for(const o of [q.geometry,q.material]){
       if(o&&!seen.has(o)){o.dispose();seen.add(o)}
     }
   })
   gpu.dispose()
 }
 return {draw,dispose}
}

;
function jointPanel6(getEvent,refreshEvent,leave,stopCamera){
 const j=k=>$('j-'+k),out=(k,t)=>write('j-'+k,t)
 const S=sync6,canvas=j('lines')
 const val=(v,p=3)=>Number.isFinite(v)?v.toFixed(p):'—'
 const sec=(v,p=5)=>Number.isFinite(v)?v.toFixed(p)+' s':'轨道窗外'
 const num=v=>Number.isFinite(v)?sci(v):'窗外'
 const sig=(a,k,unit)=>Number.isFinite(a)?signed(a,k)+unit:'—'
 let run=false,flying=false,busy=true,extra=0,stage,chart,chartEvent,chartKey,ro
 const halt=()=>{run=flying=false;busy=true}
 const resize=()=>{chart=null;busy=true;extra=4}
 function show(yes){
   S.joint=yes
   $('r').classList.toggle('joint6',yes)
   $('j').hidden=!yes
   $('r-joint').classList.toggle('on',yes)
   $('r').classList.remove('scopeOpen')
   halt()
   if(!yes)return
   stopCamera()
   if(s.frame!=='sky'||!S.advanced){s.frame='sky';S.advanced=true;refreshEvent()}
   all('[data-tour]').forEach(b=>b.classList.remove('on'))
   if(!stage){
     stage=stage6(j('stage'))
     ro=new ResizeObserver(resize);ro.observe(j('stage'));ro.observe(canvas)
   }
   $('j').scrollTop=0;resize();extra=24
 }
 function change(k,v){
   halt()
   if(k==='kind'){
     if(s.kind===v)return
     Object.assign(s,{kind:v,useBg:false,distFactor:1,focused:false})
     m=sourceModel();s.sec=imr()?m.tPeak-.048:.185*m.duration
   }else if(k==='pair'){s.rev=!!(v%2);s.pair=Math.floor(v/2)}
   else if(k==='day')setRelativeDay(v)
   else s[k]=v
   refreshEvent()
 }
 j('source').innerHTML=$('kind').innerHTML
 j('pair').innerHTML=links.directions.map(([a,b],i)=>'<option value="'+i+'">'+(a+1)+' → '+(b+1)+'</option>').join('')
 j('source').onchange=e=>change('kind',e.target.value)
 j('site').onchange=e=>change('site',e.target.value)
 j('pair').onchange=e=>change('pair',+e.target.value)
 j('rate').onchange=e=>{S.speed=+e.target.value}
 j('channel').onchange=e=>{S.channel=e.target.value;busy=true}
 for(const k of ['ra','dec','psi','inc','day'])j(k).oninput=e=>change(k,+e.target.value)
 j('flip').onclick=()=>{s.dec=-s.dec;change('ra',(s.ra+180)%360)}
 // Recompute the angle at Earth reception, including the n-dependence of
 // that time. Keep a full precision direction for the transverse null.
 function aim(parallel){
   halt()
   const ec=earth3data.ec,inv=ec[0].flatMap((_,i)=>ec.map(row=>row[i]))
   const seed=getEvent().B.n
   for(let iter=0;iter<5;iter++){
     const B=baseline6(skySnapshot(),g.day),t=B.earthAlign(s.sec)
     if(!Number.isFinite(t))break
     const a=B.position(t).sub(B.earthAt(t)).normalize()
     let n=parallel?a.clone().negate():seed.clone().addScaledVector(a,-a.dot(seed))
     if(n.lengthSq()<1e-12)n=(Math.abs(a.z)<.9?V(0,0,1):V(1,0,0)).cross(a)
     const dir=viaRows(inv,n.normalize()).normalize()
     s.ra=(Math.atan2(dir.y,dir.x)*180/Math.PI+360)%360
     s.dec=Math.asin(clamp(dir.z,-1,1))*180/Math.PI
   }
   S.aligned=false;S.fraction=0;refreshEvent()
 }
 j('max').onclick=()=>aim(true)
 j('null').onclick=()=>aim(false)
 j('reset').onclick=()=>{
   halt()
   Object.assign(s,{frame:'sky',ra:25,dec:15,psi:20,inc:45,day:120.75,site:'H1',pair:0,rev:false,
     distFactor:1,kind:'dwd',useBg:false,focused:false,field:true,gain:.75})
   Object.assign(S,{advanced:true,aligned:false,fraction:0,channel:'y',speed:1})
   m=sourceModel();s.sec=.185*m.duration;refreshEvent()
 }
 function seek(t){halt();s.sec=clamp(t,0,m.duration)}
 j('time').oninput=e=>seek(m.duration*Number(e.target.value)/1e6)
 j('peak').onclick=()=>seek(imr()?m.tPeak:m.duration/2)
 j('play').onclick=()=>{if(s.sec>=m.duration)s.sec=0;flying=false;run=!run;busy=true}
 function probe(e){
   const box=canvas.getBoundingClientRect()
   seek(m.duration*(e.clientX-box.left)/box.width)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);probe(e)}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))probe(e)}
 function fraction(x){halt();S.aligned=false;S.fraction=x}
 j('atE').onclick=()=>fraction(0)
 j('atT').onclick=()=>fraction(1)
 j('fraction').oninput=e=>fraction(+e.target.value/1e4)
 j('together').onclick=()=>fraction(S.fraction)
 j('align').onclick=()=>{halt();S.aligned=true}
 j('sweep').onclick=()=>{
   if(flying){halt();return}
   const {lag}=getEvent().clocks(s.sec)
   if(!Number.isFinite(lag))return
   if(S.aligned||S.fraction===(lag>0?1:0))S.fraction=lag>0?0:1
   S.aligned=false;run=false;flying=true;busy=true
 }
 j('mirror').onclick=()=>leave('ground',4)
 j('bench').onclick=()=>leave('space',3)
 j('help').onclick=()=>{halt();$('modal').showModal();$('modal').scrollTop=0}
 function plot(E){
   const W=canvas.clientWidth*2,H=canvas.clientHeight*2
   if(!W||!H)return
   const id=[S.aligned,S.fraction,S.channel,W,H].join('/')
   if(!chart||chartEvent!==E||chartKey!==id){
     const steps=W>970?4:2,unit=m.duration>=3600?'h':m.duration<1?'ms':'s'
     const mul=unit==='h'?1/3600:unit==='ms'?1e3:1
     const labels=Array.from({length:steps+1},(_,i)=>'<span>'+(i===0?'u = 0':(+(m.duration*i/steps*mul).toPrecision(4)))+' '+unit+'</span>').join('')
     if(j('axis').innerHTML!==labels)j('axis').innerHTML=labels
     chart=document.createElement('canvas');chart.width=canvas.width=W;chart.height=canvas.height=H
     chartEvent=E;chartKey=id
     const c=chart.getContext('2d')
     c.fillStyle='#081a2b';c.fillRect(0,0,W,H)
     c.strokeStyle='#1c344a';c.lineWidth=1.4;c.beginPath()
     for(let i=0;i<3;i++){const y=(i+.5)*H/3;c.moveTo(0,y);c.lineTo(W,y)}
     for(let i=0;i<=8;i++){c.moveTo(i*W/8,0);c.lineTo(i*W/8,H)}c.stroke()
     const N=Math.max(imr()?1280:420,Math.min(W,1440)),data=[[],[],[],[],[]]
     for(let i=0;i<=N;i++){
       const v=E.sample(m.duration*(i/N),false)
       data[0].push(v.earthWave.valid?v.earthWave.plus:NaN)
       data[1].push(v.spaceWave.valid?v.spaceWave.plus:NaN)
       data[2].push(v.H1);data[3].push(v.L1);data[4].push(v[S.channel])
     }
     function line(a,row,norm,color,dash){
       let on=false
       c.beginPath();c.strokeStyle=color;c.lineWidth=2.3;c.setLineDash(dash?[7,5]:[])
       a.forEach((v,i)=>{
         if(!Number.isFinite(v)){on=false;return}
         const x=i/N*W,y=H*(row+.5-.415*v/norm)/3
         if(!on)c.moveTo(x,y);else c.lineTo(x,y)
         on=true
       })
       c.stroke()
     }
     const amp=(...a)=>Math.max(1e-45,...a.flat().filter(Number.isFinite).map(Math.abs))
     const h=amp(data[0],data[1]),d=amp(data[2],data[3])
     line(data[0],0,h,'#79ebff',false);line(data[1],0,h,'#ffc375',true)
     line(data[2],1,d,'#79ebff',false);line(data[3],1,d,'#84aaff',true)
     line(data[4],2,amp(data[4]),'#d5abff',false)
     for(let row=0;row<3;row++){
       if((row===2?[data[4]]:data.slice(row*2,row*2+2)).some(a=>a.some(Number.isFinite)))continue
       c.font='23px -apple-system, sans-serif';c.fillStyle='#95abc1';c.textAlign='center'
       c.fillText(row===2&&!E.sp?'此高频源仅演示地空到时':'无有效样本',W/2,(row+.5)*H/3+7,W*.95)
     }
   }
   const ctx=canvas.getContext('2d')
   ctx.drawImage(chart,0,0);ctx.fillStyle='#eefaff';ctx.fillRect(clamp(W*s.sec/m.duration-1,0,W-2),0,2,H)
 }
 function hud(E,v){
   const {c,det,space:d}=v,B=E.B
   const idx=2*s.pair+Number(s.rev),ok=Number.isFinite(c.lag)
   const late=Math.abs(c.lag)<5e-7?'近同时到达 ':c.lag>0?'太极晚到 ':c.lag<0?'太极早到 ':'同时到达 '
   out('arrival',ok?late+Math.abs(c.lag).toFixed(3)+' s':'到时超出轨道表')
   out('km','基线 '+(B.distance/1e3).toLocaleString('en-US',{maximumFractionDigits:0})+' km')
   out('light','基线光时 '+sec(B.light,3))
   const a=Number.isFinite(c.e)?B.position(c.e).sub(B.earthAt(c.e)):B.base.clone()
   const angle=Math.acos(clamp(-a.normalize().dot(B.n),-1,1))*180/Math.PI
   out('angle','波向与基线 '+angle.toFixed(2)+'°')
   j('null').disabled=j('max').disabled=!Number.isFinite(c.e)
   const stamp=(el,t)=>{el.lastChild.textContent=sec(t,4)}
   stamp(j('atE'),c.e);stamp(j('atT'),c.t)
   j('fraction').value=S.fraction*1e4;j('fraction').disabled=!ok
   j('align').classList.toggle('on',S.aligned);j('together').classList.toggle('on',!S.aligned)
   out('sweep',flying?'暂停传播':'演示传播')
   j('sweep').disabled=!ok||Math.abs(c.lag)<5e-7
   out('plane',S.aligned?'分别取两地到时':Number.isFinite(c.now)?'共同接收时刻 '+sec(c.now,4):'轨道窗外')
   out('explain',S.aligned?'两地按同一波面对齐 · 逐行归一':'同一接收时刻 · 逐行归一')
   out('play',run?'暂停事件':s.sec>=m.duration?'重播事件':'播放事件')
   out('peak',imr()?'到峰值':'到中点')
   out('sec','u '+sec(s.sec,imr()?5:3));j('time').value=s.sec/m.duration*1e6
   out('he',v.earthWave.valid?num(v.earthWave.plus):'窗外');out('ht',v.spaceWave.valid?num(v.spaceWave.plus):'窗外')
   out('h1',num(v.H1));out('l1',num(v.L1));out('yx',E.sp?num(v[S.channel]):'不适用')
   j('source').value=s.kind;j('site').value=s.site;j('pair').value=idx
   j('channel').value=S.channel;j('channel').disabled=!E.sp;j('rate').value=S.speed
   for(const k of ['ra','dec','psi','inc','day']){
     const x=k==='day'?g.day:s[k];j(k).value=x;out(k+'V',k==='day'?x.toFixed(2):+x.toFixed(2)+'°')
   }
   out('utc',iso().slice(0,16).replace('T',' ')+' UTC')
   out('mass',mass(m.m1)+(m.m2?' + '+mass(m.m2):'')+' M☉ · '+(m.D<.1?+(m.D*1e3).toPrecision(3)+' kpc':+m.D.toPrecision(4)+' Mpc'))
   out('freq',v.h.frequencyValid===false?'低于阈值':fmtF(v.h.f))
   out('length',det.arm.Lx.toFixed(3)+' / '+det.arm.Ly.toFixed(3)+' m')
   out('siteLag',Number.isFinite(c.a)?sig(v.lag*1e3,4,' ms'):'窗外')
   out('dx',det.valid?num(det.dx)+' m':'窗外')
   out('correction',num(det.darm-det.lw))
   out('gNote',E.sp?'毫赫兹仅作几何对照':'往返 '+val(det.arm.rtX*1e6,3)+' μs')
   out('delay',sec(d.light,7))
   for(const k of ['y','X','X2'])out(k,E.sp?num(v[k]):'不适用')
   out('sNote',E.sp?'X 与 X₂ 以 1 号星为顶点':'高频仅演示到时')
   if(j('details').open){
     const arr=[['原点静态时差',sec(B.staticLag,6)],['原点运动时差',sec(B.lag,6)],['当前地心自变量',sec(c.eg,6)],['当前质心自变量',sec(c.sc,6)],
      ...v.arrival.map((t,i)=>[(i+1)+' 号星到时',sec(t,6)]),
      ['发射端自变量',sec(d.te,6)],['接收端自变量',sec(d.tr,6)],['光时变化率',num(d.rate)],
      ['一代路径时间差',Number.isFinite(d.d1)?num(d.d1)+' s':'—'],['二代路径时间差',Number.isFinite(d.d2)?num(d.d2)+' s':'—']]
     j('table').innerHTML=arr.map(([k,t])=>'<div class="j-line">'+k+'<b>'+t+'</b></div>').join('')
   }
 }
 j('details').ontoggle=()=>{busy=true}
 function tick(dt){
   if(run){s.sec=Math.min(m.duration,s.sec+dt*S.speed*m.duration/24);if(s.sec>=m.duration)run=false;busy=true}
   const E=getEvent()
   if(flying){
     const d=E.clocks(s.sec).lag>0?1:-1
     S.fraction=clamp(S.fraction+d*dt*S.speed/6,0,1)
     if(S.fraction===(d>0?1:0))flying=false
     busy=true
   }
   if(!busy&&extra<=0)return
   extra--;busy=false
   const v=E.at(s.sec)
   stage.draw(E.B,v.sk,v.orbit,s.sec,v.c.now)
   hud(E,v);plot(E)
 }
 return {tick,resize,show,halt,playing:()=>run||flying}
}

;
// Resonant lossless Fabry–Pérot arms, read at the input mirrors.
// x,y are SINGLE round-trip fractional length responses at reception.
// The finite-arm GW propagation is already included by groundTwin6.
const ground7=(()=>{
 const pi=Math.PI,c=299792458,lambda=1064e-9,mass=40,photon=6.62607015e-34*c/lambda
 const filters=new Map(),N=12
 const denom=Array.from({length:N+1},(_,n)=>Array.from({length:n},(_,i)=>{
   let z=1
   for(let j=0;j<n;j++)if(i!==j)z*=i-j
   return 1/z
 }))
 // Aggregate geometric echoes into one FIR on the receiver's time grid.
 // A separate correction covers only the first N samples of each valid run.
 function makeFilter(r,delay){
   const key=r+'/'+delay
   if(filters.has(key))return filters.get(key)
   const nEcho=Math.ceil(Math.log(1e-14)/Math.log(r))
   const size=Math.ceil((nEcho-1)*delay)+N
   const kernel=new Float64Array(size),left=new Float64Array(size*N)
   const w=new Float64Array(N),v=new Float64Array(N)
   function weights(out,u,n,scale){
     let a=scale,b=1
     for(let i=0;i<n;i++){out[i]=a*denom[n][i];a*=u-i}
     for(let i=n-1;i>=0;i--){out[i]*=b;b*=u-i}
   }
   for(let k=0,scale=1-r;k<nEcho;k++,scale*=r){
     const lag=k*delay,base=Math.max(0,Math.floor(lag)-N/2+1)
     weights(w,lag-base,N,scale)
     for(let j=0;j<N;j++)kernel[base+j]+=w[j]
     // m is elapsed samples since the first valid point. If the usual
     // stencil extends before that point, replace just this echo's taps.
     for(let m=base;m<base+N-1;m++){
       const row=m*N
       for(let j=0;j<=m-base;j++)left[row+m-base-j]-=w[j]
       if(lag>m)continue
       const n=Math.min(N,m+1)
       weights(v,m-lag,n,scale)
       for(let j=0;j<n;j++)left[row+j]+=v[j]
     }
   }
   function filter(source){
     const out=new Float64Array(source.length)
     let start=0
     for(let i=0;i<source.length;i++){
       if(!Number.isFinite(source[i])){out[i]=NaN;start=i+1;continue}
       const m=i-start,end=Math.min(m+1,size)
       let h=0
       for(let j=0;j<end;j++)h+=kernel[j]*source[i-j]
       if(m<size)for(let j=0;j<Math.min(m+1,N);j++)h+=left[m*N+j]*source[start+j]
       out[i]=h
     }
     return out
   }
   if(filters.size>=4)filters.delete(filters.keys().next().value)
   filters.set(key,filter)
   return filter
 }
 return function ground7({x,y,Lx,Ly,dt,site},{finesse=450,power=2600}={}){
   if(![Lx,Ly,dt,finesse,power].every(z=>Number.isFinite(z)&&z>0)||finesse<2||finesse>1000||
      x.length!==y.length||Math.max(Lx,Ly)*2/(c*dt)>8)
      throw new RangeError('请检查臂长、采样、功率和精细度')
   const mean=(Lx+Ly)/2,tx=2*Lx/c,ty=2*Ly/c
   // Half-power Airy linewidth. r is a field factor per round trip.
   const logLoss=2*Math.asinh(Math.sin(pi/(2*finesse))),r=Math.exp(-logLoss)
   const boost=(1+r)/(1-r),gainPerM=4*pi/lambda*boost,gain=gainPerM*mean
   const storage=2*mean/(c*logLoss),pole=1/(2*pi*storage)
   const hx=makeFilter(r,tx/dt)(x),hy=makeFilter(r,ty/dt)(y)
   const h=new Float64Array(x.length),phase=new Float64Array(x.length)
   for(let i=0;i<x.length;i++){
     h[i]=(Lx*hx[i]-Ly*hy[i])/mean
     phase[i]=gain*h[i]
   }
   // C = (1-r)/(1-r*exp(-i*w*roundTrip)). For a normally incident +
   // polarization, the GW arm factor adds exp(-iz)*sinc(z), z=w*L/c.
   function arm(f,rt){
     const z=pi*f*rt,s=Math.sin(z),q=Math.cos(z)
     const a=1-r+2*r*s*s,b=2*r*s*q,d=(1-r)/(a*a+b*b)
     const sinc=z===0?1:s/z
     return {re:d*(a*q-b*s)*sinc,im:-d*(b*q+a*s)*sinc,p2:(1-r)*d}
   }
   function spectrum(f){
     if(!Number.isFinite(f)||f<0)throw new RangeError('需要非负频率')
     const X=arm(f,tx),Y=arm(f,ty)
     const response=.5*gainPerM*Math.hypot(Lx*X.re+Ly*Y.re,Lx*X.im+Ly*Y.im)
     // All four one-sided amplitude spectra are at the phase output.
     // Thermal and seismic spectra are illustrative differential displacements.
     const shot=Math.sqrt(photon/power)
     const radiation=gainPerM*Math.hypot(X.p2,Y.p2)*
       (4*boost*Math.sqrt(2*photon*power)/(c*mass*(2*pi*f)**2))
     const displacement=gainPerM*Math.sqrt(.5*(X.p2+Y.p2))
     const thermal=displacement*1.2e-20*Math.sqrt(100/f)
     const seismic=displacement*1e-18*(10/f)**6
     const total=Math.hypot(shot,radiation,thermal,seismic)
     return {shot,radiation,thermal,seismic,total,response,strain:total/response}
   }
   return {phase,h,hx,hy,gain,boost,r,pole,storage,circulating:power*boost,lambda,spectrum}
 }
})()

;