// Keep the reusable CPU scene graphs and orbit controls. Only objects that
// have actually been displayed need GPU retention. Three can re-upload their
// unchanged geometry, materials and decoded image sources when users return.
function resources30(renderer,redraw){
 const active=new Map(),retired=new Map()
 const grace=550,limit=5 // two tour scenes, two targets and the compositor
 let timer=0,lost=false,restores=0,evictions=0
 const canvas=renderer.domElement
 function collect(objects){
   const assets=new Set()
   function texture(t){
     // Attachment lifetime belongs to its render target, not to the quad.
     if(t?.isTexture&&!t.isRenderTargetTexture)assets.add(t)
   }
   function material(mat){
     if(!mat||assets.has(mat))return
     assets.add(mat)
     for(const k of Object.keys(mat))texture(mat[k])
     if(mat.uniforms)for(const {value} of Object.values(mat.uniforms)){
       if(Array.isArray(value))value.forEach(texture)
       else texture(value)
     }
   }
   for(const o of objects){
     if(o.isWebGLRenderTarget){assets.add(o);continue}
     texture(o.background);texture(o.environment)
     o.traverse(node=>{
       if(node.geometry)assets.add(node.geometry)
       if(node.isInstancedMesh)assets.add(node)
       if(Array.isArray(node.material))node.material.forEach(material)
       else material(node.material)
     })
   }
   return assets
 }
 function dispose(objects,keep=[]){
   if(!objects.length)return
   const free=collect(objects)
   // Star field geometry and some texture references span multiple scales.
   for(const shared of collect(keep))free.delete(shared)
   for(const asset of free)asset.dispose()
   renderer.renderLists.dispose()
 }
 function sweep(){
   clearTimeout(timer);timer=0
   const now=performance.now(),remove=[]
   for(const [o,when] of retired){
     if(when>now&&retired.size<=limit)break
     retired.delete(o)
     remove.push(o)
   }
   evictions+=remove.length
   dispose(remove,[...active.keys(),...retired.keys()])
   if(retired.size)timer=setTimeout(sweep,Math.max(1,retired.values().next().value-now))
 }
 function show(owners){
   if(lost)return
   if(active.size===owners.length&&owners.every(([o])=>active.has(o)))return
   const until=performance.now()+grace
   for(const o of active.keys())if(!owners.some(([item])=>item===o))retired.set(o,until)
   active.clear()
   for(const [o,name] of owners){
     retired.delete(o)
     active.set(o,name)
   }
   sweep()
 }
 function release(){
   clearTimeout(timer);timer=0
   dispose([...active.keys(),...retired.keys()])
   active.clear();retired.clear()
 }
 canvas.addEventListener('webglcontextlost',event=>{
   // Three installs its own restore listener first. Detach current disposal
   // hooks before the next context allocates replacements.
   event.preventDefault()
   lost=true
   release()
 })
 canvas.addEventListener('webglcontextrestored',()=>{
   lost=false;restores++
   redraw()
 })
 addEventListener('pagehide',release)
 addEventListener('pageshow',event=>{if(event.persisted)redraw()})
 function stats(){
   const info=renderer.info
   const targets=[...active.keys(),...retired.keys()].filter(o=>o.isWebGLRenderTarget)
   return {active:[...active.values()],retiring:retired.size,evictions,lost,restores,
     geometries:info.memory.geometries,textures:info.memory.textures,programs:info.programs?.length,
     // Only the logical RGBA8 attachments are counted. Excludes depth, MSAA,
     // the swap chain, driver overhead, compression and other renderers.
     targetColorBytes:targets.reduce((n,t)=>n+t.width*t.height*4,0)}
 }
 return {show,stats,get lost(){return lost}}
}
