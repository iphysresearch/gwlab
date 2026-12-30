// v1.1: the complete site, terrain, buildings and arms share one TT-gauge
// deformation matrix. `display` is an explicit visual exaggeration only.
// +x / −z 两臂用不同颜色标识，色彩与光点速度不代表激光波长或实际传播时间。
function gwSite3d(scene,embedded=false) {
  const T = THREE, pi = Math.PI, h = .52;
  const deform = globalThis.groundDeformation11;
  const group = (parent,x=0,y=0,z=0,ry=0) => {
    const o=new T.Group(); o.position.set(x,y,z); o.rotation.y=ry; parent.add(o); return o;
  };
  const base=group(scene); base.name='Ground interferometer · cutaway';
  const hemi=new T.HemisphereLight(0xcde6ff,0x738895,1.4);
  const sun=new T.DirectionalLight(0xffebcb,2.05);
  sun.position.set(4,12,5);
  const rim=new T.DirectionalLight(0x80caff,1.6);
  rim.position.set(-6,5,-8); base.add(hemi,sun,rim);
  let seed=82304;
  function rand(){seed=(1664525*seed+1013904223)>>>0; return seed/4294967296}
  const plate=new T.MeshStandardMaterial({color:0xffffff,metalness:.24,roughness:.54});
  const matte=new T.MeshStandardMaterial({color:0xffffff,roughness:.96,flatShading:true});
  const lit=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const geo={
    block:new T.BoxGeometry(1,1,1),
    drum:new T.CylinderGeometry(.5,.5,1,16),
    pine:new T.CylinderGeometry(.06,.5,1,7)
  };
  // Batch static detail by parent so mirror stations and arm lengths remain independent.
  const batches = new Map(), temp=new T.Object3D();
  function part(parent,shape,mat,c,x,y,z,w,d,l,ry=0,rz=0) {
    const id=parent.id+'-'+shape+'-'+mat.id;
    if(!batches.has(id))batches.set(id,{parent,g:geo[shape],mat,parts:[]});
    temp.position.set(x,y,z);temp.scale.set(w,d,l);
    temp.rotation.set(0,ry,rz,'YXZ');temp.updateMatrix();
    batches.get(id).parts.push([temp.matrix.clone(),new T.Color(c)]);
  }
  const box=(p,c,x,y,z,w,d,l,ry=0,m=plate)=>part(p,'block',m,c,x,y,z,w,d,l,ry);
  const drum=(p,c,x,y,z,r,d,m=plate)=>part(p,'drum',m,c,x,y,z,r*2,d,r*2);
  const tube=(p,c,x,y,z,r,len,m=plate)=>part(p,'drum',m,c,x,y,z,r*2,len,r*2,0,pi/2);
  function flush(){
    for(const {parent,g,mat,parts} of batches.values()){
      const mesh=new T.InstancedMesh(g,mat,parts.length);
      parts.forEach(([M,c],i)=>{mesh.setMatrixAt(i,M);mesh.setColorAt(i,c)});
      parent.add(mesh);
    }
    batches.clear();
  }
  const pavement=0x506374,blue=0x243b50,white=0xc4d6df,silver=0x8caabd,glass=0x1c4659;
  // A chamfered terrain tile. Its canvas is a procedurally generated local surface map.
  const R=6.52, C=1.48;
  const shape=new T.Shape();
  [[-R+C,-R],[R-C,-R],[R,-R+C],[R,R-C],[R-C,R],[-R+C,R],[-R,R-C],[-R,-R+C]]
    .forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x,-z));
  shape.closePath();
  function slab(y,thick,scale,color) {
    const g=new T.ExtrudeGeometry(shape,{depth:thick,bevelSize:.025,bevelThickness:.018,bevelSegments:1});
    g.rotateX(-pi/2);
    const m=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.16,roughness:.72}));
    m.scale.set(scale,1,scale);m.position.y=y;m.receiveShadow=true;base.add(m);
  }
  slab(-.49,.32,1,0x1b3144);
  slab(-.151,.025,1.003,0x547888);
  slab(-.108,.077,1,0x203d50);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d'), k=canvas.width/(2*R);
  c.setTransform(k,0,0,k,512,512);
  function paint(x,z,w,d,col){c.fillStyle=col;c.fillRect(x,z,w,d)}
  paint(-R,-R,2*R,2*R,'#344f49');
  for(let i=0;i<58;i++) {
    paint(rand()*13-7,rand()*13-7,.28+rand()*3,.23+rand()*3,rand()<.45?'#193a3e28':'#85a47410');
  }
  // Low contrast patches and survey lines stay behind the illuminated optical paths.
  for(let i=0;i<11500;i++)paint(rand()*13.1-6.55,rand()*13.1-6.55,.01+rand()*.05,.01+rand()*.033,rand()<.5?'#0a20272c':'#ced89015');
  for(let i=-6;i<=6;i++) {
    paint(i,-R,.008,2*R,'#96c9cf1d');paint(-R,i,2*R,.008,'#96c9cf1d');
  }
  function road(x,z,len,angle,width=.33) {
    c.save();c.translate(x,z);c.rotate(angle);
    paint(0,-width*.65,len,width*1.3,'#626e6c');
    paint(0,-width*.54,len,width*1.08,'#1e3038');
    for(const j of [-1,1])paint(0,width*.45*j-.006,len,.012,'#a9c0b6');
    for(let j=.08;j<len-.08;j+=.28)paint(j,-.008,.14,.016,'#afaf87');
    c.restore();
  }
  road(-5.2,5.28,11.8,0,.37);road(-5.3,-6.54,11.85,pi/2,.38);
  road(-3.28,-5.4,8.7,pi/2);road(-3.28,3.28,8.67,0);
  road(5.37,3.26,2.03,pi/2);road(-5.32,-5.36,2.07,0);
  road(-5.25,1.8,2,0,.23);road(-2.43,3.24,2.1,pi/2,.23);
  for(const [x,z,w,d] of [[-4,4,3.18,3.07],[4,4,2.75,1.4],[-4,-4,1.4,2.72]]){
    paint(x-w/2,z-d/2,w,d,'#687879');paint(x-w/2+.07,z-d/2+.07,w-.14,d-.14,'#50636b');
  }
  paint(-4.25,-3.05,.52,6.1,'#1f3c43');
  paint(-3.05,3.74,6.1,.52,'#1f3c43');
  for(let i=0;i<13;i++){
    paint(1.31+i*.19,4.71,.016,.33,'#91aeaa');paint(-5.1,-2.5+i*.19,.33,.016,'#91aeaa');
  }
  function shade(x,z,rx,rz,alpha=.38) {
    c.save();c.translate(x,z);c.scale(rx,rz);
    const fade=c.createRadialGradient(0,0,.1,0,0,1);
    fade.addColorStop(0,'rgba(0,12,24,'+alpha+')');fade.addColorStop(1,'rgba(0,12,24,0)');
    paint(-1,-1,2,2,fade);c.restore();
  }
  shade(-4.1,3.95,2.15,1.83,.62);
  shade(-4.13,-4.08,.91,1.46,.62);
  shade(3.95,3.92,1.4,.89,.62);
  // Small groups of conifers establish scale without obscuring the two arms.
  const colors=[0x31584f,0x447765,0x355b53,0x436950,0x2b594e];
  for(const [x0,z0,rx,rz,n] of [[-1.9,-4.7,.82,1,27],[1.25,-5.45,2.36,.42,26],[4.7,-3.6,.68,1.7,29],
    [5.6,-.7,.35,1.65,20],[4.35,1.94,.94,.4,14],[-1.5,.58,.67,1.4,16],[-6.03,.34,.22,3.6,29],[.22,5.98,3.9,.18,28],[1.3,-2.44,.66,.44,9]]){
    for(let i=0;i<n;i++){
      const a=rand()*pi*2,r=Math.sqrt(rand()),x=x0+rx*r*Math.cos(a),z=z0+rz*r*Math.sin(a);
      if(Math.abs(x)+Math.abs(z)>11.17)continue;
      const v=.10+rand()*.28,w=v*(.46+rand()*.2);
      shade(x-.18*v,z-.25*v,w*1.38,w,.4);
      part(base,'pine',matte,colors[Math.floor(rand()*colors.length)],x,v*.5,z,w,v,w,a);
    }
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const terrain=new T.ShapeGeometry(shape);
  for(let i=0;i<terrain.attributes.position.count;i++){
    const p=terrain.attributes.position;terrain.attributes.uv.setXY(i,.5+p.getX(i)/(2*R),.5+p.getY(i)/(2*R));
  }
  terrain.rotateX(-pi/2);base.add(new T.Mesh(terrain,new T.MeshStandardMaterial({map:texture,roughness:.98})));
  // Laboratory buildings, windows, roof trim and ventilation units.
  function hall(p,x,z,w,d,height) {
    box(p,pavement,x,.052,z,w+.085,.1,d+.085);
    box(p,white,x,.074+height*.5,z,w,height,d);
    box(p,blue,x,.095+height,z,w+.048,.055,d+.048);
    box(p,silver,x,.134+height,z,w+.005,.036,d+.005);
    for(let t=-1;t<=1;t+=2) {
      box(p,glass,x,height*.67+.1,z+t*(d/2+.006),w*.85,.074,.018);
      box(p,glass,x+t*(w/2+.006),height*.67+.1,z,.018,.074,d*.84);
      for(let i=1;i<Math.ceil(w/.18);i++)box(p,silver,x-w*.47+i*w*.94/Math.ceil(w/.18),height*.51+.075,z+t*(d/2+.018),.018,height,.015);
    }
    for(let i=0;i<Math.ceil(w/.33);i++) {
      const a=x-w*.36+i*.28;
      box(p,pavement,a,.18+height,z,.15,.065,.18);
      drum(p,blue,a,.217+height,z,.054,.012);
    }
  }
  const origin=group(base,-4,0,4);
  box(origin,pavement,0,.046,0,2.1,.084,2.12);
  hall(origin,-.90,-.83,.89,.82,.47);
  hall(origin,.66,.88,.96,.53,.38);
  hall(origin,-.84,.86,.57,.46,.31);
  for(let i=0;i<3;i++) {
    drum(origin,blue,-1.26+i*.23,.24,-.23,.088,.4);
    drum(origin,white,-1.26+i*.23,.456,-.23,.099,.042);
  }
  drum(origin,blue,0,.13,0,.53,.14);
  drum(origin,silver,0,.222,0,.423,.091);
  drum(origin,0x35566a,0,.284,0,.35,.046);
  const optic=new T.Mesh(new T.BoxGeometry(.52,.49,.04),new T.MeshStandardMaterial({
    color:0xd2f5ff,emissive:0x568293,emissiveIntensity:.35,transparent:true,opacity:.65,roughness:.18,metalness:.08
  }));
  optic.position.set(0,h,0);optic.rotation.y=pi/4;origin.add(optic);
  box(origin,0xdaf8ff,0,h+.249,0,.55,.031,.07,pi/4);
  box(origin,0xbfdce2,0,h-.249,0,.55,.031,.07,pi/4);
  box(origin,blue,-1.10,.325,0,.55,.46,.38);
  tube(origin,white,-.85,h,0,.133,.21);
  tube(origin,0xfff3c8,-.39,h,0,.021,.79,lit);
  box(origin,glass,0,.34,.99,.3,.63,.2);
  box(origin,0x89dcfc,0,h,.875,.19,.16,.035,0,lit);
  box(origin,0xe2fbff,0,h,.47,.026,.025,.94,0,lit);
  // Soft additive glints at optical surfaces. No post-processing pass required.
  const glow=document.createElement('canvas');glow.width=glow.height=64;
  const gc=glow.getContext('2d'), grad=gc.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.22,'rgba(255,255,255,.48)');
  grad.addColorStop(.55,'rgba(255,255,255,.14)');grad.addColorStop(1,'rgba(255,255,255,0)');
  gc.fillStyle=grad;gc.fillRect(0,0,64,64);const aura=new T.CanvasTexture(glow);
  function glint(p,x,y,z,color,size) {
    const m=new T.Sprite(new T.SpriteMaterial({map:aura,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.84,toneMapped:false}));
    m.position.set(x,y,z);m.scale.setScalar(size);p.add(m);return m;
  }
  glint(origin,.018,h,.02,0xfff7d7,.78);
  function arm(angle,color,hot,side) {
    const host=group(origin,0,0,0,angle),end=group(host,8),rail=group(host);
    // The pipe is sectioned along its length so that light propagation remains visible.
    box(rail,pavement,.5,.052,0,.983,.092,.37);
    tube(rail,silver,.502,.287,0,.102,.942);
    for(const z of [-.134,.134])box(rail,blue,.5,.334,z,.947,.056,.043);
    for(let i=0;i<16;i++) {
      const cx=.063+i*.057;
      box(rail,0x7e97a6,cx,.169,0,.014,.206,.332);
      tube(rail,blue,cx,.287,0,.119,.0106);
      if(i%2===0)box(rail,color,cx,.215,side*.175,.009,.021,.024,0,lit);
    }
    for(const q of [.098,.922]) {
      tube(rail,blue,q,.331,0,.161,.048);
      for(const a of [-1,1])tube(rail,white,q+a*.026,.331,0,.173,.005);
    }
    box(rail,color,.501,h,0,.992,.046,.047,0,lit);
    box(rail,hot,.501,h+.022,0,.992,.019,.018,0,lit);
    const halo=new T.Mesh(new T.BoxGeometry(.987,.13,.13),new T.MeshBasicMaterial({
      color,transparent:true,opacity:.14,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
    }));
    halo.position.set(.5,h,0);rail.add(halo);
    const flashes=new T.InstancedMesh(geo.block,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),8);
    flashes.frustumCulled=false;host.add(flashes);
    box(end,blue,0,.066,0,1.26,.128,.99);
    box(end,silver,0,.165,0,1.1,.1,.84);
    hall(end,.414,0,.37,.76,.55);
    box(end,blue,.072,.405,0,.246,.455,.45);
    tube(end,0x6d8598,.042,h,0,.286,.105);
    tube(end,white,-.019,h,0,.231,.04);
    tube(end,color,-.049,h,0,.175,.026,lit);
    tube(end,hot,-.066,h,0,.106,.012,lit);
    for(const z of [-.38,.38]) {
      box(end,white,-.18,.35,z,.65,.32,.083);
      box(end,color,-.18,.526,z,.67,.042,.093,0,lit);
    }
    box(end,color,.398,.633,0,.444,.044,.823,0,lit);
    const spark=glint(end,-.093,h,0,color,.93);
    return (extension,phase)=>{
      const L=8*(1+extension);
      rail.scale.x=L;end.position.x=L;
      for(let i=0;i<8;i++){
        const back=i>=4, t=phase/(2*pi)*.35+(i%4)/4;
        const f=t-Math.floor(t),u=back?1-f:f;
        temp.position.set(.18+(L-.34)*u,h+(back?-.019:.027),back?-.015:.015);
        temp.rotation.set(0,0,0);temp.scale.set(.136,.046,.047);temp.updateMatrix();
        flashes.setMatrixAt(i,temp.matrix);
      }
      flashes.instanceMatrix.needsUpdate=true;
      spark.scale.setScalar(.86+.09*Math.cos(phase));
    };
  }
  // A single moving two-mirror assembly replaces the X-arm proxy in the tour.
  // The site itself, including the Y arm, still uses the original strain tensor.
  const alongX=embedded?()=>{}:arm(0,0x23e5ff,0xc3fbff,1);
  if(embedded){
    box(origin,pavement,4,.042,0,7.92,.082,.53)
    box(origin,blue,8.11,.068,0,1.07,.129,1.07)
    hall(origin,8.476,0,.32,.72,.55)
  }
  const alongZ=arm(pi/2,0xff9c31,0xffeba7,-1);
  flush();
  // Apply the same local TT-gauge transform to every object below `base`.
  // The pivot is the beam splitter at (-4, 4), so the station remains fixed.
  // A legacy {dx,dy} state is accepted as diagonal fractional arm strain.
  function setDeformation(state={}) {
    if(!deform)return;
    const t=state.tensor||{xx:2*(state.dx||0),xy:2*(state.dxy||0),yy:2*(state.dy||0)};
    const M=deform.around(deform.matrix(t,{display:state.display??1}),[-4,4]);
    base.matrixAutoUpdate=false;
    base.matrix.set(M.a,0,M.b,M.tx, 0,1,0,0, M.c,0,M.d,M.tz, 0,0,0,1);
    base.updateMatrixWorld(true);
  }
  return s=>{
    setDeformation(s);
    if(embedded){
      base.visible=s.reveal<1
      base.matrix.elements[13]=-s.reveal*s.reveal*19
      base.matrixWorldNeedsUpdate=true
    }
    // The global matrix already moves the arm pipes and their end stations.
    // Keep this callback for laser pulse animation only, avoiding double strain.
    alongX(0,s.phase);alongZ(0,s.phase);
  };
}

;