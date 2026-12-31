import {solve} from './blind-model.mjs'
self.onmessage=({data})=>{
 try{
  const result=solve(data.config,data.file,step=>self.postMessage({step}))
  self.postMessage({result})
 }catch{self.postMessage({failed:true})}
}
