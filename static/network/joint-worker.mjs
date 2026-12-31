import {solve,calibration} from './joint-model.mjs'
self.onmessage=({data})=>{
 try{
   const task=data.n?calibration(data.settings,data.n):solve(data.settings)
   for(let r=task.next();;r=task.next()){
     if(r.done){
       postMessage({result:r.value},r.value.voxel?[r.value.voxel.buffer]:[])
       break
     }
     postMessage({progress:r.value})
   }
 }catch(e){postMessage({error:String(e)})}
}
