import {calculator,width} from './atlas32.mjs'
// Units of work cover a fraction of a latitude ring. Terminating a pool
// cancels its outstanding chunks when the underlying physical inputs change.
export function calculate(job,notify,complete,failed){
 const n=job.nx**2/2,out=new Float64Array(n*width),pool=[]
 let closed=false,local=false,timer,next=0,done=0
 const terminate=()=>{for(const worker of pool)worker.terminate();pool.length=0}
 const stop=()=>{closed=true;clearTimeout(timer);terminate()}
 function receive({samples,start,end}){
   out.set(samples,start*width);done+=end-start
   notify(done/n,local?'main':'worker')
   if(done===n){stop();complete(out)}
 }
 function fallback(){
   if(local||closed)return
   local=true;terminate();done=next=0
   notify(0,'main')
   let run
   function step(){
     try{
       run??=calculator(job)
       const start=next,end=next=Math.min(n,next+(job.options.kind==='eccentric'?4:16))
       receive({samples:run(start,end),start,end})
       if(!closed)timer=setTimeout(step,1)
     }catch(e){stop();failed(e)}
   }
   timer=setTimeout(step,1)
 }
 try{
   if(!globalThis.Worker)throw Error('Worker unavailable')
   for(let i=0;i<Math.min(3,Math.max(1,(navigator.hardwareConcurrency||3)-1));i++){
     const worker=new Worker(new URL('./sky-worker.mjs',import.meta.url),{type:'module'})
     pool.push(worker)
     function send(first){
       if(next===n||closed||local)return
       const start=next,end=next=Math.min(n,next+job.nx)
       worker.postMessage({job:first?job:null,start,end})
     }
     worker.onerror=e=>{e.preventDefault();fallback()}
     worker.onmessage=({data})=>{
       if(closed||local)return
       if(data.error){fallback();return}
       receive(data);send(false)
     }
     send(true)
   }
 }catch{fallback()}
 return stop
}
