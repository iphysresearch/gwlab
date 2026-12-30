import {compute} from './analysis.mjs'
self.onmessage=({data:job})=>{
 const frame=compute(job)
 const arrays=[frame.x,...Object.values(frame.data).flatMap(d=>Object.values(d))]
 postMessage(frame,[...new Set(arrays.map(a=>a.buffer))])
}
