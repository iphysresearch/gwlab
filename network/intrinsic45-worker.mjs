import{simulate45 as a}from"./intrinsic45-model.mjs";self.onmessage=({data:{orbit:e,noise:s,seed:t}})=>{try{self.postMessage({result:a(e,s,t)})}catch{self.postMessage({failed:true})}};
