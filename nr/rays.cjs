// From a GWLab checkout: node nr/rays.cjs
// WASM smoke + analytic null rays + paired integration steps on the public data.
// Uses only built-in Node modules. No writes, browser, or remote dependencies.
'use strict'
const assert=require('node:assert/strict')
const {readFileSync:read}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const sha=x=>require('node:crypto').createHash('sha256').update(x).digest('hex')
const wasm=read('nr/dynamic.wasm')
const E=new WebAssembly.Instance(new WebAssembly.Module(wasm),{}).exports
const folder=process.argv[2]||'nr/bundle'
const metadata=JSON.parse(read(folder+'/clock.json'))
const N=metadata.nodes||41
const nt=metadata.times.length, n=N*N*((N+1)/2), stride=11*n
assert.equal(E.layout(N,nt),stride)
const grid=new Int16Array(E.memory.buffer,E.grid(),stride*nt)
const clock=new Float64Array(E.memory.buffer,E.clockptr(),nt)
const output=new Float64Array(E.memory.buffer,E.info(),5)
const result={wasm:sha(wasm),analytic:{},steps:[.115,.0575]}
const add=(a,b,r=1)=>a.map((x,i)=>x+r*b[i])
const scale=(a,r)=>a.map(x=>r*x)
const norm=a=>Math.hypot(...a)
const unit=a=>scale(a,1/norm(a))
const diff=(a,b)=>norm(add(a,b,-1))
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const camera=(frames,t,yaw,tilt)=>{
  const [ca,sa,ct,st]=[Math.cos(yaw),Math.sin(yaw),Math.cos(tilt),Math.sin(tilt)]
  E.setup(frames,t,ca,sa,ct,st,.01,1)
  const eye=[sa*st,ca*st,ct],right=[ca,-sa,0],down=[sa*ct,ca*ct,-st]
  return {start:scale(eye,5),direction:(x,y)=>unit(add(add(scale(eye,-1),right,x),down,y))}
}
function probe(x,y,h){
  const fate=E.probe(x,y,h)
  const [t,r,...pos]=output
  assert.ok(fate>=0&&fate<=2&&t>=-1e-8&&r>=0&&r<=5.000001&&Number.isFinite(norm(pos)))
  return {fate,t,r,pos}
}
function synthetic(lapse,drift=0){
  clock.set([0,16])
  grid.fill(0,0,2*stride)
  for(let j=0;j<2;j++) for(let i=0;i<n;i++){
    const a=j*stride+11*i
    const alpha=lapse(clock[j],(Math.floor(i/N)%N-(N-1)/2)*12/(N-1))
    grid[a]=alpha*8192
    grid[a+1]=alpha*drift*8192
    grid[a+4]=grid[a+7]=grid[a+9]=8192
    assert.ok(Math.abs(grid[a]/8192-alpha)<1e-13)
  }
}
const views=[[0,Math.PI/2],[.8,.35],[1.7,2.4]],points=[[0,0],[.27,.62],[-.7,.9],[1.6,-.45],[-1.22,-1.08]]
// For a homogeneous lapse the exact distance parameter is integral alpha dt.
// Optional homogeneous x shift beta = drift * alpha checks the sign convention.
for(const [label,a,k,drift] of [['flat',1,0,0],['timeLapse',.5,1/32,0],['timeLapseShift',.5,1/32,.125]]){
  synthetic(t=>a+k*t,drift)
  const S=t=>a*t+.5*k*t*t
  let maxPosition=0,maxExitError=0,maxDirectionDeg=0,escaped=0,initial=0
  for(const [yaw,tilt] of views) for(const t of [2.371,15.771]){
    const {start,direction}=camera(2,t,yaw,tilt)
    for(const [x,y] of points) for(const h of result.steps){
      const d=add(direction(x,y),[drift,0,0]),p=probe(x,y,h)
      const b=dot(start,d),q=dot(d,d)
      const exit=(-b+Math.sqrt(b*b+q*(5.1**2-25)))/q
      const distance=S(t)-S(p.t)
      maxPosition=Math.max(maxPosition,diff(p.pos,add(start,d,distance)))
      if(exit>S(t)){
        initial++; assert.equal(p.fate,2); assert.ok(Math.abs(p.t)<1e-8)
      }else{
        escaped++; assert.equal(p.fate,0)
        assert.ok(Math.abs(distance-exit)<1e-8)
        maxExitError=Math.max(maxExitError,Math.abs(norm(p.pos)-5.1))
        maxDirectionDeg=Math.max(maxDirectionDeg,360/Math.PI*Math.asin(.5*diff(unit(p.pos),unit(add(start,d,exit)))))
      }
    }
  }
  assert.ok(maxPosition<1e-8&&maxExitError<1e-8&&maxDirectionDeg<1e-6&&initial&&escaped)
  result.analytic[label]={initial,escaped,maxPosition,maxExitError,maxDirectionDeg}
}
// Rindler coordinates yield flat spacetime with a nonzero spatial lapse gradient.
// This checks the momentum evolution, not just kinematics with constant p.
{
  const k=5/256,A=.75
  synthetic((t,y)=>A+k*y)
  const t=4.1,{start,direction}=camera(2,t,0,Math.PI/2)
  const errors=result.steps.map(h=>Math.max(...points.map(([x,y])=>{
    const d=direction(x,y)
    const Y=start[1]+A/k,den=Math.cosh(k*t)-d[1]*Math.sinh(k*t)
    const s=Y*Math.sinh(k*t)/den
    const p=probe(x,y,h)
    assert.equal(p.fate,2)
    return diff(p.pos,[s*d[0],Y/den-A/k,start[2]+s*d[2]])
  })))
  assert.ok(errors[0]<1e-4&&errors[1]<.4*errors[0])
  result.analytic.rindler={maxPositions:errors,order:Math.log2(errors[0]/errors[1])}
}
const bundle=read(folder+'/'+metadata.file)
assert.equal(sha(bundle),metadata.sha256)
assert.equal(bundle.length,metadata.bytes)
result.metric=metadata.sha256
const bytes=gunzipSync(bundle), L=grid.length
assert.equal(bytes.length,2*L)
clock.set(metadata.times)
for(let f=0;f<11;f++) for(let i=0;i<n;i++){
  let value=0
  for(let t=0;t<nt;t++){
    const j=(t*11+f)*n+i
    value=(value+bytes[j]+256*bytes[L+j])<<16>>16
    grid[t*stride+11*i+f]=value
  }
}
// A ray launched in the reflection plane remains there. Reflected pairs
// launched above and below it have identical fates and mirrored endpoints.
{
  let maxZ=0,maxMirror=0,rays=0,pairs=0
  for(const t of [10.3,metadata.peaks['5'],metadata.times.at(-1)]){
    camera(nt,t,0,Math.PI/2)
    for(const h of result.steps) for(let i=-30;i<=30;i++){
      const x=i*.09
      maxZ=Math.max(maxZ,Math.abs(probe(x,0,h).pos[2]))
      rays++
      if(i%5===0){
        const p=probe(x,.475,h),q=probe(x,-.475,h)
        assert.equal(p.fate,q.fate)
        maxMirror=Math.max(maxMirror,Math.abs(p.t-q.t),diff(p.pos,[q.pos[0],q.pos[1],-q.pos[2]]))
        pairs++
      }
    }
  }
  assert.ok(maxZ<1e-12&&maxMirror<1e-10)
  result.symmetry={rays,maxZ,pairs,maxMirror}
}
// Compare common departures from the finite 5.1 M sphere. The sky is textured
// by the unit position on this sphere, not by an asymptotic momentum.
const angles=[],timing=[],radii=[],samples=[]
const matrix=()=>Array.from({length:3},()=>[0,0,0])
const stats=matrix()
const quantiles=arr=>{
  arr.sort((a,b)=>a-b)
  return [.5,.9,.99,1].map(q=>arr[Math.floor(q*(arr.length-1))])
}
for(const time of [10.3,metadata.peaks['5'],metadata.times.at(-1)]) for(const [yaw,tilt] of views){
  camera(nt,time,yaw,tilt)
  const counts=matrix()
  for(let j=-7;j<=7;j++) for(let i=-12;i<=12;i++){
    const [p,q]=result.steps.map(h=>probe(i*.18,j*.18,h))
    counts[p.fate][q.fate]++
    stats[p.fate][q.fate]++
    for(const ray of [p,q]) if(ray.fate===0) assert.ok(Math.abs(norm(ray.pos)-5.1)<1e-8)
    if(p.fate===0&&q.fate===0){
      angles.push(360/Math.PI*Math.asin(.5*diff(unit(p.pos),unit(q.pos))))
      timing.push(Math.abs(p.t-q.t))
      radii.push(Math.abs(norm(p.pos)-5.1))
    }
  }
  samples.push({time,yaw,tilt,counts})
}
const total=stats.flat().reduce((a,b)=>a+b),agreement=(stats[0][0]+stats[1][1]+stats[2][2])/total
result.paired={total,agreement,statusLegend:['escape','lapse','initial'],rowsCoarseColsFine:stats,
              quantiles:[.5,.9,.99,1],escapedAnglesDegrees:quantiles(angles),
              escapedTimeDiff:quantiles(timing),coarseRadiusError:quantiles(radii),samples}
console.log(JSON.stringify(result,null,2))
assert.ok(agreement>.99&&stats[0][0]>100&&stats[1][1]>0&&stats[2][2]>0)
assert.ok(result.paired.escapedAnglesDegrees[1]<.25)
