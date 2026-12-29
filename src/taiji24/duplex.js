// The two beams share a telescope. Their separation and the moving markers are
// for legibility only. Only the white pulse uses the selected one-way delay.
function taijiDuplex(scene,snapshot=false){
 const cone=new THREE.ConeGeometry(.092,.325,12),ball=new THREE.SphereGeometry(.055,12,8)
 const pulse=snapshot?new THREE.Mesh(new THREE.SphereGeometry(.138,16,12),new THREE.MeshBasicMaterial({color:0xfffce3})):null
 if(pulse){scene.add(pulse);pulse.name='Taiji-selected-pulse'}
 const paths=Array.from({length:6},(_,j)=>{
   const i=j>>1,reverse=!!(j%2),a=reverse?(i+1)%3:i,b=reverse?i:(i+1)%3
   const color=reverse?0xffb455:0x55e1ff
   const beam=bar(scene,.018,color,.9),glow=bar(scene,.049,color,.2)
   const arrow=new THREE.Mesh(cone,new THREE.MeshBasicMaterial({color:reverse?0xffce84:0x98f4ff}))
   const point=new THREE.Mesh(ball,new THREE.MeshBasicMaterial({color:reverse?0xffefce:0xc7fcff}))
   const name='Taiji-'+(a+1)+'-'+(b+1)
   beam.name=name;arrow.name=name+'-direction';point.name=name+'-flow'
   scene.add(arrow,point)
   return {i,a,b,beam,glow,arrow,point}
 })
 return (pos,clock,g,magnify=1)=>{
   const normal=pos[1].clone().sub(pos[0]).cross(pos[2].clone().sub(pos[0])).normalize()
   const timing=snapshot&&(s.shot!=null||s.flight)
   if(pulse)pulse.visible=s.shot!=null
   for(const {i,a,b,beam,glow,arrow,point} of paths){
      const dir=pos[b].clone().sub(pos[a]).normalize()
      const offset=normal.clone().cross(dir).multiplyScalar(.057)
      const from=pos[a].clone().addScaledVector(dir,.85).add(offset)
      const to=pos[b].clone().addScaledVector(dir,-.85).add(offset)
      connect(beam,from,to);connect(glow,from,to)
      beam.scale.x=beam.scale.z=magnify
      beam.material.opacity=timing?.38:.95
      glow.material.opacity=timing?.06:.23
      arrow.quaternion.setFromUnitVectors(unitY,dir)
      arrow.position.lerpVectors(from,to,.412)
      point.position.lerpVectors(from,to,THREE.MathUtils.euclideanModulo(.18+clock*.43,1))
      point.visible=!timing
      arrow.scale.setScalar(timing?.7:innerWidth<=840?1.42:1.1)
      if(pulse?.visible&&a===g.tx&&b===g.rx){
        pulse.position.lerpVectors(from,to,clamp(s.shot/g.delay,0,1))
      }
   }
 }
}

