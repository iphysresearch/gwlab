// t is the reference waveform cursor. It never acquires a camera-dependent offset.
// For a sky direction and a site, u=t−lag is that station's waveform argument.
function siteClock5(t,st=sky.sites[s.site],frame=s.frame){
 return frame==='sky'?t-st.lag:t
}
function sampled5(model,t){
 return model.fixed||(t>=0&&t<=model.duration)
}
function groundAt5(model,t,st=sky.sites[s.site]){
 const u=siteClock5(t,st),valid=sampled5(model,u)
 if(valid)return {...model.at(u),valid:true,clock:u}
 // The instrument is drawn in its reference configuration outside the finite record.
 return {f:model.f0,phase:0,plus:0,cross:0,valid:false,clock:u,frequencyValid:false}
}
function readout5(sensor,t,model){
 if(!sensor||t<0||t>model.duration)return {noise:NaN,optical:NaN,readout:NaN}
 return sensor.at(t)
}
function createWave5(){
 // Explicitly bind the two bases. Never let a display scene choose the detector.
 const ground=basis(g,sky,'ground'),space=basis(g,sky,'space'),geo=s.frame==='sky'
 const st=sky.sites[s.site],chain=low()?null:(s.useBg&&imr()?buildInjection(m,ground,s):buildSensing(m,ground,s))
 const directed=low()?makeLinks(g,space,m):null
 function at(t){
   const h=m.at(t),u=groundAt5(m,t,st),q=readout5(chain,u.clock,m)
   const geoStrain=u.valid?ground.response(u):NaN
   const dx=u.valid?ground.proj(ground.x,u)*4000:NaN
   const delta=u.valid?geoStrain*4000:NaN
   const y=directed?directed.y(g.tx,g.rx,t):NaN,X=directed?directed.x(t):NaN
   const H1=geo?detectorSample(m,sky.sites.H1,t):NaN,L1=geo?detectorSample(m,sky.sites.L1,t):NaN
   return {h,u,t,st,geoStrain,dx,delta,H1,L1,lag:geo?st.lag:NaN,aligned:ground.response(h),y,X,...q}
 }
 return {at,ground,space,directed,chain,geo}
}

// One row per reference time, with the exact cursor inserted when off-grid.
// Reference t indexes both instruments' model waveforms. No Earth–Taiji
// absolute flight delay is inferred from the demonstration epoch.
function exportTour5(E,R){
 const names=['route','position','source','m1_msun','m2_msun','distance_mpc','inc_deg','frame','a_deg','b_deg','psi_deg','snapshot_utc','relative_tcb_day','station','TX','RX','length_m','frozen_s','H1_lag_s','L1_lag_s','pole_Hz','noise_sigma','seed','background_gps_start','injected']
 const fixed=[R.route,R.p,s.kind,m.m1,m.m2,m.D,s.inc,E.geo?'RA_DEC':'theta_phi',E.geo?s.ra:s.theta,E.geo?s.dec:s.phi,s.psi,iso(),g.day,s.site,g.tx+1,g.rx+1,g.len,g.len/C,E.geo?sky.sites.H1.lag:'',E.geo?sky.sites.L1.lag:'',E.chain?.fp,E.chain?.std,E.chain?.fp?s.seed:'',E.chain?.bgStart,E.chain?Number(s.inject):'']
 const rows=[[...names,'is_cursor','reference_time_s','gw_Hz','phase_rad','h_plus','h_cross','H1_strain','L1_strain','site_lag_s','site_wave_time_s','site_h_plus','site_h_cross','DARM_strain','delta_Lx_m','delta_Lx_minus_Ly_m','processed_signal','noise','readout','y_TX_RX','X_first_generation'].join(',')]
 const times=new Set([0,m.duration,s.sec])
 const n=E.chain?Math.floor(m.duration*4096):2048
 for(let i=0;i<=n;i++)times.add(E.chain?i/4096:m.duration*(i/n))
 for(const t of [...times].sort((a,b)=>a-b)){
   const v=E.at(t),h=v.h,u=v.u
   const row=[...fixed,Number(t===s.sec),t,h.frequencyValid===false?'':h.f,h.phase,h.plus,h.cross,v.H1,v.L1,v.lag,u.clock,u.valid?u.plus:'',u.valid?u.cross:'',v.geoStrain,v.dx,v.delta,v.optical,v.noise,v.readout,v.y,v.X]
   rows.push(row.map(x=>typeof x==='number'&&!Number.isFinite(x)?'':x).join(','))
 }
 return rows.join('\r\n')+'\r\n'
}

