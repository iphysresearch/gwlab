import {forecast} from './forecast.mjs'
self.onmessage=({data:{s,plan,key}})=>{
 try{postMessage({key,result:forecast(s,plan)})}
 catch{postMessage({key,error:true})}
}
