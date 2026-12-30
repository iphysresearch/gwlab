import {calculator} from './atlas32.mjs'
let run
self.onmessage=({data:{job,start,end}})=>{
 try{
   if(job)run=calculator(job)
   const samples=run(start,end)
   postMessage({samples,start,end},[samples.buffer])
 }catch(e){postMessage({error:String(e.message)})}
}
