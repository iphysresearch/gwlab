// Run against a published site with WebGL, including a round-trip with real
// context loss when the browser exposes WEBGL_lose_context.
'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const base=new URL(process.argv[2]),out=process.argv[3]
const name=process.env.BROWSER||'chromium'
async function main(){
 const browser=await ({chromium,firefox})[name].launch({
   headless:process.env.HEADED!=='1',
   ...(name==='chromium'?{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}:
     {firefoxUserPrefs:{'webgl.force-enabled':true}})
 })
 const report={browser:name,version:browser.version(),stages:{},errors:[]}
 try{
   const page=await browser.newPage({locale:'en-US',viewport:{width:1280,height:860}})
   page.setDefaultTimeout(90000)
   page.on('pageerror',e=>report.errors.push(e.message))
   page.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
   await page.goto(new URL('workspace.html#ground',base).href)
   const iframe=page.locator('iframe[data-ready=true]')
   const f=await (await iframe.elementHandle()).contentFrame()
   const nav=key=>page.evaluate(key=>{location.hash=key},key)
   async function sample(label,owner){
     await f.waitForFunction(owner=>{
       const s=window.GW29?.gpu?.()
       return s && !s.lost && !s.retiring && s.active.includes(owner) && (owner==='target-1'||!s.active.includes('target-1')) &&
         !window.__solar.renderer.getContext().isContextLost()
     },owner)
     const state=await f.evaluate(()=>GW29.gpu())
     assert(state.active.length<=5 && state.geometries>0 && state.textures>0 && state.programs>0)
     report.stages[label]=state
     return state
   }
   const seek=p=>f.locator('#gw-r-path').evaluate((e,p)=>{
     e.value=String(p*10000)
     e.dispatchEvent(new Event('input',{bubbles:true}))
   },p)
   const first=await sample('ground','tour-site')
   assert(first.textures<20 && first.geometries<85 && first.targetColorBytes>0)
   let resume,started
   const pause=new Promise(resolve=>{resume=resolve})
   const seen=new Promise(resolve=>{started=resolve})
   await page.route('**/legacy/chunks/2k_jupiter-*.jpg',async r=>{
      started();await pause;await r.continue()
   },{times:1})
   await nav('solar')
   await sample('firstSolar','solar')
   await f.waitForFunction(()=>GW29.transfers().pending.includes('2k_jupiter'))
   await seen
   await nav('ground')
   await f.waitForFunction(()=>GW29.transfers().cancelled['2k_jupiter']===1)
   resume()
   await sample('returned','tour-site')
   report.cancelled=await f.evaluate(()=>GW29.transfers().cancelled)
   assert.equal(await f.evaluate(()=>Object.keys(GW29.data).filter(key=>key.startsWith('2k_')).length),0)
   await nav('solar')
   await f.waitForFunction(()=>__solar.planets.filter(p=>p.mesh?.material?.map?.image?.width>=1500).length>=8)
   const mapped=()=>f.evaluate(()=>{
       const {renderer,planets}=__solar
       return planets.filter(p=>{
          const tex=p.mesh?.material?.map
          return tex?.image?.width>=1500 &&
            renderer.getContext().isTexture(renderer.properties.get(tex).__webglTexture || null)
       }).map(p=>p.mesh.uuid).sort()
   })
   const solar=await sample('solar','solar')
   // Planets can leave the frustum between samples. Exercise all of their
   // original materials through the normal renderer on both passes.
   const census=async()=>{
     const flags=await f.evaluate(()=>__solar.planets.map(({mesh})=>{
       const value=mesh.frustumCulled
       mesh.frustumCulled=false
       return value
     }))
     try {
       await f.evaluate(()=>new Promise(resolve=>
         requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))))
       return await mapped()
     } finally {
       await f.evaluate(flags=>__solar.planets.forEach(({mesh},i)=>mesh.frustumCulled=flags[i]),flags)
     }
   }
   const mappedBefore=await census()
   assert(mappedBefore.length>=8)
   assert.equal(solar.targetColorBytes,0)
   for(let i=0;i<3;i++){
      await nav('space')
      const fleet=await sample('space'+i,'tour-fleet')
      await seek(2.5)
      const mix=await sample('twoLayers'+i,'target-1')
      assert(mix.active.includes('tour-fleet') && mix.active.includes('tour-bench'))
      assert.equal(mix.targetColorBytes,2*fleet.targetColorBytes)
      await seek(3)
      const bench=await sample('bench'+i,'tour-bench')
      assert.equal(bench.targetColorBytes,fleet.targetColorBytes)
      await nav('ground')
      const floor=await sample('cycle'+i,'tour-site')
      assert(floor.evictions>first.evictions)
      const warm=report.stages.cycle0
      for(const k of ['textures','programs','geometries'])assert(floor[k]<=warm[k]+1,k)
   }
   const state=()=>f.evaluate(()=>({route:gwLab.roam.state().route,p:gwLab.roam.state().p,
      kind:gwLab.s.kind,sec:gwLab.s.sec,distFactor:gwLab.s.distFactor}))
   const saved=await state()
   const supported=await f.evaluate(()=>{
     window.restore30=__solar.renderer.getContext().getExtension('WEBGL_lose_context')
     if(!window.restore30)return false
     window.restore30.loseContext()
     return true
   })
   report.restoration='extension unavailable'
   if(supported){
      await f.waitForFunction(()=>GW29.gpu().lost && !GW29.gpu().active.length)
      await page.waitForTimeout(200)
      await f.evaluate(()=>window.restore30.restoreContext())
      const after=await sample('restored','tour-site')
      assert.equal(after.restores,1)
      assert.deepEqual(await state(),saved)
      await nav('solar')
      const again=await sample('solarRestored','solar')
      assert(again.geometries>=solar.geometries-1)
      const mappedAfter=await census()
      assert.deepEqual(mappedAfter,mappedBefore)
      report.planetsReuploaded=mappedAfter.length
      report.restoration='pass'
   }
   assert.deepEqual(report.errors,[])
   report.passed=true
 }finally{
   await browser.close()
   const text=JSON.stringify(report,null,2)+'\n'
   console.log(text)
   if(out){
     fs.mkdirSync(out,{recursive:true})
     fs.writeFileSync(path.join(out,'gpu30-'+name+'.json'),text)
   }
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