;
// Inner-system locator, in a co-rotating planar display frame. Sun and planet
// radii and the triangle are enlarged separately. Nothing in this scene is
// fed back into the orbit interpolation, timing or detector response.
function buildSolar5(scene){
 const A=THREE, turns=2*Math.PI, R=11.8, az=.31
 const home={eye:V(-4.7,21.5,30.9),target:V(.64,0,1.53)}
 const point=(r,a,y=0)=>V(r*Math.sin(a),y,r*Math.cos(a))
 const earth={center:point(R,az),scale:.157,radius:5.8*.157}
 const space={center:point(R,az+Math.PI/9),scale:.189,radius:Math.sqrt(3)*3.6*.189}
 const anchor=route=>route==='space'?space:earth
 const labels=[]
 function tag(text,role,color){
   const entry={text,role,color,point:V()}
   labels.push(entry)
   return entry.point
 }
 const groundTag=tag('地球','ground','#95efff')
 const spaceTag=tag('太极编队','space','#ffd398')
 tag('太阳','sun','#ffe2ae').set(-2.31,1.23,0)
 const light=new A.PointLight(0xffefda,3.55,0,0)
 const ambient=new A.HemisphereLight(0xcdeaff,0x42597f,.8)
 const fill=new A.DirectionalLight(0xffebcf,0),rim=new A.DirectionalLight(0x69c9ff,0)
 fill.position.set(3,8,6);rim.position.set(-5,-1,-4)
 scene.add(light,ambient,fill,rim)
 let seed=912416
 function u(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
 function gauss(){return Math.sqrt(-2*Math.log(Math.max(1e-7,u())))*Math.sin(turns*u())}
 function group(parent){
   const q=new A.Group();parent.add(q);return q
 }
 const pathLayer=group(scene),astroLayer=group(scene),marks=group(scene)
 // Fixed sky directions and faint galactic dust. Stars have a point radius in
 // screen space to keep the background stable on the approach.
 const starCount=6300,starPos=[],power=[],tint=[]
 for(let i=0;i<starCount;i++){
   const azimuth=turns*u(),y=i<2500?2*u()-1:clamp(.102*gauss(),-.96,.96)
   const p=point(Math.sqrt(1-y*y),azimuth,y)
   if(i>=2500)p.applyAxisAngle(V(0,0,1),.33).applyAxisAngle(V(1,0,0),-.60)
   starPos.push(...p.multiplyScalar(157).toArray())
   const strength=u()**7
   power.push(i<2500?.67+2.18*strength:.44+1.17*strength)
   const c=new A.Color().setRGB(.68+.42*u(),.75+.2*u(),1)
   if(u()>.82)c.setRGB(1,.82,.63)
   tint.push(...c.multiplyScalar(.32+.63*strength).toArray())
 }
 const background=new A.BufferGeometry()
 background.setAttribute('position',new A.Float32BufferAttribute(starPos,3))
 background.setAttribute('power',new A.Float32BufferAttribute(power,1))
 background.setAttribute('tint',new A.Float32BufferAttribute(tint,3))
 const blend={value:1}
 const stars=new A.Points(background,new A.ShaderMaterial({
   transparent:true,depthWrite:false,blending:A.AdditiveBlending,uniforms:{blend},
   vertexShader:`
     attribute float power;attribute vec3 tint;varying vec3 light;
     void main(){light=tint;gl_PointSize=power;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
     varying vec3 light;uniform float blend;
     void main(){float r=length(gl_PointCoord-.5);
       gl_FragColor=vec4(light,.82*(1.-smoothstep(.0,.53,r))*blend);}`
 }))
 stars.frustumCulled=false;astroLayer.add(stars)
 // Textured emissive photosphere with local limb darkening.
 const solarTex={value:solar.sun.material.uniforms.uTexture.value}
 const sunR=1.62
 const sun=new A.Mesh(new A.SphereGeometry(sunR,84,50),new A.ShaderMaterial({
   uniforms:{map:solarTex},
   vertexShader:`
     varying vec3 n,eye;varying vec2 st;
     void main(){
       st=uv;n=normalMatrix*normal;
       vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;
       gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`
     uniform sampler2D map;
     varying vec3 n,eye;varying vec2 st;
     void main(){
       float z=clamp(dot(normalize(n),normalize(eye)),.0,1.);
       vec3 src=texture2D(map,st).rgb;
       float v=.66*src.r+.18*src.g+.16*texture2D(map,fract(st*3.)).r;
       vec3 base=mix(vec3(.93,.17,.006),vec3(1.,.95,.43),smoothstep(.1,.96,v));
       base*=.68+.34*sqrt(z);
       base+=vec3(.38,.10,.008)*pow(1.-z,2.);
       gl_FragColor=vec4(base,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }))
 scene.add(sun)
 // An optically thin corona, analytic falloff with a filament component.
 const halo=new A.Mesh(new A.PlaneGeometry(2,2),new A.ShaderMaterial({
   transparent:true,blending:A.AdditiveBlending,depthWrite:false,
   vertexShader:`
    varying vec2 xy;
    void main(){
      vec4 mid=modelViewMatrix*vec4(0,0,0,1.);
      xy=position.xy*6.5;
      mid.xy+=xy*1.62;gl_Position=projectionMatrix*mid;
    }`,
   fragmentShader:`
    varying vec2 xy;
    void main(){
      float r=length(xy),a=atan(xy.y,xy.x);
      float u=max(0.,r-1.);
      float braid=sin(15.*a+.8*sin(7.*a))+sin(32.*a-2.*u)+sin(53.*a+3.*u);
      float strands=abs(sin(58.*a+1.4*sin(43.*a)))+.6*abs(sin(163.*a));
      float rim=.7*exp(-18.*u)+.31*exp(-5.*u)+.15*exp(-1.68*u);
      float flare=max(0.,.87+.087*braid+.127*strands);
      vec3 field=vec3(1.,.47,.12)*rim*flare;
      field+=vec3(.55,.29,.09)*exp(-.74*u)*(.35+.075*braid+.079*strands);
      field+=vec3(.10,.038,.02)*exp(-20.*abs(xy.y))*exp(-.38*u);
      gl_FragColor=vec4(field*(1.-smoothstep(4.1,6.5,r)),1.);
    }`
 }))
 halo.frustumCulled=false;halo.renderOrder=2;astroLayer.add(halo)
 const planets=[]
 function addPlanet(name,orbit,radius,phase,period,tilt){
   const orig=solar.planets.find(p=>p.data.name===name).mesh
   const globe=new A.Mesh(new A.SphereGeometry(radius,48,28),new A.MeshStandardMaterial({map:orig.material.map,roughness:.9}))
   astroLayer.add(globe)
   globe.rotation.z=tilt;globe.rotation.y=phase
   planets.push({globe,orbit,phase,period,orig,radius,tag:tag(name,'planet','#bacfe6')})
 }
 addPlanet('水星',4.57,.24,-.92,87.97,.01)
 addPlanet('金星',8.54,.48,-2.03,224.70,-.04)
 addPlanet('火星',17.98,.394,2.27,686.98,.41)
 // Thin circular guides with ticks rather than misleading polygonal orbits.
 const strokes=[]
 function loop(radius,main){
   const count=400,positions=[],grades=[]
   for(let i=0;i<count;i++){
     const a=turns*i/count
     positions.push(point(radius,a))
     if(i%5===0)grades.push(point(radius+.055,a),point(radius+(i%20?.097:.211),a))
   }
   const mat=new A.LineBasicMaterial({color:main?0x73d2ec:0x78a7d0,transparent:true,depthWrite:false,opacity:main?.64:.37})
   const axis=new A.LineLoop(new A.BufferGeometry().setFromPoints(positions),mat)
   const scale=new A.LineSegments(new A.BufferGeometry().setFromPoints(grades),mat)
   pathLayer.add(axis,scale);strokes.push([mat,mat.opacity])
 }
 for(const r of [4.57,8.54,R,17.98])loop(r,r===R)
 const core=new A.BufferGeometry()
 core.setAttribute('position',new A.BufferAttribute(new Float32Array(3*69),3))
 const arc=new A.Line(core,new A.LineBasicMaterial({color:0xffbe6e,transparent:true,opacity:.78,depthWrite:false}))
 arc.frustumCulled=false;pathLayer.add(arc);strokes.push([arc.material,.78])
 // Deterministic, low-poly asteroid belt with a small spread in axis heights.
 const belt=new A.InstancedMesh(new A.IcosahedronGeometry(1,0),new A.MeshLambertMaterial({flatShading:true}),3400)
 const o=new A.Object3D(),rock=new A.Color()
 for(let i=0;i<belt.count;i++){
   const phi=u()*turns,rad=22.34+4.7*(u()+u()-1)+.68*Math.sin(2*phi)
   o.position.copy(point(rad,phi,.61*gauss()))
   const q=.006+.056*u()**3
   o.scale.set(q*(.8+u()),q*(.6+.41*u()),q*(.68+u()))
   o.rotation.set(u()*turns,u()*turns,u()*turns);o.updateMatrix();belt.setMatrixAt(i,o.matrix)
   belt.setColorAt(i,rock.setRGB(.39+.26*u(),.37+.21*u(),.35+.23*u()).multiplyScalar(.46+.46*u()))
 }
 astroLayer.add(belt)
 // The same WGS-84 mesh, orientation and illumination as the station scene.
 const terrestrialGroup=group(scene);terrestrialGroup.position.copy(earth.center)
 terrestrialGroup.scale.setScalar(earth.scale)
 const globe=gwEarth3d(terrestrialGroup,true)
 const fleet=group(scene);fleet.scale.setScalar(space.scale)
 const heads=[0,1,2].map(i=>{
   const body=group(fleet),orig=taiji.scNodes[i]
   for(const child of orig.children)if(child.isMesh)body.add(child.clone())
   const horns=orig.userData.mosa.map(z=>{const tube=z.clone();body.add(tube);return tube})
   const shell=new A.Mesh(new A.CylinderGeometry(.94,.97,.057,6),new A.MeshStandardMaterial({color:0xc9a361,roughness:.46,metalness:.52}))
   shell.position.y=.322;body.add(shell)
   const panel=new A.Mesh(new A.CylinderGeometry(.90,.90,.015,6),new A.MeshStandardMaterial({color:0x173968,roughness:.3,metalness:.3}))
   const interconnect=[]
   for(let j=-5;j<=5;j++){
     const x=j*.137,z=.88-Math.abs(x)/Math.sqrt(3)
     interconnect.push(V(x,.376,-z),V(x,.376,z))
     const y=j*.15,a=Math.min(.747,(.88-Math.abs(y))*Math.sqrt(3))
     interconnect.push(V(-a,.376,y),V(a,.376,y))
   }
   body.add(new A.LineSegments(new A.BufferGeometry().setFromPoints(interconnect),new A.LineBasicMaterial({color:0x508ab0,transparent:true,opacity:.38})))
   panel.position.y=.365;body.add(panel)
   body.scale.setScalar(.56)
   const dot=new A.Mesh(new A.SphereGeometry(.26,12,8),new A.MeshBasicMaterial({color:0xffdc9b,transparent:true}))
   dot.position.y=.46;body.add(dot)
   return {body,horns,dot}
 })
 const overviewDuplex=taijiDuplex(fleet)
 const frame=group(marks)
 const ringGlow=new A.MeshBasicMaterial({color:0x9dfbff,side:A.DoubleSide,transparent:true,depthWrite:false})
 for(let i=0;i<4;i++){
   const bracket=new A.Mesh(new A.RingGeometry(1.27,1.318,14,1,i*Math.PI/2+.489,.59),ringGlow)
   frame.add(bracket)
 }
 let lastDay=NaN
 function update(route,detail,g,sky,sats){
   const k=clamp(detail,0,1),span=(lo,hi)=>A.MathUtils.smoothstep(k,lo,hi)
   globe.update(sky)
   const flux=span(.11,.88)
   ambient.intensity=.8+1.8*flux
   fill.intensity=3.4*flux;rim.intensity=2.4*flux;light.intensity=3.55*(1-flux)
   solarTex.value=solar.sun.material.uniforms.uTexture.value
   const goal=anchor(route)
   if(g.day!==lastDay){
     lastDay=g.day
     // Evaluate the difference of projected barycentric longitudes using
     // the ground table's AU coordinates and the constellation's TCB day.
     const e=earth3data,rows=e.samples
     let lo=0,hi=rows.length-1
     while(hi-lo>1){const j=(lo+hi)>>1;if(rows[j][19]/86400<g.day)lo=j;else hi=j}
     const f=clamp((g.day*86400-rows[lo][19])/(rows[hi][19]-rows[lo][19]),0,1)
     const eq=V(...rows[lo].slice(23,26)).lerp(V(...rows[hi].slice(23,26)),f)
     const ep=viaRows(e.ec.flat(),eq)
     const center=V()
     for(let j=0;j<3;j++)center.add(V(...orbit3.pos(g.day,j)))
     const delta=Math.atan2(center.y,center.x)-Math.atan2(ep.y,ep.x)
     const alpha=Math.atan2(Math.sin(delta),Math.cos(delta))
     space.center.copy(point(R,az+alpha));fleet.position.copy(space.center)
     for(let j=0;j<69;j++){
       const p=point(R,az+alpha*j/68,.018)
       core.attributes.position.setXYZ(j,p.x,p.y,p.z)
     }
     core.attributes.position.needsUpdate=true
     groundTag.copy(earth.center).add(V(-.13,1.36,0))
     spaceTag.copy(space.center).add(V(.29,1.38,0))
     for(const p of planets){
       p.globe.position.copy(point(p.orbit,p.phase+turns*(g.day-120.75)*(1/p.period-1/365.256)))
       p.tag.copy(p.globe.position).add(V(0,p.radius+.28,0))
     }
   }
   for(const p of planets)if(p.globe.material.map!==p.orig.material.map&&p.orig.material.map){
     p.globe.material.map=p.orig.material.map;p.globe.material.needsUpdate=true
   }
   frame.position.copy(goal.center);frame.scale.setScalar(goal.radius)
   frame.quaternion.copy(camera.quaternion)
   ringGlow.color.set(route==='ground'?0x91ebff:0xffc77a)
   ringGlow.opacity=.91*(1-span(.17,.60))
   marks.visible=ringGlow.opacity>.003
   blend.value=1-span(.6,.95)
   strokes.forEach(([m,a])=>{m.opacity=a*(1-span(.40,.87))})
   pathLayer.visible=k<.87
   const positions=sats||g.p.map(v=>v.clone().multiplyScalar(10.8/3e9))
   overviewDuplex(positions,s.sec*m.f0,g,5.15-4.15*span(.15,.91))
   for(let j=0;j<3;j++){
     const {body,horns,dot}=heads[j]
     body.position.copy(positions[j])
     let index=0
     const pts=sats||g.p
     for(let l=0;l<3;l++)if(l!==j)horns[index++].quaternion.setFromUnitVectors(unitZ,pts[l].clone().sub(pts[j]).normalize())
     dot.material.opacity=.94*(1-span(.36,.76))
     dot.scale.setScalar(2.24-1.24*flux)

   }
 }
 return {home,anchor,labels,update}
}

;
// Synthetic relief, streams, roads and settlement lights. This scene never
// supplies elevation, location or propagation inputs to the detector model.
function terrain5(scene){
 const A=THREE,N=184,R=430,grid=new A.PlaneGeometry(2,2,N,N)
 grid.rotateX(-Math.PI/2)
 const noise=terrainTexture5(),bytes=noise.image.data
 const lin=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t)
 function rand(ix,iy){return bytes[(ix&255)+((iy&255)<<8)]/255}
 function value(x,z){
   const ix=Math.floor(x),iz=Math.floor(z),u=ease(x-ix),v=ease(z-iz)
   return lin(lin(rand(ix,iz),rand(ix+1,iz),u),lin(rand(ix,iz+1),rand(ix+1,iz+1),u),v)
 }
 // A mildly graded grid concentrates geometry around the observatory.
 const coord=k=>k*(24+(R-24)*Math.abs(k)**1.6)
 const position=grid.attributes.position
 for(let i=0;i<position.count;i++){
   const x=coord(position.getX(i)),z=coord(position.getZ(i))
   const mask=ease(Math.min(1,Math.max(0,(Math.hypot(x,z)-8.9)/30)))
   let p=(x-.58*z)*.044,q=(z+.58*x)*.026,t=0,w=.59
   for(let k=0;k<6;k++){
     const ridge=1-Math.abs(2*value(p+24,q+33)-1)
     t+=ridge*ridge*w
     const y=p*.76+q*.65
     q=2.14*(p*.65-q*.76)+31;p=2.14*y-4;w*=.504
   }
   // Keep the entire backdrop below the existing station slab.
   const ridgeMask=ease(Math.min(1,Math.max(0,(value(x*.017+11,z*.020+33)-.315)*2.42)))
   position.setXYZ(i,x,-.54-mask*(.32+8.3*(1-t)*ridgeMask+1.35*(1-t)),z)
 }
 grid.computeVertexNormals()
 const uniforms={uNoise:{value:noise},forest:{value:0},opacity5:{value:1}}
 const material=new A.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,toneMapped:false,
   vertexShader:`
     uniform float forest;
     varying vec3 P,N;
     void main(){
       P=position;
       float rel=mix(1.,.27,forest);
       P.y=(P.y+.54)*rel-.54;
       N=normalize(normal*vec3(rel,1.,rel));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
     }`,
   fragmentShader:`
   uniform float opacity5;
   varying vec3 P,N;
   ${terrainShader5}
   void main(){
     gl_FragColor=terrainColor5(P,N,length(cameraPosition-P));
     gl_FragColor.a*=opacity5;
     #include <colorspace_fragment>
   }`
 })
 const mesh=new A.Mesh(grid,material)
 mesh.name='Synthetic station surroundings'
 mesh.renderOrder=-10
 mesh.visible=false
 scene.add(mesh)
 return function update(site,detail){
   const t=Math.min(1,Math.max(0,(detail-.73)/.27))
   uniforms.forest.value=site==='L1'?1:0
   uniforms.opacity5.value=1-ease(t)
   mesh.visible=t<1
 }
}

