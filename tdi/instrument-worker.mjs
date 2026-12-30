import {instrument} from './instrument-model.mjs'
onmessage=({data:{bytes,params,key}})=>{
 try{
  const model=instrument(bytes,params).compute()
  const buffers=new Set()
  function collect(value){
   if(ArrayBuffer.isView(value))buffers.add(value.buffer)
   else if(value&&typeof value==='object')for(const child of Object.values(value))collect(child)
  }
  collect(model)
  postMessage({model,key},[...buffers])
 }catch(e){postMessage({error:e.message,key})}
}
