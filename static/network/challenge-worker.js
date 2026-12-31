// The runtime is the local, hash-pinned h5wasm bundle already used by GWLab.
// Mount only the selected Blob under a constant name. No file name is used as a URL.
'use strict'
function fail(code){throw new Error(code)}
function expect(ds,dims){
 if(!ds||!Array.isArray(ds.shape)||ds.shape.length!==dims.length||
    dims.some((v,i)=>v!==ds.shape[i])||!/^([<>])?[fd]$/.test(ds.dtype))fail('schema')
 return ds
}
function inspect(h,parts){
 const root=h.keys(),get=path=>h.get(path)
 const info={qty:'y',generation:null,components:[],cadence:null}
 if(root.includes('H5LISA')){
  const path='H5LISA/PreProcess/TDIdata',d=get(path),total=d?.shape?.[0]
  expect(d,[total,4])
  const gen=get('H5LISA/PreProcess/TDIGenerator')
  if(!gen||gen.shape.length!==0||String(gen.value).replace(/\s/g,'')!=='X,Y,Z')fail('schema')
  const step=get('H5LISA/Simulation/Cadence')
  if(step)info.cadence=Number(expect(step,[]).value)
  return {...info,kind:'LDC1',path,total,generation:1}
 }
 if(root.includes('obs')){
  const path='obs/tdi',d=get(path),total=d?.shape?.[0]
  if(!d||!(d.shape.length===1||d.shape.length===2&&d.shape[1]===1)||
     d.metadata.type!==6||d.metadata.size>128||d.dtype.length!==4||
     ['t','X','Y','Z'].some((k,i)=>k!==d.dtype[i][0]||!/^([<>])?[fd]$/.test(d.dtype[i][1])))fail('schema')
  const attrs=d.attrs
  if(attrs.units&&String(attrs.units.value)!=='dimensionless'||attrs.coord&&String(attrs.coord.value)!=='t')fail('schema')
  const gen=root.includes('instru')&&get('instru/config/TDI_GENERATION')
  if(gen){
   const g=Number(expect(gen,[]).value)
   if(![1,1.5,2].includes(g))fail('schema')
   info.generation=g
  }
  const step=get('obs/config/dt_tdi')
  if(step)info.cadence=Number(expect(step,[]).value)
  if(attrs.dt){
   const dt=Number(attrs.dt.value)
   if(info.cadence!=null&&Math.abs(info.cadence-dt)>dt*1e-6)fail('grid')
   info.cadence=dt
  }
  return {...info,kind:'LDC2',path,total}
 }
 if(root.includes('XYZ')&&root.includes('time')){
  const total=get('time').shape?.[0]
  for(const k of ['time','XYZ/X2','XYZ/Y2','XYZ/Z2'])expect(get(k),[total])
  return {...info,kind:'TDCII',generation:2,path:'XYZ/{X2,Y2,Z2}',total}
 }
 if(root.includes('data')){
  const total=get('data/time')?.shape?.[0]
  expect(get('data/time'),[total])
  expect(get('data/XYZ'),[3,total])
  const names=get('data').keys()
  for(const name of parts)if(names.includes(name)){
   expect(get('data/'+name),[3,total]);info.components.push(name)
  }
  return {...info,kind:'TDCII-train',generation:2,path:'data/XYZ',total}
 }
 fail(root.includes('eta')?'eta':'schema')
}
function chunk(h,info,start,n,out,offset,component){
 const range=[start,start+n],slice=(path,ranges=[range])=>{
  const a=h.get(path).slice(ranges)
  if(!a)fail('read')
  return a
 }
 if(info.kind==='LDC1'||info.kind==='LDC2'){
  const a=slice(info.path)
  if(a.length!==n*(info.kind==='LDC1'?4:1))fail('read')
  for(let i=0;i<n;i++)for(let k=0;k<4;k++)out[k][offset+i]=info.kind==='LDC1'?a[4*i+k]:a[i][k]
 }else{
  const train=info.kind==='TDCII-train'
  const t=slice(train?'data/time':'time')
  if(t.length!==n)fail('read')
  out[0].set(t,offset)
  for(let k=0;k<3;k++){
   const ranges=[[k,k+1],range]
   const a=train?slice(info.path,ranges):slice('XYZ/'+'XYZ'[k]+'2')
   if(a.length!==n)fail('read')
   if(component){
    const b=slice('data/'+component,ranges)
    if(b.length!==n)fail('read')
    for(let i=0;i<n;i++)a[i]-=b[i]
   }
   out[k+1].set(a,offset)
  }
 }
}
async function run({file,xml,basis,start,count,fft,component}){
 const m=await import('./challenge-model.mjs')
 let h,info
 try{
  if(!file)info={kind:'demo',path:'XYZ',total:131072,cadence:5,qty:'y',generation:null}
  else if(xml)info=m.layout(xml,file.size)
  else{
   const sig=new Uint8Array(await file.slice(0,8).arrayBuffer())
   if(sig.join()!=='137,72,68,70,13,10,26,10')fail('format')
   try{importScripts('../legacy/chunks/h5wasm-b46c921ef1b69639.js')}catch{fail('runtime')}
   const mod=await self.h5wasm.ready,fs=mod.FS
   fs.mkdir('/local')
   fs.mount(mod.WORKERFS,{blobs:[{name:'input.h5',data:file}]},'/local')
   h=new self.h5wasm.File('/local/input.h5','r')
   info=inspect(h,m.parts)
  }
  const {total}=info
  if(!Number.isSafeInteger(total)||total<128||info.cadence!=null&&(!Number.isFinite(info.cadence)||info.cadence<=0))fail('schema')
  if(component&&!info.components?.includes(component))fail('schema')
  if(!Number.isInteger(start)||start<0||!Number.isInteger(count)||count<128||count>524288)fail('range')
  const n=Math.min(count,total)
  start=Math.min(start,total-n)
  const out=file?m.allocate(n):m.demo(start,n)
  if(file){
   for(let i=0;i<n;i+=m.blockSize){
    const size=Math.min(n-i,m.blockSize)
    if(xml){
     const width=8*info.records
     m.decode(await file.slice(width*(start+i),width*(start+i+size)).arrayBuffer(),info,start+i,size,out,i)
    }else chunk(h,info,start+i,size,out,i,component)
    self.postMessage({progress:(i+size)/n})
   }
  }
  const result=m.analyse(out,basis,fft,info.cadence)
  const buffers=[...result.data,...result.psd,result.coherence].map(x=>x.buffer)
  self.postMessage({info,start,result,component},buffers)
 }finally{
  if(h)h.close()
 }
}
self.onmessage=({data})=>run(data).catch(e=>self.postMessage({error:e.message||'read'}))
