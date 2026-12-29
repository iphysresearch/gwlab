// DFT conventions: X[k] = sum x[j] exp(-2 pi i j k / N), inverse divided by N.
function fft7(re,im,inverse=false){
 const n=re.length
 if(!n||n!==im.length||(n&(n-1)))throw RangeError('FFT 需要两个等长的 2 的幂次序列')
 for(let i=1,j=0;i<n;i++){
   let bit=n>>1
   while(j&bit){j^=bit;bit>>=1}
   j^=bit
   if(i<j){
     const x=re[j],y=im[j]
     re[j]=re[i];im[j]=im[i];re[i]=x;im[i]=y
   }
 }
 for(let m=2;m<=n;m*=2){
   const step=(inverse?2:-2)*Math.PI/m
   for(let k=0;k<m/2;k++){
     const c=Math.cos(step*k),s=Math.sin(step*k)
     for(let a=k;a<n;a+=m){
       const b=a+m/2,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c
       re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y
     }
   }
 }
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
// Counter-mixed independent seeds, reproducible even when a channel is toggled.
function random7(seed,key){
 let a=0x811c9dc5
 for(const c of key+'#'+seed)a=Math.imul(a^c.charCodeAt(0),0x1000193)
 return ()=>{
   a=(a+0x6d2b79f5)|0
   let z=Math.imul(a^a>>>15,a|1)
   z^=z+Math.imul(z^z>>>7,z|61)
   return (((z^z>>>14)>>>0)+.5)/4294967296
 }
}
// Real Gaussian series with target one-sided PSD=A^2. Omit DC & Nyquist.
function gaussian7(n,dt,seed,stream,asd){
 const re=new Float64Array(n),im=new Float64Array(n),rand=random7(seed,stream)
 const sigma=.5*Math.sqrt(n/dt)
 for(let k=1;k<n/2;k++){
   const r=sigma*asd[k]*Math.sqrt(-2*Math.log(rand())),p=2*Math.PI*rand()
   re[n-k]=re[k]=r*Math.cos(p)
   im[k]=r*Math.sin(p);im[n-k]=-im[k]
 }
 fft7(re,im,true)
 return re
}
// Finite-window, single-channel template norm. Taper only the signal to
// suppress artificial contributions from truncation, no claim of detection.
function norm7(phase,dt,asd){
 const n=phase.length,re=new Float64Array(n),im=new Float64Array(n)
 let count=0
 for(let i=0;i<n;){
   if(!Number.isFinite(phase[i])){i++;continue}
   const a=i
   while(i<n&&Number.isFinite(phase[i]))i++
   count+=i-a
   const length=Math.max(1,Math.ceil((i-a)*.025))
   for(let j=a;j<i;j++){
     const t=Math.min(j-a,i-1-j,length)/length
     re[j]=phase[j]*.5*(1-Math.cos(Math.PI*t))
   }
 }
 fft7(re,im)
 const perBin=new Float64Array(n/2)
 let sum=0,bins=0
 for(let k=1;k<n/2;k++)if(asd[k]>0&&Number.isFinite(asd[k])){
   sum+=perBin[k]=4*dt/n*(re[k]**2+im[k]**2)/asd[k]**2
   bins++
 }
 return {rho:count>=8&&bins?Math.sqrt(sum):NaN,perBin,count,bins}
}

;
// One-way, test-mass-referenced beat phase in radians. Read space.md for
// phase sign, removed DC, noise assumptions and the reference h response.
function space7({y,light,dt,tx,rx},{acc=3,oms=8}={}){
  const c=299792458,lambda=1064e-9,k=2*Math.PI/lambda,w0=k*c
  const n=y.length,fine=Number.isFinite
  if(!(dt>0&&fine(dt))||light.length!==n)throw RangeError('太极相位采样时间或长度无效')
  if(tx===rx||![tx,rx].every(i=>Number.isInteger(i)&&i>=0&&i<3))throw RangeError('太极单向链路编号无效')
  if(![acc,oms].every(v=>fine(v)&&v>=0))throw RangeError('太极噪声幅度无效')
  const blank=()=>new Float64Array(n).fill(NaN),phase=blank(),dx=blank()
  const valid=i=>fine(y[i])&&fine(light[i])&&light[i]>0
  // Quadrature of the interpolating polynomial on [j,j+1]. Up to eight
  // local samples, one-sided stencils at the first and last intervals.
  const rules=new Map()
  function rule(count,j){
    const key=count*8+j
    if(!rules.has(key)){
      const w=new Float64Array(count)
      for(const [z,weight] of [[.8611363115940526,.17392742256872693],[.3399810435848563,.32607257743127307]]){
        for(const p of [j+.5-.5*z,j+.5+.5*z])for(let a=0;a<count;a++){
          let v=weight
          for(let b=0;b<count;b++)if(a!==b)v*=(p-b)/(a-b)
          w[a]+=v
        }
      }
      rules.set(key,w)
    }
    return rules.get(key)
  }
  let tau=0,used=0
  for(let start=0;start<n;){
    if(!valid(start)){start++;continue}
    let end=start+1
    while(end<n&&valid(end))end++
    const count=Math.min(8,end-start)
    if(count<2){start=end;continue}
    let sum=0,carry=0,mean=0
    phase[start]=0
    for(let i=start;i<end-1;i++){
      const base=Math.min(Math.max(start,i-3),end-count),w=rule(count,i-base)
      let area=0
      for(let j=0;j<count;j++)area+=w[j]*y[base+j]
      const delta=area*dt*w0-carry,next=sum+delta
      carry=(next-sum)-delta
      phase[i+1]=sum=next
      mean+=next
    }
    // Frequency cannot fix the arbitrary integration constant. Never join
    // two disconnected waveform/orbit segments or extend the signal.
    mean/=end-start
    for(let i=start;i<end;i++){
      phase[i]-=mean
      dx[i]=-phase[i]/k
      tau+=(light[i]-tau)/(++used)
    }
    start=end
  }
  if(!used)tau=NaN

  // One-sided phase ASD. The independent end masses both contribute.
  // The gain refers to a transverse, plus-aligned reference GW, not TDI.
  function asd(f){
    const z=Math.PI*f*tau
    const sinc=z===0?1:Math.sin(z)/z
    const gain=Math.abs(w0*tau*sinc/2)
    if(f===0)return {tm:0,oms:0,total:0,gain,strain:NaN}
    if(!fine(f)||f<0)throw RangeError('太极噪声谱只定义在非负频率')
    const single=acc*1e-15*Math.hypot(1,.0004/f)*Math.hypot(1,(f/.008)**2)/(2*Math.PI*f)**2
    const tm=Math.SQRT2*k*single,opt=k*oms*1e-12*Math.hypot(1,(.002/f)**2)
    const total=Math.hypot(tm,opt)
    return {tm,oms:opt,total,gain,strain:Math.abs(sinc)>1e-14?total/gain:NaN}
  }

  // Only the synthesized, periodic noise stream is continued at the edge.
  // Shift by the mean time in Fourier space, then evaluate its derivatives
  // at the per-sample residual delay. Equal-shift and integer cases included.
  function delayed(x){
    const out=new Float64Array(n)
    let max=0
    for(let i=0;i<n;i++)if(fine(phase[i]))max=Math.max(max,Math.abs((tau-light[i])/dt))
    if((n&(n-1))===0&&max<=.1){
      const re=Float64Array.from(x),im=new Float64Array(n)
      fft7(re,im)
      const omega=new Float64Array(n),vr=new Float64Array(n),vi=new Float64Array(n)
      for(let j=0;j<n;j++){
        const w=omega[j]=2*Math.PI*(j<=n/2?j:j-n)/n
        const a=-w*tau/dt,co=Math.cos(a),si=Math.sin(a),r=re[j]
        re[j]=r*co-im[j]*si
        im[j]=r*si+im[j]*co
      }
      const power=new Float64Array(n).fill(1)
      let bound=1
      for(let p=0;bound>2e-16;p++){
        vr.set(re);vi.set(im);fft7(vr,vi,true)
        for(let j=0;j<n;j++){
          out[j]+=vr[j]*power[j]
          power[j]*=(tau-light[j])/dt
          const factor=omega[j]/(p+1),r=re[j]
          re[j]=-im[j]*factor
          im[j]=r*factor
        }
        bound*=Math.PI*max/(p+1)
      }
    }else{
      // Exact periodic cardinal interpolant for irregular verification
      // records. The even-length Nyquist coefficient is split symmetrically.
      for(let i=0;i<n;i++)if(fine(phase[i])){
        const sample=i-light[i]/dt
        let v=0
        for(let j=0;j<n;j++){
          const u=sample-j-n*Math.round((sample-j)/n)
          const a=Math.PI*u
          if(Math.abs(u)<1e-13){v=x[j];break}
          v+=x[j]*Math.sin(a)/(n*((n%2)?Math.sin(a/n):Math.tan(a/n)))
        }
        out[i]=v
      }
    }
    return out
  }
  function mix(txRad,rxRad,omsRad){
    if(![txRad,rxRad,omsRad].every(a=>a.length===n))throw RangeError('太极噪声序列长度无效')
    const emit=blank(),recv=blank(),opt=blank(),noise=blank(),read=blank()
    if(used){
      const txDelayed=delayed(txRad)
      for(let i=0;i<n;i++)if(fine(phase[i])){
        emit[i]=txDelayed[i]/k
        recv[i]=rxRad[i]/k
        opt[i]=omsRad[i]
        noise[i]=txDelayed[i]-rxRad[i]+omsRad[i]
        read[i]=phase[i]+noise[i]
      }
    }
    return {emit,recv,opt,noise,read}
  }
  return {phase,dx,lambda,k,tau,asd,mix}
}

;
// Independent of the renderer. No orbit integration or animation clock.
// Display coordinates on the slice are (x,z) = (r cos a, -r sin a).
function sourcePose7(model,h,u,kind,inc,psi){
  const turn=2*Math.PI,spin=kind==='cw',imr=kind==='imr'
  const alpha=psi*Math.PI/180, theta=(.5*h.phase+alpha)%turn
  const q=model.m2/model.m1,sep=spin?0:h.sep
  const x=sep*Math.cos(theta)/(1+q),z=-sep*Math.sin(theta)/(1+q)
  const p=Math.max(0,Math.min(1,((h.dtPeak??-1)+.005)/.005))
  const merged=imr?p*p*(3-2*p):0
  const radii=spin?[1.33,0]:kind==='dwd'?[.86,.86*q**(-1/3)]:
    kind==='bns'?[.84,.82]:[.94+.39*merged,.94*q+(1.33-.94*q)*merged]
  const delayPerUnit=imr?.00375:.212/model.f0
  // Express the wave in the transverse basis rotated by psi, including
  // the inclination already present in model.at. The delayed signal is
  // unknown, not zero, before the start of the finite record.
  const c=Math.cos(2*alpha),s=Math.sin(2*alpha)
  function tidal(r){
    const t=u-r*delayPerUnit
    if(!model.fixed&&(t<0||t>model.duration))return null
    const w=r?model.at(t):h
    return {t,xx:c*w.plus-s*w.cross,xy:s*w.plus+c*w.cross}
  }
  const haloAngle=imr&&h.dtPeak>0?(.5*model.at(model.tPeak).phase+alpha)%turn:theta
  return {theta,haloAngle,sep,merged,spin,radii,positions:[[q*x,q*z],[-x,-z]],
    weights:[1/(1+q),q/(1+q)],tidal,delayPerUnit,inc}
}

function createSource7(container){
  const A=THREE,scene=new A.Scene(),camera=new A.PerspectiveCamera(34,1,.1,130)
  const gpu=safeRenderer11(A,{antialias:true,alpha:false,powerPreference:'low-power'})
  const canvas=gpu.domElement
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab'
  canvas.setAttribute('aria-label','三维波源与迟滞四极场，拖动旋转，滚轮缩放，双击复位')
  container.appendChild(canvas)
  gpu.setClearColor(0x050e19)
  const V3=(...p)=>new A.Vector3(...p),U=value=>({value})
  const tau=2*Math.PI,cl=(x,a,b)=>Math.max(a,Math.min(x,b))
  const glow={blending:A.AdditiveBlending,transparent:true,depthWrite:false,side:A.DoubleSide,forceSinglePass:true}
  function mesh(g,uniforms,vertexShader,fragmentShader,order=0,opts={}){
    const o=new A.Mesh(g,new A.ShaderMaterial({uniforms,vertexShader,fragmentShader,...opts}))
    o.frustumCulled=false;o.renderOrder=order;scene.add(o);return o
  }
  // All shader colours are authored in display RGB. A seeded deep sky stays
  // fixed when the time cursor moves and exhibits parallax with the camera.
  let seed=15673
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const skyGeometry=new A.BufferGeometry(),coords=[],bright=[]
  for(let j=0;j<8700;j++){
    const z=2*random()-1,a=random()*tau,r=30+random()*44,d=r*Math.sqrt(1-z*z)
    coords.push(d*Math.cos(a),r*z,d*Math.sin(a));bright.push(random()**4)
  }
  const pixel=U(1)
  skyGeometry.setAttribute('position',new A.Float32BufferAttribute(coords,3))
  skyGeometry.setAttribute('brightness',new A.Float32BufferAttribute(bright,1))
  const stars=new A.Points(skyGeometry,new A.ShaderMaterial({...glow,uniforms:{pixel},
    vertexShader:`
      attribute float brightness;uniform float pixel; varying float intensity;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(1.,pixel*(1.1+brightness*1.85));
        intensity=.22+brightness*.76;
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        vec2 v=gl_PointCoord-.5;
        gl_FragColor=vec4(.64,.84,1.,intensity*exp(-dot(v,v)*19.));
      }`}))
  stars.renderOrder=-2;scene.add(stars)

  // Each row shares one retarded sample. A softened well is a separate
  // visual cue. Its height never contributes to the source or a readout.
  const bins=256,azimuths=168,extent=13.5
  const sheet=new A.PlaneGeometry(1,1,azimuths,bins)
  const wave=new A.BufferAttribute(new Float32Array(sheet.attributes.uv.count*3),3)
  wave.setUsage(A.DynamicDrawUsage);sheet.setAttribute('strain',wave)
  const ringR=Array.from({length:bins+1},(_,j)=>extent*sheet.attributes.uv.getY(j*(azimuths+1)))
  const wells=U(new A.Vector4()),weights=U(new A.Vector2())
  mesh(sheet,{wells,weights},`
    uniform vec4 wells; uniform vec2 weights; attribute vec3 strain;
    varying vec2 plane;varying float dist,level,bend,known;
    void main(){
      float a=6.28318530718*uv.x;
      float r=13.5*uv.y;
      vec2 p=r*vec2(cos(a),-sin(a)),va=p-wells.xy,vb=p-wells.zw;
      float w=weights.x*inversesqrt(.40+dot(va,va))+weights.y*inversesqrt(.40+dot(vb,vb));
      float q=dot(strain.xy,vec2(cos(2.*a),sin(2.*a)))*smoothstep(.55,3.4,r);
      float h=-.35-1.54*w+1.27*q/(.78+.072*r);
      plane=p;dist=r;level=q;bend=w;known=strain.z;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,h,p.y,1.);
    }`,`
    varying vec2 plane;varying float dist,level,bend,known;
    float lattice(float u,float w){
      float d=max(.00001,fwidth(u));
      float e=abs(fract(u+.5)-.5)/d;
      return (1.-smoothstep(.02,w,e))*(1.-smoothstep(.35,.92,d));
    }
    void main(){
      float edge=(1.-smoothstep(6.5,13.3,dist));
      vec2 g=plane*2.12;
      float grid=max(lattice(g.x,.73),lattice(g.y,.73));
      float knots=lattice(g.x,1.32)*lattice(g.y,1.32);
      float m=clamp(.5+.72*level,0.,1.);
      vec3 color=mix(vec3(.21,.25,.63),vec3(.12,.83,1.),m);
      float slope=abs(level);
      float sh=.30+.54*min(.9,slope)+.21*bend;
      float rift=pow(clamp(slope*1.28,0.,1.),4.);
      vec3 sky=vec3(.018,.052,.094);
      vec3 light=color*(.039+.121*slope+.177*rift+sh*grid+.075*knots);
      light+=.26*vec3(.21,.8,1.)*max(0.,bend-.5);
      gl_FragColor=vec4(sky+light*mix(.42,1.,known),.94*edge);
    }`,1,{transparent:true,depthWrite:false,side:A.DoubleSide,forceSinglePass:true})

  const turbulence=`
    float hash3(vec3 p){
      p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.zyx+31.32);
      return fract((p.x+p.y)*p.z);
    }
    float n3(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
      return mix(
        mix(mix(hash3(i),hash3(i+x),f.x),mix(hash3(i+y),hash3(i+x+y),f.x),f.y),
        mix(mix(hash3(i+z),hash3(i+x+z),f.x),mix(hash3(i+y+z),hash3(i+x+y+z),f.x),f.y),f.z);
    }`
  const orb=new A.SphereGeometry(1,72,48),pane=new A.PlaneGeometry(1,1)
  const path=new A.PlaneGeometry(1,1,160,1)
  const palette={
    dwd:[[1,.655,.28],[.38,.74,1]],bns:[[.39,.7,1],[.63,.51,1]],cw:[[.36,.73,1],[.36,.73,1]],
    imr:[[1,.58,.15],[1,.31,.11]],mbhb:[[1,.55,.17],[.42,.76,1]],bbh:[[1,.63,.18],[1,.36,.13]]
  }
  const members=[0,1].map(j=>{
    const tint=U(V3()),mode=U(0),angle=U(0),radius=U(1),trail=U(0),merge=U(0),wobble=U(0)
    const uniforms={tint,mode,angle,radius,trail,merge,wobble,haloAngle:U(0),opacity:U(1)}
    const track=mesh(path,uniforms,`
      uniform float angle,trail; varying vec2 v;
      void main(){
        float a=angle-4.95*uv.x;float r=trail+(uv.y-.5)*.19;
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),.02,-r*sin(a),1.);
      }`,`
      uniform vec3 tint;uniform float merge;varying vec2 v;
      void main(){
        float d=abs(v.y-.5);
        float f=exp(-130.*d*d)+.24*exp(-12.*d*d);
        gl_FragColor=vec4(mix(tint,vec3(1.),.34),f*pow(1.-v.x,1.3)*(1.-merge));
      }`,2,glow)
    // Sphere and halo have distinct depth behaviour. Opaque bodies occlude
    // the grid, track and background. The rings are stylized, not ray-traced.
    const body=mesh(orb,uniforms,`
      varying vec3 N,E,P;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;E=-p.xyz;P=position;
        gl_Position=projectionMatrix*p;
      }`,turbulence+`
      varying vec3 N,E,P;uniform float mode;uniform vec3 tint;
      void main(){
        float mu=clamp(dot(normalize(N),normalize(E)),0.,1.);
        if(mode<.5){
          gl_FragColor=vec4(vec3(.004,.008,.022)+tint*.25*pow(1.-mu,7.),1.);
          return;
        }
        vec3 p=normalize(P);
        vec3 q=p*5.1;
        float cells=n3(q*2.2+n3(q)*2.);
        float gran=.22*n3(q)+.40*cells+.24*n3(7.4*q+cells)+.14*n3(14.*q);
        float area=smoothstep(.10,.88,gran);
        float pole=pow(abs(dot(p,normalize(vec3(.42,.86,.25)))),17.);
        vec3 c=mix(tint*.54,mix(tint,vec3(1.),.75),area);
        if(mode>1.5)c+=pole*vec3(.82,.65,.34);
        c*=.76+.46*sqrt(mu);
        c+=pow(1.-mu,3.)*(tint*.62+.36);
        gl_FragColor=vec4(c,1.);
      }`,3,{transparent:true,depthWrite:true})
    const aura=mesh(pane,uniforms,`
      varying vec2 v;uniform float radius;
      void main(){
        vec3 o=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 f=normalize(-o),x=normalize(cross(vec3(0.,1.,0.),f)),y=cross(f,x);
        v=position.xy*7.4;
        float a=radius*length(o)/sqrt(max(.01,dot(o,o)-radius*radius));
        gl_Position=projectionMatrix*vec4(o+(x*v.x+y*v.y)*a,1.);
      }`,turbulence+`
      uniform float mode,haloAngle,wobble,opacity;uniform vec3 tint;varying vec2 v;
      void main(){
        float r=length(v),d=max(0.,r-1.);
        float a=atan(v.y,v.x);
        float edge=1.-smoothstep(2.48,3.65,r);
        vec3 col;
        if(mode<.5){
          float side=.63+.37*cos(a+.72);
          float aa=max(.012,.64*fwidth(r));
          float ring=exp(-pow(abs(d-.034)/aa,2.));
          float inside=exp(-d*7.7);
          float u=cos(a-haloAngle),w=sin(a-haloAngle);
          float mottling=n3(vec3(u,w,4.*d)*4.);
          float ridges=.5+.5*cos(d*94.+mottling*2.);
          float disk=exp(-pow(abs(d-.153)/.098,2.))*(.24+.39*mottling+.39*ridges);
          vec2 e=mat2(.98,-.199,.199,.98)*v;
          float arm=exp(-abs(e.y)*6.)*exp(-1.9*d)*(.7+.3*cos(65.*e.y+2.*mottling));
          float flare=pow(max(0.,.45+.55*cos(a+.78)),22.)*exp(-2.3*d);
          col=tint*((.36*exp(-1.76*d)+inside*.46+disk*.68+arm*.37)*(.37+.82*side));
          col+=mix(tint,vec3(1.),.81)*(.98*ring+.32*flare+.21*arm);
          col*=smoothstep(.85-wobble,.997,r);
        }else{
          float burst=pow(max(0.,cos(7.*a+haloAngle)*cos(16.*a-haloAngle)),6.);
          float haze=.77*exp(-9.*d)+.49*exp(-2.29*d)+.18*exp(-d);
          col=mix(tint,vec3(1.),.31*exp(-8.*d))*(haze+.12*burst*exp(-2.2*d));
        }
        gl_FragColor=vec4(col,opacity*edge);
      }`,4,glow)
    // A stylized halo trace in the source frame. The
    // broadening at the luminous rim is illustrative, not an accretion model.
    const disk=mesh(path,uniforms,`
      varying vec2 v;
      void main(){
        float a=6.283185307*uv.x;float r=1.02+1.38*uv.y;
        v=vec2(a,r);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),.05,-r*sin(a),1.);
      }`,turbulence+`
      uniform vec3 tint;uniform float opacity,haloAngle; varying vec2 v;
      void main(){
        float d=v.y-1.02;
        vec2 az=vec2(cos(v.x-haloAngle),sin(v.x-haloAngle));
        float textureValue=n3(vec3(az*3.,d*23.));
        float x=cos(48.*d+1.6*textureValue);
        float glow=pow(max(0.,1.-d/1.38),2.);
        float spark=exp(-pow(abs(d-.36)/.046,2.));
        float arc=(.19+.31*textureValue+.31*x+.65*spark)*glow;
        float interest=.70+.30*sin(v.x-.31);
        vec3 tint2=mix(tint,vec3(1.),.46*spark);
        gl_FragColor=vec4(tint2,1.48*opacity*max(0.,arc)*interest);
      }`,5,glow)
    // A single tilted dipole attached to a rotating, triaxial neutron star.
    const magnetic=new A.Group();scene.add(magnetic)
    const mlines=new A.LineBasicMaterial({...glow,color:0x71caff,opacity:.68})
    for(let i=0;i<8;i++){
      const a=i*tau/8,pts=[]
      for(let n=0;n<=56;n++){
        const b=n*Math.PI/56,r=2.25*Math.sin(b)**2
        pts.push(V3(r*Math.sin(b)*Math.cos(a),r*Math.cos(b),r*Math.sin(b)*Math.sin(a)))
      }
      const line=new A.Line(new A.BufferGeometry().setFromPoints(pts),mlines)
      line.renderOrder=4;magnetic.add(line)
    }
    for(let k of [-1,1]){
      const beam=mesh(new A.CylinderGeometry(.72,.025,3.5,24,1,true),{},`
        varying vec2 v;
        void main(){
          v=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,`
          varying vec2 v;
          void main(){
            float value=pow(1.-v.y,2.);
            gl_FragColor=vec4(.34,.81,1.,value*.27);
          }`,6,glow)
      beam.position.y=2.54*k;beam.rotation.x=k<0?Math.PI:0
      magnetic.add(beam)
    }
    const pole=new A.Quaternion().setFromUnitVectors(V3(0,1,0),V3(.42,.86,.25).normalize())
    return function update(pose,kind,h){
      const [x,z]=pose.positions[j],r=pose.radii[j]
      const alive=r>0&&(!j||pose.merged<1)
      disk.visible=false
      aura.visible=body.visible=alive
      track.visible=alive&&!pose.spin
      magnetic.visible=alive&&pose.spin
      if(!alive)return
      tint.value.set(...palette[kind][j])
      mode.value=kind==='dwd'?1:(pose.spin||kind==='bns'?2:0)
      angle.value=pose.theta+j*Math.PI
      uniforms.opacity.value=j?1-pose.merged:1
      uniforms.haloAngle.value=pose.haloAngle+j*Math.PI
      radius.value=r;trail.value=Math.hypot(x,z);merge.value=pose.merged
      const e=wobble.value=pose.spin?.097:.12*pose.merged*(h.envelope||0)
      body.rotation.y=angle.value
      body.scale.set(r*(1+e),r*(pose.spin?.87:1),r*(1-e))
      body.position.set(x,0,z);aura.position.copy(body.position)
      disk.visible=mode.value===0&&alive
      disk.position.copy(body.position);disk.scale.setScalar(r);
      disk.rotation.z=j?-.17:.11
      if(magnetic.visible){
        magnetic.scale.setScalar(r);magnetic.quaternion.copy(body.quaternion).multiply(pole)
      }
    }
  })

  let bearing,elevation,zoom,drag,dirty=true,last=null,dead=false
  const render=()=>{
    if(dead||!last||!canvas.clientWidth||!canvas.clientHeight)return
    const aspect=camera.aspect
    const r=14.5*Math.max(1,1.26/aspect)/zoom,c=Math.cos(elevation)
    camera.position.set(r*c*Math.sin(bearing),r*Math.sin(elevation),r*c*Math.cos(bearing))
    camera.lookAt(0,-.19,0);gpu.render(scene,camera);dirty=false
  }
  function reset(){bearing=.75;elevation=.55;zoom=1;drag=null;dirty=true;render()}
  reset()
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.style.cursor='grabbing'
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    bearing-=.009*(e.clientX-drag.x);elevation=cl(elevation+.008*(e.clientY-drag.y),.05,1.54)
    drag.x=e.clientX;drag.y=e.clientY;render()
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId){drag=null;canvas.style.cursor='grab'}
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom=cl(zoom*Math.exp(-cl(.0015*e.deltaY,-.42,.42)),.64,1.85)
    render()
  },{passive:false})
  canvas.ondblclick=reset
  canvas.addEventListener('webglcontextrestored',()=>{dirty=true;render()})
  function draw(model,h,u,kind,inc,psi){
    if(dead)return
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const dpr=Math.min(2,window.devicePixelRatio||1)
    if(width!==last?.width||height!==last.height||dpr!==last.dpr){
      pixel.value=dpr;gpu.setPixelRatio(dpr);gpu.setSize(width,height,false)
      camera.aspect=width/height;camera.updateProjectionMatrix();dirty=true
    }
    if(model!==last?.model||u!==last.u||kind!==last.kind||inc!==last.inc||psi!==last.psi){
      const p=sourcePose7(model,h,u,kind,inc,psi)
      wells.value.set(...p.positions[0],...p.positions[1]);weights.value.set(...p.weights)
      members.forEach(update=>update(p,kind,h))
      for(let j=0;j<=bins;j++){
        const v=p.tidal(ringR[j])
        const x=v?v.xx/model.peak:0,y=v?v.xy/model.peak:0
        for(let n=j*(azimuths+1),end=n+azimuths;n<=end;n++)wave.setXYZ(n,x,y,v?1:0)
      }
      wave.needsUpdate=true;dirty=true
    }
    last={width,height,dpr,model,u,kind,inc,psi}
    if(dirty)render()
  }
  function dispose(){
    if(dead)return
    dead=true
    const resources=new Set()
    scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material)})
    resources.forEach(r=>r.dispose())
    gpu.dispose();canvas.remove()
  }
  return {draw,dispose,reset}
}

;
const preset7=Object.freeze({finesse:450,power:2600,acc:3,oms:8,seed:1701,scale:1,noise:true,inject:true,speed:1,plot:'time'})
function check7(obj){
 const r={...preset7}
 if(!obj||typeof obj.active!=='boolean'||typeof obj.inject!=='boolean'||typeof obj.noise!=='boolean'||
   !['time','budget'].includes(obj.plot)||![.1,.25,1,2,4].includes(obj.speed)||!Number.isInteger(obj.seed))throw Error('测量链选项无效。')
 for(const [k,a,b] of [['finesse',50,900],['power',100,4000],['acc',0,30],['oms',0,80],['seed',0,999999],['scale',.01,10]]){
   if(!Number.isFinite(obj[k])||obj[k]<a||obj[k]>b)throw Error('测量参数无效 '+k)
 }
 for(const k in r)r[k]=obj[k]
 return {...r,active:obj.active}
}
// Solve the endpoints of the reference-wavefront window. Inside the window
// sample at a uniform reception cadence, not a uniform coordinate u.
function input7(E){
 const {model,B,site,sp,tx,rx}=E
 const align=sp?B.align:B.earthAlign,phase=sp?B.phase:B.earthPhase
 const end=model.duration,a=align(0),b=align(end),ok=Number.isFinite
 const t0=ok(a)?a:ok(b)?b-end:0,endT=ok(b)?b:t0+end
 const n=sp?(end>1e4?8192:4096):2**Math.ceil(Math.log2(8192*(endT-t0)+1))
 const dt=(endT-t0)/(n-1)
 const warm=sp?0:Math.ceil((model.fixed?.26:.024)/dt)
 const blank=(l=n)=>new Float64Array(l).fill(NaN)
 const u=blank(),hp=blank(),hc=blank(),x=blank(n+warm),y=blank(n+warm),light=blank(),lag=blank(),drive=blank(),te=blank(),tr=blank()
 const {Lx,Ly}=sp?{}:E.sample(0,false,{aligned:true,fraction:0,channel:'y'}).det.arm
 for(let j=-warm;j<n;j++){
   const t=j===n-1?endT:t0+j*dt
   if(t<B.minT||t>B.maxT)continue
   const z=j===0&&ok(a)?0:j===n-1&&ok(b)?end:phase(t)
   if(!ok(z)||(j>=0&&(z<0||z>end)))continue
   const v=E.receiver7(t,z)
   if(!sp){x[j+warm]=v.x;y[j+warm]=v.y}
   if(j<0)continue
   const h=model.at(z)
   u[j]=z;hp[j]=h.plus;hc[j]=h.cross
   if(sp){y[j]=drive[j]=v.y;light[j]=v.light;te[j]=v.te;tr[j]=v.tr}
   else{drive[j]=v.darm;lag[j]=v.lag;tr[j]=z-v.lag}
 }
 function nearest(z){
   const t=align(z)
   return ok(t)?Math.max(0,Math.min(n-1,Math.round((t-t0)/dt))):-1
 }
 return {n,dt,t0,u,hp,hc,x,y,drive,light,Lx,Ly,tx,rx,site,lag,te,tr,sp,warm,nearest}
}
function sense7(I,O){
 const {n,dt,sp,site,tx,rx,warm}=I
 const M=sp?space7(I,O):ground7(I,O)
 const phase=M.phase.subarray(warm),band=sp?[.00035,.03]:[10,2000]
 const ids=sp?['tm','oms']:['shot','radiation','thermal','seismic']
 const names=sp?['检验质量 · 双端','光学测距']:['散粒','辐射压','热噪声','地震']
 const keys=[...ids,'total'],parts=keys.map(()=>new Float64Array(n/2))
 function spectrum(f){
   const q=sp?M.asd(f):M.spectrum(f)
   return {gain:sp?q.gain:q.response,components:ids.map(id=>q[id]*O.scale),total:q.total*O.scale,strain:q.strain*O.scale}
 }
 for(let j=1;j<n/2;j++){
   const f=j/(dt*n)
   if(f<band[0]||f>band[1])continue
   const q=spectrum(f)
   q.components.forEach((v,k)=>parts[k][j]=v)
   parts[ids.length][j]=q.total
 }
 const noise=(id,q)=>gaussian7(n,dt,O.seed,id,q)
 let terms,total,details={}
 if(sp){
   const mass=parts[0].map(v=>(tx<rx?1:-1)*v/Math.SQRT2)
   const mix=M.mix(noise('tm'+tx+rx,mass),noise('tm'+rx+tx,mass),noise('oms'+tx+rx,parts[1]))
   terms=[mix.emit.map((x,i)=>M.k*(x-mix.recv[i])),mix.opt]
   total=mix.noise;details={dx:M.dx,emit:mix.emit,recv:mix.recv}
 }else{
   terms=ids.map((id,i)=>noise(site+id,parts[i]))
   total=phase.map((p,i)=>Number.isFinite(p)?terms.reduce((a,v)=>a+v[i],0):NaN)
   details={hx:M.hx.subarray(warm),hy:M.hy.subarray(warm)}
 }
 const stat=norm7(phase,dt,parts[ids.length])
 // Keep the full noise realization and unmodified template even if muted.
 return {I,M,phase,band,ids,names,spectrum,terms,total,details,stat,
   read:phase.map((p,i)=>Number.isFinite(p)?(+O.inject)*p+(+O.noise)*total[i]:NaN)}
}
function table7(A,O,asSpectrum=false){
 const {I,M,phase,ids,spectrum,terms,total,details,read,band,stat}=A,{sp,n,dt,site,tx,rx,warm}=I
 const lines=[],cursor=I.nearest(s.sec)
 const fmt=v=>typeof v==='number'&&!Number.isFinite(v)?'':v
 const row=fields=>lines.push(fields.map(fmt).join(','))
 const meta=['source','m1_msun','m2_msun','distance_mpc','inclination_deg','ra_deg','dec_deg','psi_deg','utc_assumed_origin','day_TCB','instrument','seed','noise_scale','inject','add_noise',...(sp?['acc_fm_s2_rtHz','oms_pm_rtHz','mean_delay_s']:['finesse','input_W','storage_s','pole_Hz','Lx_m','Ly_m']),'wavelength_m','dt_s','snr_template','band_min_Hz','band_max_Hz']
 const values=[s.kind,m.m1,m.m2,m.D,s.inc,s.ra,s.dec,s.psi,iso(),g.day,sp?'T'+(tx+1)+(rx+1):site,O.seed,O.scale,+O.inject,+O.noise,...(sp?[O.acc,O.oms,M.tau]:[O.finesse,O.power,M.storage,M.pole,I.Lx,I.Ly]),M.lambda,dt,stat.rho,...band]
 if(asSpectrum){
   row([...meta,'f_Hz',...ids.map(k=>k+'_rad_rtHz'),'total_rad_rtHz','gain_rad_per_strain','reference_strain_rtHz','snr2_bin'])
   for(let i=1;i<n/2;i++){
     const f=i/(n*dt)
     if(f<band[0]||f>band[1])continue
     const q=spectrum(f)
     row([...values,f,...q.components,q.total,q.gain,q.strain,stat.perBin[i]])
   }
 }else{
   row([...meta,'requested_u_s','is_nearest','index','receive_s','wavefront_s','earth_s','taiji_s','lag_T_minus_E_s','h_plus','h_cross',
     ...(sp?['light_s','emit_u_s','receive_u_s','y','gw_equiv_m','tm_emit_delayed_m','tm_receive_m']:['site_lag_s','site_u_s','x_finite','y_finite','darm','x_cavity','y_cavity']),
     'phase_rad',...ids.map(id=>id+'_rad'),'noise_rad','output_rad'])
   const E=roam5.chain.event()
   for(let i=0;i<n;i++){
     const z=I.u[i],t=I.t0+i*dt,e=E.B.earthAlign(z),b=E.B.align(z)
     row([...values,s.sec,+(cursor===i),i,Number.isFinite(z)?t:NaN,z,e,b,b-e,I.hp[i],I.hc[i],
       ...(sp?[I.light[i],I.te[i],I.tr[i],I.drive[i],M.dx[i],details.emit[i],details.recv[i]]:[I.lag[i],I.tr[i],I.x[i+warm],I.y[i+warm],I.drive[i],details.hx[i],details.hy[i]]),
       phase[i],...terms.map(x=>Number.isFinite(phase[i])?x[i]:NaN),total[i],read[i]])
   }
 }
 return lines.join('\r\n')+'\r\n'
}
// Interpolate a continuous display cursor between receiver-clock samples.
// Never interpolate across the edge of a finite record or a gap.
function cursor7(A,v){
 const I=A.I,t=I.sp?v.c.b:v.c.a
 let z=(t-I.t0)/I.dt
 if(!Number.isFinite(z)||z< -1e-7||z>I.n-1+1e-7)return null
 z=Math.max(0,Math.min(I.n-1,z))
 if(Math.abs(z-Math.round(z))<1e-7)z=Math.round(z)
 let lo=Math.floor(z),hi=Math.ceil(z)
 if(!Number.isFinite(A.phase[lo])||!Number.isFinite(A.phase[hi]))return null
 if(lo!==hi){
   for(let d=0;d<7;d++){
     if(Number.isFinite(A.phase[lo-1]))lo--
     if(Number.isFinite(A.phase[hi+1]))hi++
   }
 }
 const weights=[]
 for(let j=lo;j<=hi;j++){
   let a=1
   for(let k=lo;k<=hi;k++)if(k!==j)a*=(z-k)/(j-k)
   weights.push(a)
 }
 const pick=x=>weights.reduce((sum,a,k)=>sum+a*x[lo+k],0)
 return {t,z,phase:pick(A.phase),noise:pick(A.total),read:pick(A.read),
    ...(I.sp?{emit:pick(A.details.emit),recv:pick(A.details.recv),opt:pick(A.terms[1])}:{hx:pick(A.details.hx),hy:pick(A.details.hy)})}
}

;
const colors7=['#70e5fc','#c3a1ff','#a2bff7','#ffc16c','#93efb4']
function canvas7(el){
 const w=el.clientWidth,h=el.clientHeight,k=Math.min(2,devicePixelRatio||1)
 if(!w||!h)return
 if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}
 const c=el.getContext('2d')
 c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h)
 c.lineCap='round';c.lineJoin='round'
 c.font='11px -apple-system,"PingFang SC",sans-serif';c.textBaseline='middle'
 const text=(t,x,y,col='#a8bfd4',align='center')=>{c.fillStyle=col;c.textAlign=align;c.fillText(t,x,y)}
 function line(x,y,a,b,col='#23394f',width=1){
   c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 return {w,h,c,text,line}
}
// Instrument topology in the readout viewport. Rays show the carrier path;
// pulse phase and mirror displacement are intentionally enlarged.
function instrument7(el,A,cur,h){
 const box=canvas7(el)
 if(!box)return
 const {w,H,c,text,line}= {...box,H:box.h},sp=A.I.sp
 const [ice,vio,blue,gold]=colors7
 const rf=Math.min(w/340,H/200)
 c.save();c.translate(w/2,H/2);c.scale(rf,rf);c.translate(-170,-100)
 c.font=(rf<.88?14:12)+'px -apple-system,"PingFang SC",sans-serif'
 const beam=(x,y,X,Y,col)=>{
   c.save();c.shadowBlur=10;c.shadowColor=col
   line(x,y,X,Y,col+'46',6);line(x,y,X,Y,col,1.65)
   c.restore()
 }
 const boxg=(x,y,a,b,color)=>{
   const fill=c.createLinearGradient(x,y,x+a,y+b)
   fill.addColorStop(0,color);fill.addColorStop(.4,'#3e586b');fill.addColorStop(.7,'#102337');fill.addColorStop(1,color)
   c.fillStyle=fill;c.strokeStyle=color;c.lineWidth=1
   c.beginPath();c.roundRect(x,y,a,b,2);c.fill();c.stroke()
 }
 const dot=(x,y,col,r=3)=>{
   c.save();c.shadowBlur=11;c.shadowColor=col
   c.beginPath();c.arc(x,y,r,0,T);c.fillStyle=col;c.fill();c.restore()
 }
 const q=(z,amp)=>Number.isFinite(z)?Math.tanh(z/amp):0
 const point=(x,y,X,Y,t,col)=>dot(x+(X-x)*t,y+(Y-y)*t,col,2.6)
 const a=((h.phase/T)%1+1)%1
 const fringe=(x,y)=>{
   const d=cur?.read
   boxg(x-9,y-11,18,22,'#8aa7c1')
   for(let j=-7;j<=7;j+=2){
     const f=.45+.45*Math.cos(j*.86-q(d,A.mapScale)*3)
     c.globalAlpha=Number.isFinite(d)?f:.1;line(x-6,y+j,x+6,y+j,gold,2)
   }
   c.globalAlpha=1
 }
 for(let x=6;x<340;x+=13)for(let y=10;y<200;y+=13){
   c.fillStyle='#a1cfee20';c.fillRect(x,y,1,1)
 }
 if(!sp){
   const ex=300+6*q(cur?.hx,A.armScale),ey=22-6*q(cur?.hy,A.armScale)
   const bx=104,by=131
   boxg(12,by-9,43,18,'#85adc5');boxg(54,by-5,5,10,ice)
   text('激光器',35,by+26)
   beam(60,by,bx,by,ice);beam(bx,by,ex,by,ice);beam(bx,by,bx,ey,vio)
   beam(bx+4,ey,bx+4,by,vio);beam(ex,by+4,bx+4,by+4,ice)
   beam(bx+2,by,bx+2,178,gold)
   for(let j=0;j<2;j++){
     point(156,by+4,ex,by+4,(a+j)/2,'#e0feff')
     point(bx,by-29,bx,ey,(a+j)/2,'#ffffff')
   }
   boxg(149,by-14,7,32,'#78c8de');boxg(ex,by-14,10,32,ice)
   boxg(bx-14,96,32,7,'#bdabee');boxg(bx-14,ey-9,32,9,vio)
   c.save();c.translate(bx+2,by+2);c.rotate(-Math.PI*.25);boxg(-13,-2,26,4,'#d7f6ff');c.restore()
   fringe(bx+2,178)
   text('Y 臂',73,57,vio);text('X 臂',223,112,ice)
   text('端镜',ex,106,'#d2e8f6')
   text('分束镜',77,107)
   text('差分相位',127,179,gold,'left')
   c.strokeStyle='#43617b';c.lineWidth=.8
   const x0=164,y0=82
   line(x0,33,x0,y0);line(x0,y0,314,y0)
   c.beginPath()
   for(let j=0;j<=144;j++){
     const y=y0-38*Math.exp(-(j/144)*.016/A.M.storage)
     if(!j)c.moveTo(x0,y);else c.lineTo(x0+j,y)
   }
   c.strokeStyle=gold;c.lineWidth=1.55;c.stroke()
   text('腔场衰减',238,28,gold)
   text('16 ms',269,93)
 }else{
   const {tx,rx}=A.I
   for(let j=0;j<2;j++){
     const x=70+j*200,d=j?cur?.recv:cur?.emit,col=j?gold:ice
     c.save();c.translate(x,103)
     c.strokeStyle='#49657e';c.fillStyle='#11293e';c.lineWidth=1.5;c.beginPath()
     for(let r=0;r<=8;r++){const t=(r+.5)*Math.PI/4;c.lineTo(Math.cos(t)*51,Math.sin(t)*51)}c.fill();c.stroke()
     boxg(-34,-25,68,50,'#7898ad')
     c.fillStyle='#0c182b';c.fillRect(-29,-20,58,40)
     boxg(-13+q(d,2e-12)*10,-13,26,26,col)
     c.restore()
     text((1+(j?rx:tx))+' 号星 · 收发',x,30,col)
     text(j?'接收端检验质量':'发射端检验质量',x,173)
   }
   beam(91,103,245,103,ice);beam(240,111,272,111,vio)
   boxg(107,95,14,16,'#a2c4df');boxg(219,95,14,16,'#a2c4df')
   for(let j=0;j<3;j++)point(119,103,221,103,(j+a)/3,'#fff')
   line(135,79,205,79,'#8babc2');line(205,79,200,76);line(205,79,200,82)
   text('所选单向读数',170,64,ice)
   beam(239,105,239,139,gold);beam(239,139,183,139,gold)
   fringe(174,139);text('拍频',174,167,gold)
 }
 c.restore()
}
// Cached, full-record trace. Use every sample so a narrow excursion cannot
// disappear as the screen or zoom ratio changes.
function traces7(el,A,i){
 const box=canvas7(el)
 if(!box)return
 const {w,h,c,line}=box,{I}=A
 if(!A.trace||A.trace.width!==el.width||A.trace.height!==el.height){
   const layers=[[I.hp,I.hc],[I.drive],[A.read,A.phase]],cols=[[0,1],[2],[3,0]]
   for(let j=0;j<3;j++){
     const y=h*(j+.5)/3
     c.fillStyle=j===1?'#08182a':'#071727';c.fillRect(0,h*j/3,w,h/3)
     for(let k=0;k<=8;k++)line(w*k/8,j*h/3,w*k/8,(j+1)*h/3,'#142b40')
     line(0,y,w,y,'#29445b')
     let norm=1e-40
     for(const a of layers[j])for(const b of a)if(Number.isFinite(b))norm=Math.max(norm,Math.abs(b))
     layers[j].forEach((a,k)=>{
       const muted=j===2&&k===0
       c.beginPath();c.strokeStyle=colors7[cols[j][k]]+(muted?'9c':'');c.lineWidth=muted?.75:1.35
       let ok=false
       for(let n=0;n<I.n;n++){
         if(!Number.isFinite(a[n])){ok=false;continue}
         const x=w*n/(I.n-1),v=y-h*.145*a[n]/norm
         if(!ok)c.moveTo(x,v);else c.lineTo(x,v)
         ok=true
       }
       c.stroke()
     })
   }
   A.trace=document.createElement('canvas');A.trace.width=el.width;A.trace.height=el.height
   A.trace.getContext('2d').drawImage(el,0,0)
 }else c.drawImage(A.trace,0,0,w,h)
 if(i>=0){const x=clamp(i/(I.n-1)*w,1,w-1);line(x,0,x,h,'#e6f5ffcc',1.15)}
}
function spec7(el,A,f,wide){
 const box=canvas7(el)
 if(!box)return
 const {w,h,c,text,line}=box,[lo,hi]=A.band,sp=A.I.sp
 const left=41,right=w-9,b=h-24,t=10,den=Math.log(hi/lo)
 const xp=a=>left+(right-left)*Math.log(a/lo)/den
 el.pick=x=>lo*Math.exp(den*clamp((x-left)/(right-left),0,1))
 const values=Array.from({length:241},(_,i)=>A.spectrum(lo*Math.exp(den*i/240)))
 const keys=wide?[...A.ids.map((v,i)=>i),-1]:[-2]
 const val=(q,k)=>k===-1?q.total:k===-2?q.strain:q.components[k]
 const logmax=Math.log10(Math.max(...values.map(q=>wide?q.total:q.strain).filter(x=>Number.isFinite(x)&&x>0)))
 if(!Number.isFinite(logmax)){text('无有效频谱',w/2,h/2);return}
 const minTotal=Math.log10(Math.min(...values.map(q=>wide?q.total:q.strain).filter(x=>Number.isFinite(x)&&x>0)))
 const top=Math.ceil(logmax+.05),floor=Math.floor(minTotal-.12)-(wide?1:0)
 const yp=v=>t+(b-t)*(top-Math.log10(v))/(top-floor)
 const step=Math.max(1,Math.ceil((top-floor)*20/(b-t)))
 for(let j=top;j>=floor;j-=step){const y=yp(10**j);text('1e'+j,left-7,y,'#9cb6cc','right');line(left,y,right,y,'#20374b')}
 for(const p of (sp?[.5,1,3,10,30]:w<370?[10,100,500,2000]:[10,30,100,300,1000,2000])){
   const x=xp(sp?p/1e3:p)
   line(x,t,x,b,'#1b334a')
   text(String(p),Math.min(x,w-15),b+13)
 }
 text(sp?'mHz':'Hz',left-14,b+13,'#92abc2','right')
 c.save();c.beginPath();c.rect(left-1,t-2,right-left+3,b-t+4);c.clip()
 keys.forEach(k=>{
   c.strokeStyle=k<0?colors7[0]:[colors7[3],colors7[1],colors7[4],colors7[2]][k]
   c.lineWidth=k<0?2:1.45;c.beginPath()
   let ok=false
   values.forEach((q,i)=>{
     const z=val(q,k),x=left+(right-left)*i/240,y=yp(z)
     if(!Number.isFinite(y)){ok=false;return}
     if(!ok)c.moveTo(x,y);else c.lineTo(x,y)
     ok=true
   })
   c.stroke()
 })
 c.restore()
 if(f>=lo&&f<=hi){
   const x=xp(f),y=yp(val(A.spectrum(f),wide?-1:-2))
   line(x,t,x,b,'#ecf5ff88')
   if(Number.isFinite(y)){c.fillStyle='#b5f3ff';c.beginPath();c.arc(x,y,3.1,0,T);c.fill()}
 }
}

;
function chainPanel7(event,refresh,toJoint,toView,stopTour){
 const ui=k=>$('c-'+k),out=(k,v)=>write('c-'+k,v)
 const O={...preset7},host=$('c'),choices=['ra','dec','psi','inc','day']
 const options={ground:[['finesse',50,900,10,'精细度'],['power',100,4000,50,'入射功率']],space:[['acc',0,30,.1,'残余加速'],['oms',0,80,.5,'测距噪声']]}
 const radio={imr:'双黑洞并合',bbh:'恒星级双黑洞',bns:'双中子星',cw:'自转中子星',dwd:'银河系双白矮星',mbhb:'大质量双黑洞'}
 const num=v=>Number.isFinite(v)?sci(v):'窗外',fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—'
 const distance=()=>m.D<.1?+((m.D*1e3).toPrecision(3))+' kpc':+m.D.toPrecision(3)+' Mpc'
 const knobs=()=>options[low()?'space':'ground']
 const narrow=matchMedia('(max-width:660px)'),evt=host.querySelector('.c-evt')
 const reposition=()=>host.querySelector(narrow.matches?'.c-layout':'.c-side').prepend(evt)
 narrow.addEventListener('change',reposition);reposition()
 let cachedEvent=null,active=false,run=false,world=null,A=null,I=null,busy=true,probe=null,last='',width=0
 function halt(){run=false;busy=true}
 function change(){halt();probe=null;m=sourceModel();refresh();I=null;A=null}
 function show(yes){
   active=yes;halt()
   $('r').classList.toggle('chain7',yes);$('r-chain').classList.toggle('on',yes)
   host.hidden=!yes
   if(!yes)return
   stopTour()
   all('[data-tour]').forEach(el=>el.classList.remove('on'))
   s.frame='sky';sync6.advanced=true;sync6.aligned=true
   if(!world)world=createSource7(ui('world'))
   change();host.scrollTop=0;ensure()
 }
 function ensure(){
   if(!I||cachedEvent!==event()){cachedEvent=event();I=input7(cachedEvent);A=null}
   if(!A){
     A=sense7(I,O)
     const max=a=>a.reduce((z,x)=>Number.isFinite(x)?Math.max(z,Math.abs(x)):z,1e-42)
     A.mapScale=.4*max(A.read);A.armScale=I.sp?0:.55*Math.max(max(A.details.hx),max(A.details.hy))
     if(active)controls7();busy=true
   }
   return A
 }
 function controls7(){
   const {M,stat}=A,sp=I.sp,link=(I.tx+1)+' → '+(I.rx+1)
   ui('kind').value=s.kind
   out('title',radio[s.kind])
   out('par',mass(m.m1)+(m.m2?' + '+mass(m.m2):'')+' M☉　'+distance()+'　'+(imr()?'IMRPhenomT':m.fixed?'单色近似':'牛顿阶旋近'))
   out('station',sp?'星间链路':'地面台站')
   const choices7=sp?links.directions.map(([a,b],k)=>[k,'太极　'+(a+1)+' → '+(b+1)]):[['H1','H1　Hanford'],['L1','L1　Livingston']]
   ui('site').replaceChildren(...choices7.map(([v,label])=>new Option(label,v)))
   ui('site').value=sp?2*s.pair+Number(s.rev):s.site
   out('which',sp?'太极 '+link+'　激光相位':s.site+'　法布里–珀罗臂腔')
   out('inspect',sp?'进入检验质量 ↗':'进入臂腔 ↗')
   out('peak',imr()?'到峰值':'到中点')
   out('sky','天球坐标　α '+(+s.ra.toFixed(2))+'°　δ '+(+s.dec.toFixed(2))+'°　ψ '+s.psi+'°')
   out('epoch',iso().slice(0,16).replace('T',' ')+' UTC · 假设历元')
   for(const k of choices){const v=k==='day'?g.day:s[k];ui(k).value=v;out(k+'V',+v.toFixed(2)+(k==='day'?'':'°'))}
   ui('dist').value=Math.log10(s.distFactor);out('dText',distance())
   ui('scale').value=Math.log10(O.scale);out('nText','× '+(+O.scale.toPrecision(3)))
   out('tuning',sp?'检验质量与测距':'光腔与噪声')
   knobs().forEach(([k,min,max,step,name],i)=>{
     Object.assign(ui('q'+(i+1)),{min,max,step,value:O[k]})
     out('knob'+(i+1),name);out('val'+(i+1),O[k]+(k==='power'?' W':k==='acc'?' fm/s²':k==='oms'?' pm':''))
   })
   out('units',sp?'单端加速度和光学噪声均按每 √Hz 计':'每臂循环功率 '+(M.circulating/1000).toFixed(1)+' kW · 腔极点 '+M.pole.toFixed(2)+' Hz')
   for(const k of ['noise','inject'])ui(k).checked=O[k]
   for(const k of ['seed','speed'])ui(k).value=O[k]
   out('band',sp?'0.35–30 mHz':'10–2000 Hz')
   out('rho',Number.isFinite(stat.rho)?+stat.rho.toPrecision(4):'—')
   out('limit',sp?'单向链路 · 假设已扣除激光频噪和钟噪声':'单台站 · 简化噪声谱，未含闭环标定')
   out('driver',sp?'单向 y':'有限臂差分')
   out('ka',sp?'星间光时':'腔场存储时间')
   out('kb',sp?'检验质量位移差':'X 臂腔内等效变化')
   out('kc',sp?'测距相位噪声':'合成相位噪声')
   drawMode()
 }
 function drawMode(){
   const freq=O.plot==='budget'
   ui('wave').classList.toggle('on',!freq);ui('budget').classList.toggle('on',freq)
   ui('bchart').hidden=!freq;ui('timed').hidden=freq
   out('csv',freq?'导出频谱 CSV ↓':'导出时序 CSV ↓')
   busy=true
 }
 function clock(z){return I.sp?+(z/3600).toFixed(4)+' h':(z*1000).toFixed(2)+' ms'}
 function labels(){
   const w=ui('trace').clientWidth
   if(!w||last===A&&width===w)return
   last=A;width=w
   const ticks=w<350?2:4
   ui('axis').replaceChildren(...Array.from({length:ticks+1},(_,j)=>{
      const x=document.createElement('span')
      x.textContent=j===0?'u = 0':I.sp?+(m.duration/3600*j/ticks).toFixed(3)+' h':+(m.duration*1000*j/ticks).toFixed(1)+' ms'
      return x
   }))
 }
 function paint(h){
   const v=event().at(s.sec),e=v.c,cur=cursor7(A,v),sp=I.sp,valid=!!cur,fq=O.plot==='budget'
   const f=probe??(h.frequencyValid===false?Math.sqrt(A.band[0]*A.band[1]):clamp(h.f,...A.band)),q=A.spectrum(f)
   instrument7(ui('map'),A,cur,h)
   out('stage',h.stage??(m.fixed?'连续波':'旋近'))
   out('freq',h.frequencyValid===false?'低于阈值':fmtF(h.f))
   out('va',sp?Number.isFinite(v.space.light)?fmt(v.space.light,6)+' s':'窗外':fmt(A.M.storage*1e3,4)+' ms')
   out('vb',valid?num(sp?cur.recv-cur.emit:cur.hx*I.Lx)+' m':'窗外')
   out('vc',valid?num(sp?cur.opt:cur.noise)+' rad':'窗外')
   out('timeText','u '+clock(s.sec));ui('time').value=1e6*s.sec/m.duration
   out('play',run?'暂停事件':s.sec>=m.duration?'重播事件':'播放事件')
   out('delay',Number.isFinite(e.lag)?'同一波面　太极 '+(e.lag<0?'早':'晚')+'到 '+Math.abs(e.lag).toFixed(3)+' s · 假设历元':'同一波面　轨道窗外')
   out('probe',fmtF(f));out('strain',Number.isFinite(q.strain)?sci(q.strain):'—')
   spec7(ui('asd'),A,f,false)
   out('hp',num(h.plus));out('hc',num(h.cross));out('drive',num(sp?v.y:v.geoStrain))
   out('ideal',valid?num(cur.phase)+' rad':'窗外');out('read',valid?num(cur.read)+' rad':'窗外')
   if(fq){
     spec7(ui('bspec'),A,f,true)
     ui('list').replaceChildren()
     const add=(label,value,col)=>{
       const div=document.createElement('div'),span=document.createElement('span'),v=document.createElement('output')
       div.className='c-row';span.style.color=col;span.textContent=label;v.textContent=value;div.append(span,v);ui('list').appendChild(div)
     }
     add(fmtF(f),'rad / √Hz','#cee2ef')
     A.names.forEach((k,j)=>add(k,sci(q.components[j]),colors7[[3,1,4,2][j]]))
     add('合计',sci(q.total),colors7[0])
     out('note','相位噪声幅度谱密度 · 点击选频，双击跟随波源')
   }else{
     labels();traces7(ui('trace'),A,cur?.z??I.nearest(s.sec))
     out('note',!valid?'当前接收样本缺少波形或轨道数据':('逐行归一 · '+(sp?'星座':'地心')+'接收 '+fmt(cur.t,sp?3:6)+' s　'+(O.inject?O.noise?'信号 + 噪声':'仅信号':O.noise?'仅噪声':'输出关闭')))
   }
 }
 function tick(dt){
   if(!active)return
   ensure()
   if(run){s.sec=Math.min(m.duration,s.sec+dt*O.speed*m.duration/26);if(s.sec>=m.duration)run=false;busy=true}
   const h=m.at(s.sec)
   world.draw(m,h,s.sec,s.kind,s.inc,s.psi)
   if(busy){paint(h);busy=false}
 }
 const resize=()=>busy=true,ro=new ResizeObserver(resize)
 for(const id of ['world','trace','map','asd','bspec'])ro.observe(ui(id))
 const seek=z=>{halt();s.sec=clamp(z,0,m.duration)}
 ui('play').onclick=()=>{if(s.sec>=m.duration)s.sec=0;run=!run;busy=true}
 ui('peak').onclick=()=>seek(imr()?m.tPeak:m.duration/2)
 ui('time').oninput=e=>seek(m.duration*e.target.value/1e6)
 ui('speed').onchange=e=>O.speed=+e.target.value
 ui('resetView').onclick=()=>world.reset()
 ui('inspect').onclick=()=>toView(low()?'space':'ground',low()?4:3)
 ui('link').onclick=toJoint
 ui('help').onclick=()=>{halt();$('modal').showModal();$('modal').scrollTop=0}
 ui('kind').replaceChildren(...Object.entries(radio).map(([k,label])=>new Option(label,k)))
 ui('kind').onchange=e=>{
   const kind=e.target.value
   if(kind===s.kind)return
   Object.assign(s,{kind,focused:false,distFactor:1,useBg:false})
   change();s.sec=imr()?m.tPeak-.048:m.duration*.185
 }
 ui('site').onchange=e=>{
   if(low()){s.pair=Math.floor(+e.target.value/2);s.rev=!!(+e.target.value%2)}
   else s.site=e.target.value
   change()
 }
 for(const k of choices)ui(k).oninput=e=>{if(k==='day')setRelativeDay(+e.target.value);else s[k]=+e.target.value;change()}
 ui('dist').oninput=e=>{s.distFactor=10**(+e.target.value);change()}
 for(let i=1;i<=2;i++)ui('q'+i).oninput=e=>{halt();O[knobs()[i-1][0]]=+e.target.value;A=null}
 ui('scale').oninput=e=>{halt();O.scale=10**(+e.target.value);A=null}
 for(const k of ['noise','inject'])ui(k).onchange=e=>{halt();O[k]=e.target.checked;A=null}
 ui('seed').onchange=e=>{halt();O.seed=clamp(Math.round(+e.target.value),0,999999);A=null}
 ui('reroll').onclick=()=>{halt();O.seed=(O.seed+1)%1000000;A=null}
 ui('reset').onclick=()=>{halt();Object.assign(O,preset7,{plot:O.plot});probe=null;A=null}
 ui('wave').onclick=()=>{O.plot='time';drawMode()}
 ui('budget').onclick=()=>{O.plot='budget';drawMode()}
 function drag(id,fn){
   const el=ui(id),evalAt=e=>{const b=el.getBoundingClientRect();fn(el,e.clientX-b.left,b.width)}
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);evalAt(e)}
   el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))evalAt(e)}
 }
 drag('trace',(el,x,w)=>{
   const i=clamp(Math.round(x/w*(I.n-1)),0,I.n-1)
   seek(Number.isFinite(I.u[i])?I.u[i]:m.duration*x/w)
 })
 for(const id of ['asd','bspec']){
   drag(id,(el,x)=>{if(el.pick){probe=el.pick(x);busy=true}})
   ui(id).ondblclick=()=>{probe=null;busy=true}
 }
 const csv=(spec=false)=>table7(ensure(),O,spec)
 ui('csv').onclick=()=>{halt();const spec=O.plot==='budget';saveContent(csv(spec),'csv','text/csv;charset=utf-8','GWLab-'+s.kind+(spec?'-spectrum':'-time')+'-v07')}
 function local(route){
   if(!event()?.advanced||!sync6.aligned||(route==='space')!==event().sp)return null
   return cursor7(ensure(),event().at(s.sec))
 }
 return {show,tick,resize,halt,event,csv,ensure,local,get active(){return active},get running(){return run},
   state:()=>({...O,active}),restore:q=>{Object.assign(O,preset7);if(q)for(const k in preset7)O[k]=q[k];A=I=null;probe=null;world?.reset()}}
}

;