// During descent both the globe shader and the near terrain mesh sample one
// immutable field in the same local station coordinates. This avoids replacing
// a blurred satellite map with unrelated procedural features in one frame.
let surveyNoise5
function terrainTexture5(){
 if(surveyNoise5)return surveyNoise5
 let state=41873
 const bytes=new Uint8Array(256*256)
 for(let i=0;i<bytes.length;i++){
   state=(Math.imul(1664525,state)+1013904223)>>>0
   bytes[i]=state>>>24
 }
 const noise=new THREE.DataTexture(bytes,256,256,THREE.RedFormat)
 noise.wrapS=noise.wrapT=THREE.RepeatWrapping
 noise.magFilter=THREE.LinearFilter;noise.minFilter=THREE.LinearMipmapLinearFilter
 noise.generateMipmaps=true;noise.needsUpdate=true
 return surveyNoise5=noise
}
const terrainShader5=`
   uniform sampler2D uNoise;
   uniform float forest;
   float noise5(vec2 p){return texture2D(uNoise,(p+.5)/256.).r;}
   float cells(vec2 p){return textureLod(uNoise,(floor(p)+.5)/256.,0.).r;}
   float ink(float d,float width){
     float a=max(.0001,.72*fwidth(d));
     return 1.-smoothstep(max(0.,width-a),width+a,abs(d));
   }
   float grid5(vec2 p){
     vec2 cell=abs(fract(p+.5)-.5)/max(vec2(.00001),fwidth(p));
     return 1.-smoothstep(.08,.85,min(cell.x,cell.y));
   }
   vec4 terrainColor5(vec3 P,vec3 N,float d){
     vec2 p=P.xz;
     float radius=length(p);
     float edge=1.-smoothstep(222.,413.,radius);
     float pixel=max(.0001,max(length(dFdx(p)),length(dFdy(p))));
     // A braided channel with steep banks in the dry site and a meander
     // with bright riparian woodland at the second site.
     float x=p.x,z=p.y;
     float river=25.+7.*sin(.089*z+.4)+3.8*sin(.15*z)+1.6*sin(.35*z+.4)
                +forest*(3.8*sin(.329*z)+1.65*sin(.74*z));
     float width=max(.19,1.07+.56*sin(z*.21+4.)+.48*sin(z*.084)) * (1.-.53*forest);
     float mainbank=abs(x-river)-width;
     float tributary=abs(.40*x+z+32.+1.62*sin(x*.59)+2.46*cos(x*.2))-.31;
     float bank=min(mainbank,max(tributary,x-river));
     float water=1.-smoothstep(-pixel*.4,pixel*.5,bank);
     mat2 rot=mat2(.827,.562,-.562,.827);
     vec2 q=rot*p;
     float base=noise5(q*.082);
     float coarse=noise5(rot*q*.324);
     float fine=noise5(p*1.07);
     float scrub=noise5(q*3.51);
     float grain=noise5(q*11.37);
     float tree=noise5(rot*q*23.51);
     float scale=.35*base+.26*coarse+.18*fine+.13*scrub+.08*grain;
     float slope=dot(normalize(N),normalize(vec3(-.5,.55,-.9)));
     float relief=1.-smoothstep(.63,.986,normalize(N).y);
     vec3 dry=mix(vec3(.099,.156,.177),vec3(.443,.385,.289),smoothstep(.25,.82,scale));
     vec3 pine=mix(vec3(.042,.111,.128),vec3(.146,.351,.265),smoothstep(.23,.80,scale));
     vec3 terrain=mix(dry,pine,forest);
     terrain=mix(terrain,vec3(.132,.305,.25),.59*(1.-smoothstep(.4,3.8,abs(bank))));
     terrain=mix(terrain,mix(vec3(.252,.251,.241),vec3(.092,.204,.178),forest),relief*.57);
     terrain*=.746+.23*coarse+.22*scrub+.21*(grain-.5)+.22*(tree-.5);
     terrain*=.71+.68*slope;
     // Irrigated patches and access roads follow a second, tilted grid.
     vec2 fp=mat2(.93358,.35837,-.35837,.93358)*p;
     vec2 uv=fp*vec2(.20,.315);
     float field=cells(uv+vec2(31,62));
     float lowlands=(1.-smoothstep(.13,.6,relief))*smoothstep(10.,16.,radius);
     float farm=smoothstep(.41,.76,coarse*.18+base*.42+field*.4)*lowlands*(1.-forest*.6)*(1.-smoothstep(.85,2.,pixel));
     vec2 area=fract(uv)-.5;
     float irrigated=(1.-smoothstep(.398,.445,length(area)))*step(.45,field);
     vec3 crop=mix(vec3(.14,.25,.215),vec3(.405,.348,.227),field);
     crop*=.79+.3*grain-.26*irrigated;
     terrain=mix(terrain,crop,farm*.8);
     terrain+=vec3(.058,.081,.078)*grid5(uv)*farm;
     vec3 stream=mix(vec3(.055,.141,.22),vec3(.106,.30,.363),fine*.52+.4*grain);
     terrain=mix(terrain,stream,water);
     terrain+=vec3(.169,.264,.242)*ink(bank,.073)*.51;
     float a=z-5.28+smoothstep(6.52,15.,abs(x))*(.19*x-1.09*sin(.21*x)-.92*sin(.074*x));
     float b=x+5.3+smoothstep(6.52,15.,abs(z))*(.234*z-1.01*sin(.202*z)-1.22*sin(.065*z));
     float c=z-24.-.46*x-.94*cos(.08*x)-1.29*sin(.273*x);
     float e=x+26.+.36*z-2.29*sin(.11*z);
     float highway=min(abs(c),abs(e));
     float roads=max(max(ink(a,.085),ink(b,.081)),ink(highway,.145));
     terrain=mix(terrain,vec3(.084,.14,.193),.87*roads);
     terrain+=vec3(.405,.415,.375)*max(max(ink(a,.019),ink(b,.020)),ink(highway,.048))*.66;
     float citydist=min(length(p-vec2(-34.,8.)),length(p-vec2(7.,27.)));
     float city=(1.-smoothstep(1.,12.5,citydist))*.54+smoothstep(7.,35.,radius)*smoothstep(.59,.95,base);
     float district=city*lowlands*(1.-water);
     vec2 village=fp*vec2(2.94,3.42);
     float house=cells(village);
     vec2 lot=abs(fract(village)-.5);
     float roof=1.-smoothstep(.125,.35,max(lot.x,lot.y));
     terrain+=district*(1.-smoothstep(.19,.55,pixel))*(vec3(.34,.33,.274)*roof*house+.122*grid5(village));
     // Sparse luminous points on the roads and in the villages.
     float dots=ink(highway,.107)*smoothstep(.71,1.,noise5(p*1.75))+.75*max(ink(a,.055),ink(b,.055))*smoothstep(.72,.99,noise5(p*2.04));
     float glow=roof*smoothstep(.815,.989,house)*district*(1.-smoothstep(.20,.49,pixel));
     float distant=(.4+.6*smoothstep(.165,.33,pixel))*smoothstep(.33,.89,fine)*smoothstep(.15,.62,coarse)*district;
     terrain+=vec3(1.,.729,.405)*(glow*1.18+distant*.43+dots*.75);
     float line5=grid5(p/20.)*(1.-smoothstep(.95,2.,pixel));
     float iso=abs(fract(P.y*mix(1.85,5.2,forest)+.52)-.5);
     float contour=1.-smoothstep(.005,.015+min(.09,.67*fwidth(P.y)),iso);
     terrain+=vec3(.11,.227,.254)*(.45*line5+.37*contour*relief);
     // Sightline and two survey rings around the real instrument geometry.
     float ring=max(ink(radius-13.,.026),ink(radius-32.,.035));
     float angle=atan(p.y,p.x+.00001);
     float longTicks=ink(fract(angle*3.819719+.5)-.5,.007)*ink(radius-13.,.36);
     float beacon=max(ink(radius-8.96,.037),longTicks);
     terrain+=vec3(.203,.62,.758)*(.57*ring+.75*beacon);
     vec2 corner=abs(p)-6.52;
     float shadow=max(max(corner.x,corner.y),(.7071068*(corner.x+corner.y+1.48)));
     terrain*= (.73+.22*smoothstep(6.,13.,radius))*(.49+.51*smoothstep(0.,1.45,shadow));
     terrain=mix(terrain,vec3(.057,.112,.177),.43*smoothstep(21.,260.,d));
     terrain=mix(terrain,vec3(.032,.088,.141),smoothstep(78.,325.,radius)*.68);
     // Palette defined in display space. Convert before Three's output pass.
     return vec4(pow(max(terrain,vec3(.001)),vec3(2.2)),edge);
   }
`

