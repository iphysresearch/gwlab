import {solve} from './global-model.mjs'
self.onmessage=({data})=>{
 try{
  const result=solve(data.input,data.file,progress=>self.postMessage({progress}))
  self.postMessage({result})
 }catch{self.postMessage({failed:true})}
}
