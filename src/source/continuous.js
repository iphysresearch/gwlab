// Single triaxial neutron star, exaggerated equatorial ellipticity.
// Continuous emission at twice the spin frequency. No metric solution.
function gwCW3d(scene) {
  const root=new THREE.Group();
  root.name='GW · rotating neutron star';
  scene.add(root);
  const tau=2*Math.PI;
  const phase={value:0};
  const paint = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `;
  function add(parent, geometry, opts, order = 0) {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial(opts));
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  }
  const lines = {transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, forceSinglePass: true};
  // Quadrupole phase sketch. With increasing phase the crests move outwards.
  // This is neither a potential well nor a 3-D embedding of a GR metric.
  const wave = add(root,new THREE.PlaneGeometry(1,1,192,110),{
    ...lines,uniforms:{phase},
    vertexShader:`
      uniform float phase;
      varying vec3 polar;
      void main() {
        float a = uv.x*6.2831853, r = .04+12.0*uv.y;
        float w = 2.*a - phase + 2.34*r;
        float h = .37*cos(w)*smoothstep(.9,3.5,r)*(1.-.55*uv.y);
        vec3 v = vec3(r*cos(a), h-.08, -r*sin(a));
        polar = vec3(a,r,w);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec3 polar;
      // Anti-aliased isolines on the displaced surface.
      float line(float u, float width) {
        float px = max(fwidth(u), .00001);
        float d = abs(fract(u+.5)-.5)/px;
        return (1.-smoothstep(.05,width+.45,d))*(1.-smoothstep(.18,.43,px));
      }
      void main() {
        float a = polar.x, r=polar.y, w=polar.z;
        float t = .5+.5*cos(w);
        float edge = smoothstep(2.63,3.7,r)*(1.-smoothstep(5.45,11.9,r));
        float contour = line(w/3.14159265,1.0);
        float mesh = max(.72*line(a*7.63944,.53),line(r*2.3,.55));
        float sh = pow(abs(cos(w)),6.);
        float alpha = edge*(.012+.078*sh+.21*mesh+.48*contour);
        vec3 hue = mix(vec3(.16,.26,.53),vec3(.12,.54,.72),t);
        gl_FragColor=vec4(hue,alpha);
        ${paint}
      }`
  },1);
  wave.frustumCulled = false;

  const rotor=new THREE.Group();
  root.add(rotor);
  const surface = new THREE.SphereGeometry(1,96,64);
  const stellarFrame=new THREE.Group();
  stellarFrame.scale.set(3.06,2.05,2.32);
  rotor.add(stellarFrame);
  // Persistent texture in the body frame. The magnetic spots are visual
  // orientation cues and do not drive the gravitational radiation.
  const sphereVertex=`
    varying vec3 n,eyeN,ray;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      n=normal;
      eyeN=normalMatrix*normal;
      ray=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`;
  add(stellarFrame,surface,{
    transparent:true, depthWrite:true,
    vertexShader:sphereVertex,fragmentShader:`
      varying vec3 n,eyeN,ray;
      float hash(vec3 p){
        p=fract(p*.1031); p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec3 p){
        vec3 u=fract(p);u=u*u*(3.-2.*u);p=floor(p);
        return mix(mix(mix(hash(p),hash(p+vec3(1,0,0)),u.x),
                       mix(hash(p+vec3(0,1,0)),hash(p+vec3(1,1,0)),u.x),u.y),
                   mix(mix(hash(p+vec3(0,0,1)),hash(p+vec3(1,0,1)),u.x),
                       mix(hash(p+vec3(0,1,1)),hash(p+vec3(1,1,1)),u.x),u.y),u.z);
      }
      void main(){
        vec3 x=normalize(n);
        float mu=clamp(dot(normalize(eyeN),normalize(ray)),0.,1.);
        vec3 q=x*4.9;
        float warp=noise(q*1.3);
        float grain=.48*noise(q*3.3+warp)+.32*noise(q*10.)+.2*noise(q*23.);
        float temp=smoothstep(.21,.83,.67*grain+.33*warp);
        float pole=abs(dot(x,normalize(vec3(.40,.89,.16))));
        float cap=pow(pole,30.);
        vec3 c=mix(vec3(.016,.069,.25),vec3(.24,.82,1.52),temp);
        c+=cap*vec3(1.4,1.45,1.5);
        c+=vec3(.68,1.1,1.45)*pow(1.-mu,3.);
        gl_FragColor=vec4(c,1.);
        ${paint}
      }`
  },3);
  // The thin scattering halo follows the projected ellipsoidal limb.
  for(const k of [1.045,1.14,1.28]){
    const shell=add(stellarFrame,surface,{
      transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,
      uniforms:{brightness:{value:.23/(1+6*(k-1))}},
      vertexShader:sphereVertex,fragmentShader:`
        varying vec3 n,eyeN,ray;
        uniform float brightness;
        void main(){
          float mu=abs(dot(normalize(eyeN),normalize(ray)));
          gl_FragColor=vec4(.18,.58,1.,brightness*smoothstep(0.,.54,mu));
          ${paint}
        }`
    },4);
    shell.scale.setScalar(k);
  }
  // Rotation axis and signed rotation arrow. The long equatorial axis is
  // shown on the rotating body, independently of the wavefront overlay.
  const up = new THREE.Vector3(0,1,0);
  const axisMaterial=new THREE.MeshBasicMaterial({color:0xe8f8ff});
  const markerMaterial=new THREE.MeshBasicMaterial({color:0xffcd73});
  function marker(parent,geometry,mat,x,y,z) {
    const obj=new THREE.Mesh(geometry,mat);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  marker(root,new THREE.CylinderGeometry(.015,.015,9.7,12),axisMaterial,0,.15,0);
  marker(root,new THREE.ConeGeometry(.111,.41,20),axisMaterial,0,5.18,0);
  const markGeom=new THREE.SphereGeometry(.087,16,12);
  for(const sign of [-1,1]){
    marker(rotor,markGeom,markerMaterial,sign*3.44,0,0);
    marker(rotor,new THREE.CylinderGeometry(.016,.016,.44,8),markerMaterial,sign*3.24,0,0).rotation.z=Math.PI/2;
  }
  const arcPoints=[];
  const a0=-.4,a1=4.23;
  for(let j=0;j<=70;j++){
    const a=a0+(a1-a0)*j/70;
    arcPoints.push(new THREE.Vector3(.72*Math.cos(a),3.63,-.72*Math.sin(a)));
  }
  marker(root,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPoints),72,.018,7,false),markerMaterial,0,0,0);
  const last=arcPoints[arcPoints.length-1];
  const tip=marker(root,new THREE.ConeGeometry(.086,.27,15),markerMaterial,last.x,last.y,last.z);
  tip.quaternion.setFromUnitVectors(up,new THREE.Vector3(-Math.sin(a1),0,-Math.cos(a1)));
  return function updateCW(s) {
    const p=(Number.isFinite(s.phase)?s.phase:0)%(2*tau);
    phase.value=p;
    rotor.rotation.y=p*.5;
    wave.visible=!!s.field;
  };
}

;