import {sampleMixture} from './inference-model.mjs'
self.onmessage=({data:{file,config}})=>{
 try{
  const it=sampleMixture(file,config)
  let x
  while(!(x=it.next()).done)postMessage({progress:x.value})
  postMessage({result:x.value})
 }catch{postMessage({failed:true})}
}
