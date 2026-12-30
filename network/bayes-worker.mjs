import {skyPosterior} from './bayes-model.mjs'
self.onmessage=({data})=>{
 try{
   const g=skyPosterior(data)
   for(let r=g.next();;r=g.next()){
     postMessage(r.done?{result:r.value}:{evals:r.value.evals})
     if(r.done)break
   }
 }catch(e){postMessage({error:e.message})}
}
