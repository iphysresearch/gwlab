import {instrument} from './instrument-model.mjs'
onmessage=({data:{bytes,params,key}})=>{
 try{
  const model=instrument(bytes,params).compute()
  const buffers=[]
  for(const st of Object.values(model.data))for(const ch of Object.values(st))for(const a of Object.values(ch))buffers.push(a.buffer)
  for(const port of Object.values(model.raw))for(const a of Object.values(port))buffers.push(a.buffer)
  postMessage({model,key},buffers)
 }catch(e){postMessage({error:e.message,key})}
}
