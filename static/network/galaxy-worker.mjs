import {evolution} from './covariance33.mjs'
import {chooseNodes} from './bands34.mjs'
self.onmessage=({data:{s,plan,settings}})=>{
 try{postMessage({data:evolution(s,plan,settings,chooseNodes(s,settings))})}
 catch(e){postMessage({error:e.message})}
}
