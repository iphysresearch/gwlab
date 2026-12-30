import {prepare,measure,span} from './inclined.mjs'
import {ephemeris} from '../tdi/model.mjs'
let s,eph,settings,run=0
function guarded(fn){
 try{fn()}catch(e){postMessage({type:'error',message:String(e)})}
}
function next(id,i){
 if(id!==run||i>30)return
 const epoch=Math.round((Math.floor(s.duration/span)-1)*i/30)*span
 const data=measure(s,eph,settings,epoch)
 const rms=Math.sqrt(data.phase.reduce((a,b)=>a+b*b,0)/data.phase.length)
 postMessage({type:'rms',i,epoch,rms})
 setTimeout(()=>guarded(()=>next(id,i+1)),0)
}
onmessage=({data})=>guarded(()=>{
 if(data.type==='init'){
  s=prepare(data.track);eph=ephemeris(data.orbit);settings=data.settings
 }else if(data.type==='window'){
  const result=measure(s,eph,settings,data.time)
  postMessage({type:'window',result},[result.plus.buffer,result.cross.buffer,result.phase.buffer])
 }else if(data.type==='overview')next(++run,0)
})
