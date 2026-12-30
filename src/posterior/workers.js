/* v1.5 worker-backed HDF5 ingestion. The worker owns file reads and h5wasm decoding. */
(function(root){
  'use strict';
  const finite=Number.isFinite;
  function fallback(file,opts){
    const api=root.GWLabHDF5Stream14;
    if(!api||typeof api.parseFileStream!=='function') return Promise.reject(Object.assign(new Error('v1.4 HDF5 parser unavailable'),{code:'DECODER_MISSING'}));
    return api.parseFileStream(file,opts);
  }
  function workerSource(){
    try{return root.document?.getElementById('gw-hdf5-worker15')?.textContent||''}catch(_){return ''}
  }
  async function parseFile(file,opts={}){
    await root.GW29?.hdf5(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function');
    if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function'||!workerSource())return fallback(file,opts);
    if(!file||typeof file.slice!=='function'||!finite(Number(file.size)))return Promise.reject(Object.assign(new Error('worker parser expects a browser File or Blob'),{code:'FILE_API'}));
    const workerUrl=URL.createObjectURL(new Blob([workerSource()],{type:'application/javascript'}));const worker=new Worker(workerUrl);
    const started=Date.now(),signal=opts.signal;let done=false,abortHandler;
    return new Promise((resolve,reject)=>{
      const finish=(fn,v)=>{if(done)return;done=true;if(signal&&abortHandler)signal.removeEventListener?.('abort',abortHandler);try{worker.terminate()}catch(_){};try{URL.revokeObjectURL?.(workerUrl)}catch(_){};fn(v)};
      worker.onmessage=ev=>{const m=ev.data||{};if(m.type==='progress'){try{opts.onProgress?.(m.progress)}catch(_){}}else if(m.type==='result'){const doc=m.doc||{};doc.source={...(doc.source||{}),ingest_mode:'worker-file-slice',worker:true,read_mode:'worker-dataset-slice',worker_ms:Date.now()-started};try{opts.onProgress?.({phase:'done',loaded:doc.source.bytes_read||file.size,total:file.size,fraction:1,source:doc.source})}catch(_){};finish(resolve,doc)}else if(m.type==='error'){const e=new Error(m.message||'Worker HDF5 parsing failed');Object.assign(e,m.error||{});finish(reject,e)}};
      worker.onerror=ev=>finish(reject,Object.assign(new Error(ev.message||'HDF5 worker failed'),{code:'WORKER_ERROR'}));
      abortHandler=()=>{try{worker.postMessage({type:'abort'})}catch(_){};finish(reject,Object.assign(new Error('HDF5 worker parsing cancelled'),{code:'ABORTED'}))};
      if(signal?.aborted)return abortHandler();signal?.addEventListener?.('abort',abortHandler,{once:true});
      try{worker.postMessage({type:'parse',file,name:file.name||opts.fileName||'posterior.h5',opts:{maxSamples:opts.maxSamples||20000,chunkBytes:opts.chunkBytes||4*1024*1024,maxBytes:opts.maxBytes||1024*1024*1024,sliceRows:opts.sliceRows||4096,group:opts.group,dataset:opts.dataset,eventId:opts.eventId}})}catch(err){finish(reject,err)}
    });
  }
  const api={version:'1.5.0',parseFile,workerSourceAvailable:()=>!!workerSource()};
  root.GWLabHDF5Worker15=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;
/* v1.6 Worker-backed HEALPix HDF5 parser. */
(function(root){
'use strict';
const finite=Number.isFinite;
function fallback(file,opts){const api=root.healpix14;if(!api||typeof api.parseH5!=='function')return Promise.reject(Object.assign(new Error('v1.4 HEALPix parser unavailable'),{code:'DECODER_MISSING'}));return api.parseH5(file,opts)}
function source(){try{return root.document?.getElementById('gw-healpix-worker16')?.textContent||''}catch(_){return ''}}
async function parseFile(file,opts={}){
    await root.GW29?.hdf5(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function');
 if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function'||!source())return fallback(file,opts);
 if(!file||typeof file.slice!=='function'||!finite(Number(file.size)))return Promise.reject(Object.assign(new Error('HEALPix Worker expects File or Blob'),{code:'FILE_API'}));
 const workerUrl=URL.createObjectURL(new Blob([source()],{type:'application/javascript'})),worker=new Worker(workerUrl),signal=opts.signal;let done=false,abortHandler;
 return new Promise((resolve,reject)=>{
  const finish=(fn,v)=>{if(done)return;done=true;signal?.removeEventListener?.('abort',abortHandler);try{worker.terminate()}catch(_){}try{URL.revokeObjectURL?.(workerUrl)}catch(_){}fn(v)};
  worker.onmessage=ev=>{const m=ev.data||{};if(m.type==='progress'){try{opts.onProgress?.(m.progress)}catch(_){}}else if(m.type==='result'){const map=m.map||{};map.source={...(map.source||{}),worker:true,worker_ms:Date.now()-(opts.started||Date.now())};try{opts.onProgress?.({phase:'done',loaded:file.size,total:file.size,fraction:1,source:map.source})}catch(_){}finish(resolve,map)}else if(m.type==='error'){const e=new Error(m.message||'HEALPix Worker failed');Object.assign(e,m.error||{});finish(reject,e)}};
  worker.onerror=ev=>finish(reject,Object.assign(new Error(ev.message||'HEALPix Worker failed'),{code:'WORKER_ERROR'}));
  abortHandler=()=>{try{worker.postMessage({type:'abort'})}catch(_){}finish(reject,Object.assign(new Error('HEALPix Worker parsing cancelled'),{code:'ABORTED'}))};
  if(signal?.aborted)return abortHandler();signal?.addEventListener?.('abort',abortHandler,{once:true});
  try{worker.postMessage({type:'parse',file,opts:{path:opts.path,levels:opts.levels||[.5,.9],chunkBytes:opts.chunkBytes||4*1024*1024,maxBytes:opts.maxBytes||1024*1024*1024}})}catch(err){finish(reject,err)}
 });
}
const api={version:'1.6.0',parseFile,workerSourceAvailable:()=>!!source()};root.GWLabHEALPixWorker16=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;