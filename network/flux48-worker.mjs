import{trace48 as r}from"./flux48-model.mjs";self.onmessage=({data:{seq:e,params:s}})=>{try{postMessage({seq:e,trace:r(s)})}catch(a){postMessage({seq:e,error:a.message})}};
