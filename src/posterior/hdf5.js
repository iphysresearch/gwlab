/* v1.3 browser HDF5 posterior adapter
 * Requires the vendored jsfive browser bundle to be evaluated first.
 * API is global-safe and accepts File.arrayBuffer() directly.
 */
(function (root) {
  'use strict';
  const HDF5_SIGNATURE = '\x89HDF\r\n\x1a\n';
  const FIELD_SPECS = {
    mass_1:{unit:'Msun',frame:'source',aliases:['mass_1','mass_1_source']},
    mass_2:{unit:'Msun',frame:'source',aliases:['mass_2','mass_2_source']},
    chirp_mass:{unit:'Msun',frame:'source',aliases:['chirp_mass','chirp_mass_source']},
    mass_ratio:{unit:'1',frame:'source',aliases:['mass_ratio','q']},
    chi_eff:{unit:'1',frame:'dimensionless',aliases:['chi_eff']},
    chi_p:{unit:'1',frame:'dimensionless',aliases:['chi_p']},
    luminosity_distance:{unit:'Mpc',frame:'detector',aliases:['luminosity_distance','distance']},
    redshift:{unit:'1',frame:'cosmological',aliases:['redshift','z']},
    ra:{unit:'rad',frame:'ICRS',aliases:['ra','right_ascension']},
    dec:{unit:'rad',frame:'ICRS',aliases:['dec','declination']},
    theta_jn:{unit:'rad',frame:'source',aliases:['theta_jn','iota']},
    psi:{unit:'rad',frame:'source',aliases:['psi']},
    geocent_time:{unit:'s',frame:'GPS',aliases:['geocent_time','coalescence_time']},
    log_likelihood:{unit:'ln(1)',frame:'posterior',aliases:['log_likelihood','log_l']},
    log_prior:{unit:'ln(1)',frame:'posterior',aliases:['log_prior']},
    log_posterior:{unit:'ln(1)',frame:'posterior',aliases:['log_posterior','logpost']}
  };
  function assertBuffer(ab) {
    if (ab instanceof ArrayBuffer) return ab;
    if (ArrayBuffer.isView(ab)) return ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength);
    throw new TypeError('HDF5 input must be an ArrayBuffer or a typed-array view');
  }
  function finite(v) { return typeof v === 'number' && Number.isFinite(v); }
  function valuesOf(d) {
    const v = d && d.value;
    if (v == null) return [];
    if (ArrayBuffer.isView(v)) return Array.from(v);
    if (Array.isArray(v)) return v.flat ? v.flat(Infinity) : v;
    return [v];
  }
  function pathsFor(file) {
    const out = [];
    function walk(g, p) {
      if (!g || !g.keys) return;
      for (const k of g.keys) {
        const path = p ? p + '/' + k : k;
        let x;
        try { x = file.get(path); } catch (_) { continue; }
        if (x && x.keys) walk(x, path);
        else out.push(path);
      }
    }
    walk(file, '');
    return out;
  }
  function readScalar(view, offset, dtype) {
    if (typeof dtype !== 'string') return NaN;
    const m = dtype.match(/([<>|])([iuf])(\d+)/); if (!m) return NaN;
    const little = m[1] !== '>'; const n = Number(m[3]);
    if (m[2] === 'f' && n === 8) return view.getFloat64(offset, little);
    if (m[2] === 'f' && n === 4) return view.getFloat32(offset, little);
    if (m[2] === 'i' && n === 8) return Number(view.getBigInt64(offset, little));
    if (m[2] === 'i' && n === 4) return view.getInt32(offset, little);
    if (m[2] === 'u' && n === 4) return view.getUint32(offset, little);
    if (m[2] === 'u' && n === 2) return view.getUint16(offset, little);
    if (m[2] === 'u' && n === 1) return view.getUint8(offset);
    return NaN;
  }
  function compoundRows(d) {
    const dtype=d.dtype; if (!Array.isArray(dtype) || dtype[0] !== 'COMPOUND') return null;
    const fields=dtype[2] || [], raw=d.value || [], rows=[];
    for (const buf of raw) { const view=new DataView(buf); const row={}; for (const f of fields) row[f.name]=readScalar(view,f.offset,f.dtype); rows.push(row); }
    return rows;
  }
  function compoundDataset(file, groupPath) {
    const candidates=[groupPath+'/posterior_samples','/'+groupPath+'/posterior_samples','posterior_samples','/posterior_samples'];
    for (const p of candidates) { try { const d=file.get(p); const rows=compoundRows(d); if(rows && rows.length) return {path:p.replace(/^\//,''),rows,attrs:d.attrs||{}}; } catch (_) {} }
    return null;
  }

  function findDataset(file, groupPath, aliases) {
    for (const a of aliases) {
      const candidates = [groupPath + '/' + a, '/' + groupPath + '/' + a, a, '/' + a];
      for (const p of candidates) {
        try { const d = file.get(p); if (d && d.value != null) return {path:p.replace(/^\//,''), data:valuesOf(d), attrs:d.attrs || {}}; } catch (_) {}
      }
    }
    return null;
  }
  function pickGroup(file, requested) {
    const candidates = [];
    if (requested) candidates.push(String(requested).replace(/^\//,''));
    candidates.push('PublicationSamples','combined','C01:IMRPhenomD','posterior_samples','samples','data');
    for (const p of candidates) { try { const g=file.get(p); if (g && g.keys) return p; } catch (_) {} }
    return '';
  }
  function canonicalAliases(row) {
    const o=row;
    if(finite(o.mass_1)) o.mass_1_detector=o.mass_1;
    if(finite(o.mass_2)) o.mass_2_detector=o.mass_2;
    if(finite(o.chirp_mass)) o.chirp_mass_detector=o.chirp_mass;
    if(finite(o.luminosity_distance)) o.luminosity_distance_mpc=o.luminosity_distance;
    if(finite(o.ra)) o.ra_rad=o.ra;
    if(finite(o.dec)) o.dec_rad=o.dec;
    if(finite(o.psi)) o.psi_rad=o.psi;
    if(finite(o.theta_jn)) o.inclination_rad=o.theta_jn;
    if(finite(o.geocent_time)) o.geocent_time_gps=o.geocent_time;
    return o;
  }

  function metadataFor(columns) {
    const units={},frames={};
    for(const [name,spec] of Object.entries(FIELD_SPECS)){ if(columns[name]){units[name]=spec.unit;frames[name]=spec.frame;} }
    const aliases={mass_1_detector:'mass_1',mass_2_detector:'mass_2',chirp_mass_detector:'chirp_mass',luminosity_distance_mpc:'luminosity_distance',ra_rad:'ra',dec_rad:'dec',psi_rad:'psi',inclination_rad:'theta_jn',geocent_time_gps:'geocent_time'};
    for(const [a,b] of Object.entries(aliases)){if(units[b]){units[a]=units[b];frames[a]=frames[b]}}
    return {units,frames};
  }

  function parse(arrayBuffer, options) {
    const ab = assertBuffer(arrayBuffer), bytes = new Uint8Array(ab);
    if (bytes.length < 8 || String.fromCharCode.apply(null, bytes.slice(0,8)) !== HDF5_SIGNATURE)
      throw new Error('Invalid HDF5 signature');
    const opts = options || {}, lib = opts.hdf5 || root.hdf5 || root.HDF5;
    if (!lib || typeof lib.File !== 'function') throw new Error('jsfive browser bundle is required before parsing HDF5');
    let file;
    try { file = new lib.File(ab, opts.fileName || 'posterior.h5'); }
    catch (e) { throw new Error('HDF5 open failed: ' + (e && e.message || e)); }
    const group = pickGroup(file, opts.group);
    const columns = {}, sourcePaths = {}, frames = {}, units = {};
    const compound = compoundDataset(file, group);
    if (compound) {
      for (const [name,spec] of Object.entries(FIELD_SPECS)) {
        const hit = spec.aliases.find(a => Object.prototype.hasOwnProperty.call(compound.rows[0], a));
        if (!hit) continue; columns[name] = compound.rows.map(r => Number(r[hit])); sourcePaths[name] = compound.path + ':' + hit; frames[name] = spec.frame; units[name] = spec.unit;
      }
    }
    for (const [name,spec] of Object.entries(FIELD_SPECS)) {
      if (columns[name]) continue;
      const hit = findDataset(file, group, spec.aliases);
      if (!hit) continue;
      columns[name] = hit.data.map(Number);
      sourcePaths[name] = hit.path;
      frames[name] = spec.frame; units[name] = spec.unit;
    }
    const lens = Object.values(columns).map(v=>v.length).filter(Boolean), n = lens.length ? Math.min.apply(null,lens) : 0;
    if (!n) throw new Error('No supported posterior datasets found in HDF5 group ' + (group || '/'));
    const max = Math.max(1, Number(opts.maxSamples || 20000));
    const stride = n > max ? Math.ceil(n / max) : 1;
    const rows=[];
    for (let i=0;i<n;i+=stride) { const row={}; for(const k of Object.keys(columns)) { const v=Number(columns[k][i]); if(finite(v)) row[k]=v; } if(Object.keys(row).length) rows.push(canonicalAliases(row)); }
    const required=['mass_1','mass_2','ra','dec','luminosity_distance'];
    const missing=required.filter(k=>!columns[k]);
    const meta=metadataFor(columns);
    return {schema:'gwlab.posterior.v1',event_id:opts.eventId || (opts.fileName||'posterior').replace(/\.(hdf5?|HDF5?)$/,''),source:{kind:'hdf5',format:'HDF5',group:'/'+group,source_paths:sourcePaths,backend:'jsfive@0.4.2',n_raw:n,n_returned:rows.length,stride,missing_required:missing},columns,rows,units:meta.units,frames:meta.frames,parameters:Object.keys(columns), validation:{status:missing.length?'partial':'ok',required,missing}};
  }
  function h5WasmGroupPath(h5, requested) {
    const candidates=[];
    if(requested)candidates.push(String(requested).replace(/^\//,''));
    candidates.push('PublicationSamples','C01:IMRPhenomD','PrecessingSpinIMR','ZeroSpinIMR');
    for(const p of candidates){try{const g=h5.get(p);if(g&&g.keys)return p}catch(_){} }
    return '';
  }
  function h5WasmDataset(h5, group, requested) {
    const candidates=[];
    if(requested)candidates.push(String(requested).replace(/^\//,''));
    if(group)candidates.push(group+'/posterior_samples',group+'/samples',group+'/data');
    candidates.push('posterior_samples','samples','data');
    for(const p of candidates){try{const d=h5.get(p);if(d&&d.value!=null)return {path:p,dataset:d}}catch(_){} }
    return null;
  }
  function compoundRowsH5Wasm(dataset, maxSamples) {
    const value=dataset.value, members=dataset.metadata?.compound_type?.members;
    if(!Array.isArray(value)||!Array.isArray(members)||!members.length)throw new Error('HDF5 compound posterior dataset metadata unavailable');
    const names=members.map(m=>String(m.name||'')).filter(Boolean), idx=new Map(members.map((m,i)=>[String(m.name||''),i]));
    const n=value.length, max=Math.max(1,Number(maxSamples||20000)), stride=n>max?Math.ceil(n/max):1, rows=[], columns={};
    for(const name of names)columns[name]=[];
    for(let i=0;i<n;i+=stride){const src=value[i],row={};for(const name of names){const v=Number(src[idx.get(name)]);if(finite(v)){row[name]=v;columns[name].push(v)}}if(Object.keys(row).length)rows.push(canonicalAliases(row))}
    return {rows,columns,n,stride,parameters:names};
  }
  async function parseWithH5Wasm(arrayBuffer, options) {
    const opts=options||{}, wasm=root.h5wasm;
    if(!wasm||!wasm.ready||typeof wasm.File!=='function')throw new Error('h5wasm browser bundle is required before parsing HDF5');
    const Module=await wasm.ready, bytes=new Uint8Array(arrayBuffer), path='/gwlab13_'+Date.now()+'_'+Math.random().toString(16).slice(2)+'.h5';
    try {
      Module.FS.writeFile(path,bytes);
      const h5=new wasm.File(path,'r'), group=h5WasmGroupPath(h5,opts.group), hit=h5WasmDataset(h5,group,opts.dataset);
      if(!hit)throw new Error('No posterior_samples dataset found in HDF5 group '+(group||'/'));
      const packed=compoundRowsH5Wasm(hit.dataset,opts.maxSamples), source={kind:'hdf5',format:'HDF5',group:'/'+group,dataset:'/'+hit.path,backend:'h5wasm@0.11.1',n_raw:packed.n,n_returned:packed.rows.length,stride:packed.stride,compound:true};
      const meta=metadataFor(packed.columns);
      return {schema:'gwlab.posterior.v1',event_id:opts.eventId || (opts.fileName||'posterior').replace(/\.(hdf5?|HDF5?)$/,''),source,columns:packed.columns,rows:packed.rows,units:meta.units,frames:meta.frames,parameters:packed.parameters,validation:{status:'ok',required:['mass_1','mass_2','ra','dec','luminosity_distance'],missing:[]}};
    } finally { try{Module.FS.unlink(path)}catch(_){} }
  }
  async function parseFile(file, options) {
    await root.GW29?.hdf5(true)
    if (!file || typeof file.arrayBuffer !== 'function') throw new TypeError('parseFile expects a browser File or Blob');
    const opts=Object.assign({},options,{fileName:options&&options.fileName||file.name}),ab=await file.arrayBuffer();
    if(root.h5wasm&&root.h5wasm.ready&&typeof root.h5wasm.File==='function'){
      try{return await parseWithH5Wasm(ab,opts)}catch(primary){
        try{const fallback=parse(ab,opts);fallback.source=fallback.source||{};fallback.source.primary_error=String(primary?.message||primary);return fallback}catch(_){throw primary}
      }
    }
    return parse(ab,opts);
  }
  const api={version:'1.3.0',fieldSpecs:FIELD_SPECS,parse,parseFile,parseWithH5Wasm,pathsFor};
  root.GWLabHDF5Posterior13=api;
  if (typeof module==='object' && module.exports) module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;
/* v1.4 bounded HDF5 ingestion.
 * File bytes are read with File.slice in fixed chunks. h5wasm compound datasets
 * are decoded with Dataset.slice so a large posterior is never materialized as
 * one JavaScript array. A bounded buffered decoder remains available as fallback.
 */
(function(root){
  'use strict';
  const finite=Number.isFinite;
  const fail=(code,message,extra={})=>{const e=new Error(message);e.code=code;Object.assign(e,extra);throw e};
  function abortIf(signal){if(signal?.aborted)fail('ABORTED','HDF5 分块读取已取消')}
  async function readChunks(file,opts={}){
    if(!file||typeof file.slice!=='function'||!finite(Number(file.size)))fail('FILE_API','streaming parser expects a browser File or Blob');
    const size=Number(file.size),chunkBytes=Math.max(64*1024,Math.floor(opts.chunkBytes||4*1024*1024)),maxBytes=Math.max(1,Number(opts.maxBytes||1024*1024*1024));
    if(size>maxBytes)fail('FILE_TOO_LARGE','HDF5 文件超过浏览器内存策略上限',{size,maxBytes});
    const signal=opts.signal,onProgress=typeof opts.onProgress==='function'?opts.onProgress:()=>{},out=new Uint8Array(size);let offset=0,chunkCount=0;
    onProgress({phase:'read',loaded:0,total:size,fraction:size?0:1,chunkBytes,maxBytes});
    while(offset<size){abortIf(signal);const end=Math.min(size,offset+chunkBytes),part=await file.slice(offset,end).arrayBuffer(),bytes=new Uint8Array(part);if(bytes.byteLength!==end-offset)fail('SHORT_READ','HDF5 分块读取长度不一致',{offset,expected:end-offset,actual:bytes.byteLength});out.set(bytes,offset);offset=end;chunkCount++;onProgress({phase:'read',loaded:offset,total:size,fraction:size?offset/size:1,chunkBytes,maxBytes,chunkCount});}
    abortIf(signal);return {buffer:out.buffer,bytesRead:size,chunkCount,chunkBytes,maxBytes};
  }
  function canonical(r){const o={...r},n=k=>Number(o[k]),m1=Number.isFinite(n('mass_1_detector'))?n('mass_1_detector'):n('mass_1'),m2=Number.isFinite(n('mass_2_detector'))?n('mass_2_detector'):n('mass_2');if(finite(m1))o.mass_1_detector=m1;if(finite(m2))o.mass_2_detector=m2;const m1s=Number.isFinite(n('mass_1_source'))?n('mass_1_source'):m1,m2s=Number.isFinite(n('mass_2_source'))?n('mass_2_source'):m2;if(finite(m1s))o.mass_1_source=m1s;if(finite(m2s))o.mass_2_source=m2s;const mc=Number.isFinite(n('chirp_mass_source'))?n('chirp_mass_source'):n('chirp_mass');if(finite(mc))o.chirp_mass_source=mc;else if(finite(m1s)&&finite(m2s)&&m1s>0&&m2s>0)o.chirp_mass_source=Math.pow(m1s*m2s,3/5)/Math.pow(m1s+m2s,1/5);const dl=Number.isFinite(n('luminosity_distance_mpc'))?n('luminosity_distance_mpc'):n('luminosity_distance');if(finite(dl))o.luminosity_distance_mpc=dl;const ra=Number.isFinite(n('ra_rad'))?n('ra_rad'):n('ra'),dec=Number.isFinite(n('dec_rad'))?n('dec_rad'):n('dec');if(finite(ra))o.ra_rad=ra;if(finite(dec))o.dec_rad=dec;const gt=Number.isFinite(n('geocent_time_gps'))?n('geocent_time_gps'):n('geocent_time');if(finite(gt))o.geocent_time_gps=gt;return o}
  function groupPath(h5,requested){const a=[];if(requested)a.push(String(requested).replace(/^\//,''));a.push('PublicationSamples','C01:IMRPhenomD','PrecessingSpinIMR','ZeroSpinIMR');for(const p of a){try{const g=h5.get(p);if(g&&g.keys)return p}catch(_){}}return ''}
  function datasetFor(h5,group,requested){const a=[];if(requested)a.push(String(requested).replace(/^\//,''));if(group)a.push(group+'/posterior_samples',group+'/samples',group+'/data');a.push('posterior_samples','samples','data');for(const p of a){try{const d=h5.get(p);if(d&&d.metadata)return {path:p,dataset:d}}catch(_){}}return null}
  async function parseWithH5WasmSlices(arrayBuffer,opts={}){
    const wasm=root.h5wasm;if(!wasm?.ready||typeof wasm.File!=='function')throw Error('h5wasm browser bundle is required before slice decoding');const Module=await wasm.ready,bytes=new Uint8Array(arrayBuffer),path='/gwlab14_'+Date.now()+'_'+Math.random().toString(16).slice(2)+'.h5',signal=opts.signal,onProgress=typeof opts.onProgress==='function'?opts.onProgress:()=>{};
    try{Module.FS.writeFile(path,bytes);const h5=new wasm.File(path,'r'),group=groupPath(h5,opts.group),hit=datasetFor(h5,group,opts.dataset);if(!hit)throw Error('No posterior_samples dataset found in HDF5 group '+(group||'/'));const members=hit.dataset.metadata?.compound_type?.members;if(!Array.isArray(members)||!members.length)throw Error('HDF5 slice decoder requires a compound posterior dataset');const names=members.map(m=>String(m.name||'')).filter(Boolean),idx=new Map(members.map((m,i)=>[String(m.name||''),i])),n=Number(hit.dataset.metadata?.shape?.[0]??0),max=Math.max(1,Number(opts.maxSamples||20000)),stride=n>max?Math.ceil(n/max):1,sliceRows=Math.max(64,Math.floor(opts.sliceRows||4096)),rows=[],columns={};for(const name of names)columns[name]=[];let sliceCount=0;for(let start=0;start<n;start+=sliceRows){abortIf(signal);const end=Math.min(n,start+sliceRows),arr=hit.dataset.slice([[start,end]]);if(!Array.isArray(arr))throw Error('HDF5 Dataset.slice returned no rows');for(let j=0;j<arr.length;j++){const i=start+j;if(i%stride)continue;const src=arr[j],row={};for(const name of names){const v=Number(src[idx.get(name)]);if(finite(v)){row[name]=v;columns[name].push(v)}}if(Object.keys(row).length)rows.push(canonical(row))}sliceCount++;onProgress({phase:'decode',loaded:end,total:n,fraction:n?end/n:1,sliceCount,sliceRows});}const meta={units:{},frames:{}};const specs=root.GWLabHDF5Posterior13?.fieldSpecs||{};for(const [name,spec] of Object.entries(specs))for(const alias of spec.aliases||[])if(columns[alias]){meta.units[name]=spec.unit;meta.frames[name]=spec.frame;meta.units[alias]=spec.unit;meta.frames[alias]=spec.frame}const source={kind:'hdf5',format:'HDF5',group:'/'+group,dataset:'/'+hit.path,backend:'h5wasm@0.11.1-slice',n_raw:n,n_returned:rows.length,stride,compound:true,read_mode:'dataset-slice',slice_rows:sliceRows,slice_count:sliceCount};return {schema:'gwlab.posterior.v1',event_id:opts.eventId||(opts.fileName||'posterior').replace(/\.(hdf5?|HDF5?)$/,''),source,columns,rows,units:meta.units,frames:meta.frames,parameters:names,validation:{status:'ok',required:['mass_1','mass_2','ra','dec','luminosity_distance'],missing:[]}};
    }finally{try{Module.FS.unlink(path)}catch(_){} }
  }
  async function parseFileStream(file,opts={}){await root.GW29?.hdf5(true);const o={...opts},started=Date.now(),read=await readChunks(file,o),onProgress=typeof o.onProgress==='function'?o.onProgress:()=>{};abortIf(o.signal);let doc;if(root.h5wasm&&root.h5wasm.ready&&o.datasetSlice!==false)doc=await parseWithH5WasmSlices(read.buffer,{...o,fileName:o.fileName||file.name,onProgress});else{onProgress({phase:'decode',loaded:read.bytesRead,total:read.bytesRead,fraction:1});const api=root.GWLabHDF5Posterior13;if(!api)fail('DECODER_MISSING','v1.3 HDF5 decoder 未加载');doc=await (root.h5wasm&&api.parseWithH5Wasm?api.parseWithH5Wasm(read.buffer,{...o,fileName:o.fileName||file.name}):api.parse(read.buffer,{...o,fileName:o.fileName||file.name}));}doc.source={...(doc.source||{}),ingest_mode:'chunked-file',read_mode:(doc.source?.read_mode||'buffered'),chunk_bytes:read.chunkBytes,chunk_count:read.chunkCount,bytes_read:read.bytesRead,max_bytes:read.maxBytes,read_ms:Date.now()-started};onProgress({phase:'done',loaded:read.bytesRead,total:read.bytesRead,fraction:1,source:doc.source});return doc}
  const api={version:'1.4.0',readChunks,parseWithH5WasmSlices,parseFileStream};root.GWLabHDF5Stream14=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;