;
// A pose is a point of regard, a camera frame and a distance. Each transition
// changes coordinates by the same similarity transform for the focus and eye.
// Distance is interpolated in log space. No physics is integrated from scene units.
function routeCamera5(){
 const A=THREE,vecY=V(0,1,0),smooth=(x,a=0,b=1)=>A.MathUtils.smoothstep(x,a,b)
 const rotation=(x,y,z)=>new A.Quaternion().setFromRotationMatrix(new A.Matrix4().makeBasis(x,y,z))
 const aim=(eye,at=V(),up=vecY)=>({focus:at.clone(),d:eye.distanceTo(at),q:new A.Quaternion().setFromRotationMatrix(new A.Matrix4().lookAt(eye,at,up))})
 const fromSpec=k=>aim(k.eye,k.target)
 const mix=(a,b,t,pan=t,turn=t)=>({focus:a.focus.clone().lerp(b.focus,pan),q:a.q.clone().slerp(b.q,turn),d:a.d*Math.pow(b.d/a.d,t)})
 function frame(center,scale,q=new A.Quaternion()){
   const inv=q.clone().invert()
   const lift=p=>p.clone().multiplyScalar(scale).applyQuaternion(q).add(center)
   return {lift,scale,axis:vecY.clone().applyQuaternion(q),
     outer:u=>({focus:lift(u.focus),q:q.clone().multiply(u.q),d:u.d*scale}),
     inner:u=>({focus:u.focus.clone().sub(center).applyQuaternion(inv).divideScalar(scale),q:inv.clone().multiply(u.q),d:u.d/scale})}
 }
 function xyz(d){return V(d[0],d[2],-d[1])}
 function local(st){
   const x=xyz(st.u).normalize(),y=x.clone().cross(xyz(st.v)).normalize(),z=x.clone().cross(y).normalize()
   const q=rotation(x,y,z),k=5.8/6378137
   const origin=xyz(st.xyz).multiplyScalar(k).sub(V(-4,.52,4).applyQuaternion(q).multiplyScalar(500*k))
   return frame(origin,k*500,q)
 }
 function shots(route,p,state,event,solarStage,globe){
   const sp=route==='space',world=sp?'fleet':'earth',section=sp?'bench':'cavity'
   const at=event.at(s.sec),u=at.u
   const sats=constellation5(at.spaceWave??at.h,at.spaceView??event.space,m,at.orbit??g)
   const axis=sats[g.rx].clone().sub(sats[g.tx]).normalize()
   const norm=axis.clone().cross(vecY).normalize(),up=norm.clone().cross(axis).normalize()
   const zSpin=rotation(axis,up,norm)
   const arm=at.armView??event.ground
   const xArm=arm.proj(arm.x,u)*s.gain/m.peak
   const motion=clamp(.39*xArm,-.34,.34),end=4+8*.136*xArm
   // Both suspended optics stay rigid. Only the sectioned vacuum envelope
   // changes axial display scale, keeping the moving ETM as camera anchor.
   const enter=sp?0:smooth(p,2.38,2.88),k=.161
   const halfSpan=3.63+(1-enter)*((end+4-.86)/k-motion-7.26)/2
   const anchor=frame(V(end-k*(halfSpan+motion),.52,4),k)
   const reveal=smooth(p,2.32,2.69),inputSpan=2.27+(.86/k-2.27)*(1-enter)
   const armScale=(end+4)/(7.26+motion)
   const tripod=sp?frame(sats[g.rx],.152,zSpin):frame(V(-4+3.63*armScale,.52,4),armScale)
   const sphere=p>=2?null:sp?aim(V(3.5,16.5,14.8),V(0,0,.18)):fromSpec(globe.focus('both'))
   const site=sp?tripod.outer(aim(V(-9,12.7,12.9),V())):aim(V(11,12,15),V(-1,0,1))
   const instrument=fromSpec(insideEye4(sp,false)),zoom=fromSpec(insideEye4(sp,true))
   if(!sp)zoom.focus.x+=motion
   // User orbit is defined in the instantaneous camera frame; both layers inherit it.
   function adjust(pose){
     // Rotate around the station zenith through the approach. This keeps an
     // arbitrary azimuth (even several full turns) from swinging underground.
     const land=sp?0:smooth(p,1,1.34)*(1-smooth(p,2.42,3))
     const up=vecY.clone()
     if(land>0){
       const normal=(p<2?turn.axis:vecY).clone().applyQuaternion(pose.q.clone().invert())
       up.lerp(normal,land).normalize()
     }
     const pitch=state.pitch*(1-.59*land)
     const q=pose.q.clone().multiply(new A.Quaternion().setFromAxisAngle(up,state.yaw))
       .multiply(new A.Quaternion().setFromAxisAngle(V(1,0,0),pitch))
     return {...pose,q,d:pose.d*state.zoom}
   }
   let level,src,dst,view,turn,t=0,alpha=0,detail=0
   if(p<=1){
     level=0;src='solar';dst=world
     const anchor=solarStage.anchor(route),ratio=anchor.scale??anchor.radius/(sp?6.23538:5.8)
     turn=frame(anchor.center,ratio)
     t=smooth(p)
     const start=fromSpec(solarStage.home),dest=turn.outer(sphere)
     const mid=mix(start,dest,t,smooth(p,0,.47),smooth(p,.11,.76))
     // During the first half, get the selected body to the optical axis
     // before closing in on it. Keep the camera outside the solar photosphere.
     const guard=start.d*(1-smooth(p,.14,.58)),gap=Math.abs(mid.d-guard)
     const k=4*smooth(p,.16,.26)*(1-smooth(p,.54,.70))
     mid.d=Math.max(mid.d,guard)+(gap<k?(k-gap)**2/(4*k):0)
     view=adjust(mid);alpha=smooth(p,.715,.937)
     detail=smooth(p,.32,.84)
   }else if(p<2&&!sp){
     level=1;src='earth';dst='site';t=p-1
     turn=local(at.st)
     const far=turn.outer(aim(V(10,128,13),V(0,0,0)))
     const target=turn.outer(site)
     const over=far.q.clone().slerp(target.q,smooth(t,.52,1))
     // Start dropping only after the station is in the centre of the image.
     // The ground frame follows the two arms, including their heading on Earth.
     const q=sphere.q.clone().slerp(over,smooth(t,0,.55))
     const focus=sphere.focus.clone().lerp(target.focus,smooth(t,0,.335))
     const drop=smooth(t,.12,1)
     const d=(sphere.d-5.8)*Math.pow(target.d/(sphere.d-5.8),drop)+5.8*(1-smooth(t,0,.335))
     view=adjust({q,focus,d})
     detail=t
     const alt=view.d/turn.scale
     alpha=1-smooth(Math.log(alt),Math.log(108),Math.log(310))
   }else if(p<2){
     level=1;src='fleet';t=p-1
     view=adjust(mix(sphere,site,smooth(t),smooth(t,0,.76),smooth(t,.05,.95)))
     detail=smooth(t,.08,.83)
   }else if(!sp){
     // No alpha blending, no hidden handoff. Traverse the same instrument in
     // site coordinates, first down the X arm, then into the end chamber.
     level=p<3?2:3;src='site';t=p-level;detail=1
     const close=aim(V(-5.45,3.2,7.95),V(0,.68,0))
     const chamber=anchor.outer({...close,focus:close.focus.clone().add(V(halfSpan+motion,0,0))})
     const wide=anchor.outer(instrument),mirror=anchor.outer(zoom)
     if(p<=2.49){
       const u=smooth(p,2,2.49)
       view=adjust(mix(site,chamber,u,smooth(p,2,2.4),smooth(p,2.04,2.49)))
     }else if(p<3){
       const u=smooth(p,2.49,3)
       view=adjust(mix(chamber,wide,u,u,u))
     }else view=adjust(mix(wide,mirror,smooth(p-3)))
   }else if(p<3){
     level=2;src=sp?'fleet':'site';dst=section;t=p-2
     turn=tripod
     const inside=turn.outer(instrument),cameraPose=mix(site,inside,smooth(t),smooth(t,0,.86),smooth(t))
     // Approach the longitudinal cut, and ease back for the entire cutaway.
     cameraPose.d*=1-(sp?.22:.32)*Math.sin(Math.PI*t)**2
     view=adjust(cameraPose)
     alpha=smooth(t,.27,.76);detail=1
   }else{
     level=3;src=section;t=p-3
     view=adjust(mix(instrument,zoom,smooth(t),smooth(t),smooth(t)))
     detail=1
   }
   const parts=[]
   if(alpha<1)parts.push({key:src,pose:view,weight:1-alpha})
   if(alpha>0&&dst)parts.push({key:dst,pose:turn.inner(view),weight:alpha})
   return {parts,alpha,detail,level,t,at,sats,end,motion,anchor,halfSpan,reveal,inputSpan}
 }
 return {shots}
}

