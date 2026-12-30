import {evolution} from './covariance33.mjs'
import {nodes} from './population33.mjs'
self.onmessage=({data:{s,plan,settings}})=>{
 try{postMessage({data:evolution(s,plan,settings,nodes)})}
 catch(e){postMessage({error:e.message})}
}
