// WGS 84 a,f from https://earth-info.nga.mil/?action=wgs84&dir=wgs84.
// Graticule and the original day map share *geodetic* latitudes. The camera
// is independent of the sidereal rotation in the ground-response model.
function gwEarth3d(scene,surfaceOnly=false) {
 const R=5.8, a=6378137, f=1/298.257223563, e2=f*(2-f)
 const mesh=solar.planets.find(o=>o.data.name==='地球').mesh
 const submap=name=>mesh.children.find(o=>o.material?.uniforms?.[name])?.material.uniforms[name]?.value
 const ecef=v=>V(v[0],v[2],-v[1])
 const ll=(lon,lat)=>{let u=lon*Math.PI/180,v=lat*Math.PI/180;return V(Math.cos(v)*Math.cos(u),Math.sin(v),-Math.cos(v)*Math.sin(u))}
 const geo=new THREE.SphereGeometry(R,224,144)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
   const y=pos.getY(i)/R,k=1/Math.sqrt(1-e2*y*y)
   pos.setXYZ(i,pos.getX(i)*k,R*y*k*(1-e2),pos.getZ(i)*k)
 }
 pos.needsUpdate=true
 const uniforms={day:{value:null},cloud:{value:null},night:{value:null},ready:{value:0},sunDir:{value:V(-.93,.36,.4)}}
 // Draw the detailed approach only during a multi-scale flight. The base
 // globe and the solar system inset keep the original material at zero.
 const flight5={uNoise:{value:terrainTexture5()},forest:{value:0},approach5:{value:0},
   siteOrigin5:{value:V()},stationAxes5:{value:new THREE.Matrix3()}}
 Object.assign(uniforms,flight5)
 const paint=`
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 `
 const vertex=`
 varying vec3 unitNormal;
 varying vec2 st;
 varying vec3 toEye;
 void main(){
   st=uv;
   unitNormal=normal;
   vec4 p=modelMatrix*vec4(position,1.);
   toEye=cameraPosition-p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
 const earth=new THREE.Mesh(geo,new THREE.ShaderMaterial({
   uniforms,vertexShader:vertex,
   fragmentShader:`
   varying vec3 unitNormal;
   varying vec2 st;
   varying vec3 toEye;
   uniform sampler2D day,cloud,night;
   uniform float ready;
   uniform vec3 sunDir;
   uniform float approach5;
   uniform vec3 siteOrigin5;
   uniform mat3 stationAxes5;
   ${terrainShader5}
   vec3 survey5(vec3 globe,vec3 ray){
     // Intersect the viewing ray with the same X/Z station frame as the
     // relief mesh. At low grazing angles blend toward the curved surface.
     vec3 eye=stationAxes5*(cameraPosition-siteOrigin5)+vec3(-4.,.52,4.);
     vec3 dir=stationAxes5*ray;
     float plane=-mix(3.1,1.32,forest);
     float fraction=clamp((eye.y-plane)/max(.01,dir.y),.90,1.10);
     float flatMix=smoothstep(.4,.60,approach5);
     vec3 hit=eye-dir*mix(1.,fraction,flatMix);
     vec2 p=hit.xz;
     float r=length(p);
     float pix=max(.001,max(length(dFdx(p)),length(dFdy(p))));
     // Low-frequency synthetic relief bridges the native map resolution
     // and the local landscape. All chart lines have antialiased widths.
     mat2 turn=mat2(.75,.66,-.66,.75);
     vec2 q=turn*p;
     float a=noise5(q*.0021),b=noise5(p*.0084),c=noise5(q*.0327);
     float f=noise5(p*.137),g=noise5(q*.6);
     float cont=.36*a+.3*b+.17*c+.1*f+.07*g;
     float hill=1.-abs(2.*noise5(turn*q*.008+cont*.89)-1.);
     float footprint=smoothstep(.35,.63,approach5);
     vec3 sand=mix(vec3(.014,.025,.037),vec3(.152,.117,.073),smoothstep(.17,.82,cont));
     vec3 wood=mix(vec3(.009,.025,.036),vec3(.037,.141,.090),smoothstep(.19,.82,cont));
     vec3 regional=mix(sand,wood,forest)*(.36+hill*.39+f*.24+g*.24);
     float villages=smoothstep(.595,.95,b)*smoothstep(.5,.87,f);
     regional+=vec3(.138,.080,.027)*villages;
     vec3 base=globe*mix(vec3(.40,.53,.68),vec3(.102,.183,.26),footprint);
     base*=.45+.38*cont+.32*hill+.32*f;
     regional=mix(base,regional,mix(.1,.86,smoothstep(.36,.6,approach5)));
     float grids=grid5(p/800.)*.6+grid5(p/200.)*(1.-smoothstep(8.,26.,pix))*.52+
                 grid5(p/50.)*(1.-smoothstep(1.3,6.4,pix))*.28;
     regional+=vec3(.043,.115,.168)*grids;
     float range=ink(r-480.,.80)+ink(r-180.,.28)+ink(r-74.,.12);
     regional+=vec3(.09,.36,.51)*range*.64;
     vec4 inner=terrainColor5(hit,vec3(0.,1.,0.),length(eye-hit));
     float cover=(1.-smoothstep(138.,410.,r))*smoothstep(.39,.635,approach5);
     vec3 ground=mix(regional,inner.rgb,cover);
     // An illuminated locator at the vertex bridges the last few pixels
     // between the vector marker and the fully rendered interferometer.
     float vertex=length(p-vec2(-4.,4.))/pix;
     vec3 pin=mix(vec3(.14,.84,1.),vec3(1.,.62,.14),forest);
     ground+=pin*(.75*exp(-vertex*vertex/5.)+.25*exp(-vertex*vertex/41.));
     float amount=smoothstep(.28,.565,approach5);
     return mix(globe,ground,amount);
   }
   float gridline(float x){
     return 1.-smoothstep(.04,.95,abs(fract(x+.5)-.5)/max(.0001,fwidth(x)));
   }
   void main(){
     vec3 n=normalize(unitNormal),v=normalize(toEye);
     // Retain a soft ambient term even when the site is on the night side.
     vec3 sun=normalize(sunDir);
     float mu=dot(n,sun), incidence=clamp(dot(n,v),0.,1.);
     float lit=smoothstep(-.18,.26,mu);
     vec3 rgb=texture2D(day,st).rgb;
     float sea=smoothstep(.012,.066,rgb.b-rgb.r)*smoothstep(.004,.064,rgb.b-rgb.g);
     vec3 ocean=vec3(.006,.038,.098)+vec3(.04,.2,.4)*rgb.b;
     vec3 land=rgb*vec3(.78,.91,.98);
     vec3 color=mix(land,ocean,.84*sea);
     float clouds=smoothstep(.075,.94,texture2D(cloud,st).r)*.43;
     color=mix(color,vec3(.84,.925,1.),clouds);
     color*=vec3(.24,.34,.53)+.42*lit+.51*max(0.,mu);
     color+=vec3(.12,.19,.23)*sea*pow(max(dot(v,reflect(-sun,n)),0.),38.);
     vec3 city=texture2D(night,st).rgb;
     color+=vec3(.82,.53,.23)*pow(max(0.,city.r),2.)*(1.-lit)*.78;
     color=mix(vec3(.012,.051,.11),color,ready);
     float lines=max(gridline(st.x*24.),gridline(st.y*12.));
     float eq=gridline(st.y-.5);
     color=mix(color,vec3(.35,.69,.86),(.072*lines+.10*eq)*smoothstep(.1,.7,incidence));
     float edge=1.-incidence;
     color+=vec3(.055,.25,.64)*pow(edge,3.6)+vec3(.10,.41,.58)*pow(edge,12.);
     if(approach5>.28)color=survey5(color,toEye);
     gl_FragColor=vec4(color,1.);
     ${paint}
   }`
 }))
 scene.add(earth)
 const atm=new THREE.Mesh(new THREE.SphereGeometry(R*1.085,180,116),new THREE.ShaderMaterial({
   side:THREE.BackSide,transparent:true,depthWrite:false,
   blending:THREE.AdditiveBlending,vertexShader:vertex,
   fragmentShader:`
   varying vec3 toEye,unitNormal;
   void main(){
     float k=abs(dot(normalize(toEye),normalize(unitNormal)));
     float halo=smoothstep(.0,.44,k);
     gl_FragColor=vec4(.026,.30,.90,.5*pow(halo,3.));
     ${paint}
   }`
 }))
 atm.scale.y=1-f;scene.add(atm)
 const mat=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1})
 function tube(curve,parent,color,width,alpha){
   const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,64,width,8,false),mat(color,alpha))
   parent.add(mesh);return mesh
 }
 const ray=new THREE.Raycaster(),N=V(0,1,0)
 const ids=['H1','L1'],sites={},targets=[]
 const mix = new THREE.Group(); scene.add(mix)
 function createSites(params){
   for(const id of ids){
     const tint=id==='H1'?'#83faff':'#ffc66e'
     const loc=ecef(params[id].xyz).multiplyScalar(R/a)
     const up=V(loc.x,loc.y/(1-e2),loc.z).normalize()
     const hub=new THREE.Group()
     hub.position.copy(loc).addScaledVector(up,.032)
     hub.quaternion.setFromUnitVectors(N,up);scene.add(hub)
     const dot=new THREE.Mesh(new THREE.SphereGeometry(.085,16,10),mat(0xfffbee));hub.add(dot)
     for(const [size,width,color,alpha] of [[.139,.042,tint,1],[.224,.013,0x04182a,.85],[.267,.011,tint,.89]]){
       const o=new THREE.Mesh(new THREE.TorusGeometry(size,width,8,40),mat(color,alpha))
       o.rotation.x=Math.PI*.5;hub.add(o)
     }
     const active=new THREE.Mesh(new THREE.RingGeometry(.304,.33,50),mat(tint,.9))
     active.rotation.x=-Math.PI*.5;hub.add(active)
     const hit=new THREE.Mesh(new THREE.SphereGeometry(.39,12,8),mat(0xffffff,0))
     hit.material.colorWrite=false;hit.userData.site=id;hub.add(hit);targets.push(hit)
     sites[id]={loc,up,tint,hub,active}
   }
   const p=sites.H1.hub.position,q=sites.L1.hub.position
   const guide=new THREE.CatmullRomCurve3(Array.from({length:41},(_,i)=>{
     const t=i/40
     return p.clone().lerp(q,t).normalize().multiplyScalar(p.length()*(1-t)+q.length()*t+.30*Math.sin(Math.PI*t))
   }))
   tube(guide,mix,0x082333,.051,.37)
   tube(guide,mix,0xfff6cd,.023,1)
 }
 // Orthogonal wavefront sections. k points *away* from the source.
 const fronts=new THREE.Group();scene.add(fronts)
 const cyan=0x82e5ff,tip=0xffdb99
 for(const z of [-1.9,0,1.9]){
   const o=new THREE.Mesh(new THREE.RingGeometry(5.21,6.68,168),mat(cyan,z===0?.046:.026))
   o.material.side=THREE.DoubleSide;o.position.z=z;fronts.add(o)
   const edge=new THREE.Mesh(new THREE.RingGeometry(6.65,6.68,168),mat(cyan,z===0?.56:.29))
   edge.position.z=z;edge.material.side=THREE.DoubleSide;fronts.add(edge)
 }
 for(let j=0;j<6;j++){
   const alpha=j*Math.PI/3
   const v=V(6.41*Math.cos(alpha),6.41*Math.sin(alpha),0)
   const stem=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,4.54,8),mat(tip,.67))
   stem.rotation.x=Math.PI*.5;stem.position.copy(v)
   const head=new THREE.Mesh(new THREE.ConeGeometry(.102,.33,12),mat(tip,.96))
   head.rotation.x=-Math.PI*.5;head.position.copy(v);head.position.z=-2.37
   fronts.add(stem,head)
 }
 // A fallback for a camera aligned almost exactly with the incident direction.
 const axis=new THREE.ArrowHelper(V(0,0,-1),V(0,0,8.7),2.7,tip,.40,.14)
 fronts.add(axis)
 const focus=station=>{
   const anchor=sites[station]
   const center=anchor?anchor.up:ll(-104,38.5)
   return {eye:center.clone().multiplyScalar(anchor?14.2:21.9),target:V()}
 }
 function update(sky,approach=0){
   if(sky.sun)uniforms.sunDir.value.copy(ecef(sky.sun))
   uniforms.day.value=mesh.material.map
   uniforms.cloud.value=submap('cloudMap')||null
   uniforms.night.value=submap('nightMap')||null
   uniforms.ready.value=uniforms.day.value?1:0
   if(surfaceOnly){fronts.visible=false;return}
   if(!sites.H1)createSites(sky.sites)
   flight5.approach5.value=approach
   if(approach>0&&flight5.site!==sky.selected){
     const st=sky.sites[sky.selected]
     if(st){
       const x=ecef(st.u).normalize(),up=x.clone().cross(ecef(st.v)).normalize()
       const z=x.clone().cross(up).normalize()
       flight5.stationAxes5.value.set(x.x,x.y,x.z,up.x,up.y,up.z,z.x,z.y,z.z).multiplyScalar(a/(R*500))
       flight5.siteOrigin5.value.copy(sites[sky.selected].loc)
       flight5.forest.value=sky.selected==='L1'?1:0
       flight5.site=sky.selected
     }
   }
   const fade=1-THREE.MathUtils.smoothstep(approach,0,.44)
   for(const group of [mix,fronts]){
     if(group.userData.fade!==fade){
       group.visible=fade>0
       group.traverse(q=>{if(q.material){
         q.userData.initialAlpha??=q.material.opacity
         q.material.opacity=q.userData.initialAlpha*fade
         if(!q.material.transparent&&fade<1){q.material.transparent=true;q.material.needsUpdate=true}
       }})
       group.userData.fade=fade
     }
   }
   fronts.visible=!!sky.field&&fade>0
   if(fronts.visible)fronts.quaternion.setFromUnitVectors(V(0,0,1),ecef(sky.n).normalize())
   const up=V(0,1,0).applyQuaternion(camera.quaternion)
   const right=V(1,0,0).applyQuaternion(camera.quaternion)
   for(const id of ids){
     const info=sites[id],vis=info.up.dot(camera.position.clone().sub(info.loc))>.015
     info.active.visible=sky.selected===id
     info.hub.visible=vis&&approach<.62
     const size=1-THREE.MathUtils.smoothstep(approach,.04,.62)
     info.hub.scale.setScalar(Math.max(1e-4,size))
     info.hub.position.copy(info.loc).addScaledVector(info.up,.032*size)
     if(approach>0)continue
     const rp=info.hub.position
     const key='earth-'+id
     const side=id==='H1'?-1:1
     const unit=-rp.clone().applyMatrix4(camera.matrixWorldInverse).z*2/(innerHeight*camera.projectionMatrix.elements[5])
     const offset=.32+unit*(side<0?6:33)
     const anchor=rp.clone().addScaledVector(up,-side*offset).addScaledVector(right,side*11*unit)
     mark(key,id==='H1'?'H1 · Hanford':'L1 · Livingston',anchor,info.tint)
     const elem=document.getElementById('gw-label-'+key)
     if(elem){
       if(!vis)elem.hidden=true
       if(info.elem===elem&&info.tagState===info.active.visible)continue
       info.tagState=info.active.visible
       elem.style.background='rgba(5,20,34,.9)'
       elem.style.border='1px solid '+info.tint+(info.active.visible?'af':'66')
       elem.style.fontWeight='600';elem.style.letterSpacing='.01em'
       elem.style.padding='3px 8px';elem.style.borderRadius='5px'
       info.elem=elem
     }
   }
 }
 function pick(ndc,cam){
   // Labels are part of the pick area but never eat native orbit gestures.
   const x=(1+ndc.x)*innerWidth/2,y=(1-ndc.y)*innerHeight/2
   for(const id of ids){
     const label=sites[id]?.elem
     if(!label||label.hidden)continue
     const b=label.getBoundingClientRect()
     if(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return id
   }
   ray.setFromCamera(ndc,cam)
   const hit=ray.intersectObjects(targets,false).find(v=>sites[v.object.userData.site].hub.visible)
   return hit?.object.userData.site||null
 }
 return {update,focus,pick}
}

;
const solar=window.__solar,taiji=window.__taiji,renderer=solar.renderer
const $=id=>document.getElementById('gw-'+id),root=document.getElementById('gw')
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.015,600)
const controls=new OrbitControls(camera,$('hit'))
controls.enableDamping=true;controls.dampingFactor=.11;controls.enablePan=true;controls.minDistance=1.6;controls.maxDistance=75
solar.labelRenderer.domElement.classList.add('gw-solarlayer')
taiji.labelRenderer.domElement.classList.add('gw-solarlayer')
const skyMat=new THREE.PointsMaterial({size:.051,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:.86})
const skyGeom=new THREE.BufferGeometry()
{
 let seed=111,rand=()=>((seed=seed*16807%2147483647)/2147483647),a=[],b=[]
 for(let i=0;i<9000;i++){
   const th=T*rand(), y=2*rand()-1,r=70+50*rand(),d=Math.sqrt(1-y*y)
   a.push(r*d*Math.cos(th),r*y,r*d*Math.sin(th))
   const st=rand()**4*.82+.042;b.push(st*.75,st*.86,st)
 }
 skyGeom.setAttribute('position',new THREE.Float32BufferAttribute(a,3));skyGeom.setAttribute('color',new THREE.Float32BufferAttribute(b,3))
}