;
// Render at most two real-time 3D levels. Both cameras are derived from a
// single pose, including orbit offsets. Display blending never changes h(t).
function renderTour5(){
 const A=THREE,cam=routeCamera5(),cache={},labels=$('r-labels')
 const targets=[0,1].map(()=>new A.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,colorSpace:A.SRGBColorSpace}))
 const composite=new A.Scene(),ortho=new A.OrthographicCamera(-1,1,1,-1,0,1)
 const un={one:{value:targets[0].texture},two:{value:targets[1].texture},amount:{value:0},iris:{value:0},origin:{value:new A.Vector2()},aspect:{value:1}}
 const quad=new A.Mesh(new A.PlaneGeometry(2,2),new A.ShaderMaterial({
    uniforms:un,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 p;uniform sampler2D one;uniform sampler2D two;uniform float amount,iris,aspect;uniform vec2 origin;
      void main(){
        vec3 a=texture2D(one,p).rgb;
        if(amount>0.){
          float weight=amount;
          if(iris>0.){
            vec2 size=vec2(aspect,1.);
            float radius=length(max(origin,1.-origin)*size)*amount;
            float delta=length((p-origin)*size)-radius;
            weight=1.-smoothstep(-.0015,.0015,delta);
            a=mix(a,texture2D(two,p).rgb,weight);
            a+=vec3(.15,.52,.59)*(1.-smoothstep(.0,.003,abs(delta)))*sin(3.14159*amount);
          }else a=mix(a,texture2D(two,p).rgb,weight);
        }
        gl_FragColor=vec4(a,1.);
        #include <colorspace_fragment>
      }`
 }))
 quad.frustumCulled=false;composite.add(quad)
 function get(key){
   if(cache[key])return cache[key]
   const scene=newScene()
   let view
   if(key==='solar')view=buildSolar5(scene)
   else if(key==='earth')view=gwEarth3d(scene)
   else if(key==='site'){
     view={campus:gwSite3d(scene,true),land:terrain5(scene),arm:gwInside4(scene,false,true)}
     // Use a single lighting setup on both sides of the approach.
     for(const item of scene.children)if(item.isLight)item.intensity*=.65
   }
   else if(key==='fleet')view={update:spaceStage(scene,true)}
   else view={update:gwInside4(scene,key==='bench',true)}
   return cache[key]={scene,...view}
 }
 let w0,h0,top,bot,left,right,span
 function resize(){
   w0=innerWidth;h0=innerHeight
   const narrow=w0<=840,tiny=h0<580
   left=narrow?0:w0<1110?174:225
   right=narrow?0:w0<1110?233:282
   top=narrow?155:80;bot=narrow?188:136
   if(tiny){top=narrow?76:55;bot=95}
   span=Math.max(115,Math.min(h0-top-bot,(w0-left-right)*.88))
   const raw=renderer.getDrawingBufferSize(new A.Vector2()),cap=Math.min(1,2250/raw.x,1550/raw.y)
   for(const rt of targets)rt.setSize(Math.max(2,Math.round(raw.x*cap)),Math.max(2,Math.round(raw.y*cap)))
 }
 const nodes=[]
 function place(key,pose){
   const cam0=camera
   cam0.position.set(0,0,pose.d).applyQuaternion(pose.q).add(pose.focus)
   cam0.quaternion.copy(pose.q)
   cam0.near=Math.max(0.000025,Math.min(.045,pose.d/250))
   cam0.far=key==='site'?980:390
   cam0.fov=2*Math.atan(Math.tan(21*Math.PI/180)*h0/span)*180/Math.PI
   cam0.setViewOffset(w0,h0,(right-left)/2,(bot-top)/2,w0,h0)
   cam0.updateProjectionMatrix();cam0.updateMatrixWorld(true)
 }
 let occupied=[],count=0
 const stamp=(text,point,shade,alpha,offset=0)=>{
    if(alpha<.09)return; text=window.GWEnglish?.t(text)??text
    const pt=point.clone().project(camera)
    const x=(1+pt.x)*.5*w0,y=(1-pt.y)*.5*h0+offset,h=7+Array.from(text).reduce((a,c)=>a+(c.charCodeAt(0)>255?6:3.4),0)
    if(pt.z>1||pt.z< -1||x<left+h||x>w0-right-h||y<top-6||y>h0-bot+9||occupied.some(([u,v,d])=>Math.abs(u-x)<h+d+8&&Math.abs(y-v)<24))return
    let tag=nodes[count]
    if(!tag){tag=document.createElement('span');labels.appendChild(tag);nodes.push(tag)}
    occupied.push([x,y,h]);count++
    tag.hidden=false;tag.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-50%)'
    tag.style.opacity=alpha;tag.style.color=shade
    if(tag.textContent!==text)tag.textContent=text
 }
 const cyan='#97efff',warm='#ffcf88',cool='#cedeee'
 function annotate(part,v,R){
   const {key,weight:k}=part
   if(R.route==='space'&&v.level===2&&v.t>.27&&v.t<.77)return
   if(k<=.46)return
   const a=clamp((k-.46)/.54,0,1)
   const local=key==='site'&&R.p>2.32
   const label=(t,p,c=cyan,y=0,fade=1)=>stamp(t,local?v.anchor.lift(p):p,c,a*fade,y)
   if(key==='solar'){
     const small=w0<=840
     for(const o of [...get('solar').labels].sort((a,b)=>Number(b.role===R.route)-Number(a.role===R.route))){
       if(small&&(o.role==='sun'||o.text==='水星'))continue
       const y=small&&o.role==='ground'?17:small&&o.role==='space'?-22:-11
       label(o.text,o.point,o.color,y,1-v.detail)
     }
   }else if(key==='earth'){
     for(const id of [s.site,s.site==='H1'?'L1':'H1']){
       if(id===s.site&&v.level===1&&v.t>.40)continue
       const p=sky.sites[id].xyz,q=V(p[0],p[2],-p[1]).multiplyScalar(5.8/6378137)
       if(camera.position.clone().sub(q).dot(q)>0)label(id+' · '+stationText[id],q,id==='H1'?cyan:warm,id==='H1'?-31:30)
     }
   }else if(key==='site'&&!local){
     if(R.p>=1.85){
       label(v.at.det?'X 臂 · '+v.at.det.arm.Lx.toFixed(3)+' m':'X 臂 · 4 km',V(v.end,1.3,4),cyan,-14)
       label(v.at.det?'Y 臂 · '+v.at.det.arm.Ly.toFixed(3)+' m':'Y 臂 · 4 km',V(-4,1.3,v.at.det?.valid?-4-8*.136*s.gain*v.at.det.y/m.peak:-4),warm,-12)
       label('分束器',V(-4,.48,4),cool,29)
     }
   }else if(key==='fleet'){
     if(R.p<1.55){
       for(let i=0;i<3;i++)label((i+1)+' 号星 · 收发',v.sats[i].clone().add(V(0,.72,0)),cyan,-14)
     }else{
       const pos=v.sats[g.rx]
       label('双向收发',pos.clone().add(V(0,.78,0)),cyan,-12)
       if(R.p>1.78)for(let i=0;i<3;i++)if(i!==g.rx)label('双向激光',pos.clone().lerp(v.sats[i],.109),cool,-37)
     }
   }else if(key==='cavity'||local){
     label('端镜 · ETM',V(v.halfSpan-.04+v.motion,-.64,.28),cyan,25)
     label('输入镜 · ITM',V(-v.halfSpan,-.64,.25),warm,25)
     if(R.p<3.46){label('四级悬挂',V(v.halfSpan,3.53,.13),cool,-21);label('腔内光路',V(.1,.04,0),cyan,-30)}
     else{label('熔石英纤维',V(3.49+v.motion*.55,.97,.75),warm,-20);label('上一级悬挂质量',V(3.63,1.93,.1),cool,-17)}
   }else{
     label('GRS 内的检验质量',V(2.85,.88,.23),warm,-42)
     if(R.p<3.53){
       label('收发望远镜',V(-4.5,1.12,.1),cyan,-37)
       label('光学平台',V(-.82,.06,-.6),cool,-94)
       if(span<510)label('星间 · 参考 · 检验质量读出',V(-.11,.4,1.6),cool,48)
       else{
         label('星间读出',V(-1.32,.4,1.6),cyan,38)
         label('参考读出',V(-.11,.4,1.6),'#9efdd6',78)
         label('检验质量读出',V(1.18,.4,1.6),'#d6bdff',38)
         label('同星光纤',V(.75,1,-1.64),'#9efdd6',-60)
       }
     }else{label('传感器壳体',V(3.5,-.12,.54),cool,28);label('测量光往返',V(1.46,.36,.1),'#d6bdff',30)}
   }
 }
 function draw(R,E,measured){
   if(w0!==innerWidth||h0!==innerHeight)resize()
   const current=E.advanced?E.at(s.sec):null
   const sceneSky=current?.sk??sky,sceneG=current?.orbit??g
   // Distant meshes are only needed when flying through that scale.
   const sol=R.p<=1?get('solar'):null
   const globe=R.p<2&&R.route==='ground'?get('earth'):null
   sol?.update(R.route,0,sceneG,sceneSky)
   const v=cam.shots(R.route,R.p,R,E,sol,globe),o=v.at
   occupied=[];count=0
   un.iris.value=R.route==='space'&&v.level===2?1:0
   un.aspect.value=w0/h0
   const state=[]
   const owners=[[composite,'tour-compositor']]
   for(let i=0;i<v.parts.length;i++){
      const part=v.parts[i],k=part.key,view=get(k)
      place(k,part.pose)
      if(un.iris.value&&k==='fleet'){
        const pt=v.sats[g.rx].clone().project(camera)
        un.origin.value.set((pt.x+1)*.5,(pt.y+1)*.5)
      }
      if(k==='solar')view.update(R.route,v.detail,sceneG,sceneSky,v.sats)
      else if(k==='earth')view.update(E.geo?sceneSky:{...sky,field:false},v.level===1?v.t:0)
      else if(k==='site'){
         const scale=.136*s.gain/m.peak,det=o.armView??E.ground
         const kit=view.arm.rig
         kit.position.copy(v.anchor.lift(V()));kit.scale.setScalar(v.anchor.scale)
         view.arm(o.u,det,m,sceneG,sceneSky,Number.isFinite(o.u.clock)?o.u.clock:0,{halfSpan:v.halfSpan,inputSpan:v.inputSpan})
         view.campus({reveal:v.reveal,dx:det.proj(det.x,o.u)*scale,dy:det.proj(det.y,o.u)*scale,phase:o.u.phase,field:s.field})
         view.land(s.site,v.level===1?v.t:1)
      }else if(k==='fleet')view.update(o.spaceWave??o.h,o.spaceView??E.space,m,sceneG,sceneSky)
      else if(k==='cavity')view.update(o.u,o.armView??E.ground,m,sceneG,sceneSky,Number.isFinite(o.u.clock)?o.u.clock:0)
      else view.update(o.spaceWave??o.h,o.spaceView??E.space,m,sceneG,sceneSky,o.spaceWave?.valid?o.spaceWave.clock:o.spaceWave?0:s.sec,measured)
      if(v.level===1&&R.route==='ground'&&v.t>.40&&v.t<.85&&i===0){
        const xyz=sky.sites[s.site].xyz
        const point=k==='earth'?V(xyz[0],xyz[2],-xyz[1]).multiplyScalar(5.8/6378137):V(-4,.52,4)
        const fraction=A.MathUtils.smoothstep(v.t,.40,.70)
        stamp(s.site+' · '+stationText[s.site],point,s.site==='H1'?cyan:warm,1,(s.site==='H1'?-31:30)*(1-fraction)-26*fraction)
      }
      annotate(part,v,R)
      owners.push([view.scene,'tour-'+k],[targets[i],'target-'+i])
      renderer.setRenderTarget(targets[i])
      renderer.render(view.scene,camera)
      state.push({assembly:view.arm?.joins??view.update?.joins,section:k==='site'?{halfSpan:v.halfSpan,reveal:v.reveal,etm:v.anchor.lift(V(v.halfSpan+v.motion,0,0)).toArray(),end:v.end}:null,readout:measured?.read,tm_m:measured?.recv,key:k,weight:part.weight,distance:part.pose.d,eye:camera.position.toArray(),q:camera.quaternion.toArray(),focus:part.pose.focus.toArray()})
   }
   for(let j=count;j<nodes.length;j++)nodes[j].hidden=true
   // Never bind a retired texture to an unused second sampler.
   un.two.value=targets[v.parts.length>1?1:0].texture
   un.amount.value=v.parts.length>1?v.alpha:0
   gpu30.show(owners)
   renderer.setRenderTarget(null);renderer.setViewport(0,0,w0,h0);renderer.render(composite,ortho)
   return state
 }
 return {resize,draw}
}

;