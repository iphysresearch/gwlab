/* v1.4 HEALPix posterior maps. Browser-safe, read-only. */
(function(root){
  'use strict';
  const PI=Math.PI, FULL=2*PI, FULL_DEG2=41252.96124941927;
  const finite=Number.isFinite;
  const bytesOf=ab=>ab instanceof ArrayBuffer?ab:(ArrayBuffer.isView(ab)?ab.buffer.slice(ab.byteOffset,ab.byteOffset+ab.byteLength):null);
  function text(v){
    if(v==null)return '';
    if(typeof v==='string')return v;
    if(v instanceof Uint8Array||ArrayBuffer.isView(v)){try{return new TextDecoder().decode(v).replace(/\0/g,'')}catch(_){} }
    if(Array.isArray(v))return v.map(text).join('');
    return String(v);
  }
  function scalar(d){
    if(!d)return null; const v=d.value;
    if(ArrayBuffer.isView(v))return v.length?v[0]:null;
    if(Array.isArray(v))return v.length?v[0]:null;
    return v;
  }
  function keysOf(g){try{return typeof g?.keys==='function'?g.keys():(g?.keys||[])}catch(_){return []}}
  function nsideFromNpix(npix){const n=Math.sqrt(npix/12);return Number.isInteger(n)?n:null}
  function deinterleave(v){let x=0;for(let bit=0;bit<16;bit++)x|=((v>>(2*bit))&1)<<bit;return x}
  const jrll=[2,2,2,2,3,3,3,3,4,4,4,4],jpll=[1,3,5,7,1,3,5,7,1,3,5,7];
  function nestPix2Ang(nside,ipix){
    const npface=nside*nside,face=Math.floor(ipix/npface),ipf=ipix-face*npface;
    const ix=deinterleave(ipf),iy=deinterleave(ipf>>1);
    let jr=jrll[face]*nside-ix-iy-1,nr=nside,z,kshift=0;
    if(jr<nside){nr=jr;z=1-(nr*nr)/(3*nside*nside)}
    else if(jr<=3*nside){nr=nside;z=(2*nside-jr)*2/(3*nside);kshift=(jr-nside)&1}
    else{nr=4*nside-jr;z=-1+(nr*nr)/(3*nside*nside)}
    let jp=(jpll[face]*nr+ix-iy+1+kshift)/2;
    if(jp>4*nside)jp-=4*nside;if(jp<1)jp+=4*nside;
    let phi=(jp-(kshift+1)*.5)*PI/(2*nr); if(face>=4&&face<8)phi-=PI/4; if(phi<0)phi+=FULL;if(phi>=FULL)phi-=FULL;
    return {ra_rad:phi,dec_rad:Math.asin(Math.max(-1,Math.min(1,z))),theta_rad:Math.acos(Math.max(-1,Math.min(1,z))),phi_rad:phi};
  }
  function ringPix2Ang(nside,ipix){
    const npix=12*nside*nside,ncap=2*nside*(nside-1);let z,phi;
    if(ipix<ncap){const hip=ipix+1,iring=Math.floor((1+Math.sqrt(2*hip-1))/2),iphi=hip-2*iring*(iring-1);z=1-iring*iring/(3*nside*nside);phi=(iphi-.5)*PI/(2*iring)}
    else if(ipix<npix-ncap){const ip=ipix-ncap,iring=Math.floor(ip/(4*nside))+nside,iphi=ip%(4*nside)+1;z=(2*nside-iring)*2/(3*nside);phi=(iphi-.5+((iring+nside)&1)*.5)*PI/(2*nside)}
    else{const ip=npix-ipix,iring=Math.floor((1+Math.sqrt(2*ip-1))/2),iphi=4*iring+1-(ip-2*iring*(iring-1));z=-1+iring*iring/(3*nside*nside);phi=(iphi-.5)*PI/(2*iring)}
    if(phi<0)phi+=FULL;if(phi>=FULL)phi-=FULL;return {ra_rad:phi,dec_rad:Math.asin(Math.max(-1,Math.min(1,z))),theta_rad:Math.acos(Math.max(-1,Math.min(1,z))),phi_rad:phi};
  }
  function pix2ang(nside,ipix,nest){return nest?nestPix2Ang(nside,ipix):ringPix2Ang(nside,ipix)}
  function normalize(prob){const a=Array.from(prob||[],Number).map(x=>finite(x)&&x>0?x:0),sum=a.reduce((x,y)=>x+y,0);if(!(sum>0))throw new Error('HEALPix probability map has no positive mass');return {prob:a.map(x=>x/sum),sum}}
  function credibleMap(prob,levels=[.5,.9],opts={}){
    const norm=normalize(prob),p=norm.prob,nside=nsideFromNpix(p.length);if(!nside)throw new Error('HEALPix npix must equal 12*nside^2');
    const order=Array.from({length:p.length},(_,i)=>i).sort((a,b)=>p[b]-p[a]);let acc=0,at=0;const cuts={};const target=Array.from(levels).sort((a,b)=>a-b);
    for(const i of order){acc+=p[i];while(target.length&&acc>=target[0]){cuts[target.shift()]=i; }if(!target.length)break} 
    const regions={};for(const level of levels){let mass=0,count=0;const selected=[];for(const i of order){if(mass>=level)break;mass+=p[i];count++;selected.push(i)}regions[level]={level,mass,area_deg2:count*FULL_DEG2/p.length,cell_count:count,indices:selected}};
    const peak=order[0],peakAng=pix2ang(nside,peak,!!opts.nest);return {prob:p,nside,npix:p.length,nest:!!opts.nest,order,regions,peak:{ipix:peak,prob:p[peak],...peakAng},pixel_area_deg2:FULL_DEG2/p.length,normalization:norm.sum};
  }
  function mapPoints(map,level=.9,maxPoints=12000){
    const reg=map.regions[level]||map.regions[String(level)]||map.regions[.9], ids=reg?.indices||[];const step=Math.max(1,Math.ceil(ids.length/Math.max(1,maxPoints))),out=[];
    for(let j=0;j<ids.length;j+=step){const ipix=ids[j],a=pix2ang(map.nside,ipix,map.nest),pr=map.prob[ipix],cd=Math.cos(a.dec_rad);out.push({ipix,prob:pr,ra_rad:a.ra_rad,dec_rad:a.dec_rad,x:cd*Math.cos(a.ra_rad),y:cd*Math.sin(a.ra_rad),z:Math.sin(a.dec_rad),credible:level})}return out;
  }
  function draw(canvas,map,level=.9,opts={}){
    if(!canvas||!map)return;const d=root.devicePixelRatio||1,box=canvas.getBoundingClientRect(),w=Math.max(320,Math.round((box.width||640)*d)),h=Math.max(180,Math.round((box.height||300)*d));canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)return;c.fillStyle=opts.background||'#061421';c.fillRect(0,0,w,h);
    const ids=map.regions[level]?.indices||map.regions[String(level)]?.indices||[],all=map.prob,step=Math.max(1,Math.ceil(ids.length/Math.max(1,opts.maxPoints||18000)));let mx=0;for(let ii=0;ii<ids.length;ii++){const vv=Number(all[ids[ii]]);if(vv>mx)mx=vv}
    const x=ra=>((ra/(2*PI))*w), y=dec=>(.5-dec/PI)*h; c.strokeStyle='rgba(155,205,220,.22)';c.lineWidth=d;c.beginPath();for(let k=0;k<=6;k++){const xx=k*w/6;c.moveTo(xx,0);c.lineTo(xx,h)}for(let k=1;k<6;k++){const yy=k*h/6;c.moveTo(0,yy);c.lineTo(w,yy)}c.stroke();
    c.fillStyle='#ffbe6f';for(let j=0;j<ids.length;j+=step){const ip=ids[j],a=pix2ang(map.nside,ip,map.nest),r=2*d+3*d*(all[ip]/mx);c.globalAlpha=.35+.65*all[ip]/mx;c.beginPath();c.arc(x(a.ra_rad),y(a.dec_rad),r,0,2*PI);c.fill()}c.globalAlpha=1;c.fillStyle='#c5dce8';c.font=`${11*d}px ui-sans-serif`;c.fillText(`HEALPix ${Math.round(level*100)}% · ${map.nside} · ${map.regions[level]?.area_deg2.toFixed(2)||'—'} deg²`,12*d,18*d);c.fillText(`peak RA ${(map.peak.ra_rad*180/PI).toFixed(2)}° · DEC ${(map.peak.dec_rad*180/PI).toFixed(2)}°`,12*d,34*d);
  }
  async function parseH5(file,opts={}){await root.GW29?.hdf5(true);if(!file||typeof file.arrayBuffer!=='function')throw new TypeError('parseH5 expects File or Blob');const wasm=root.h5wasm;if(!wasm?.ready||typeof wasm.File!=='function')throw new Error('h5wasm is required for HEALPix HDF5');const Module=await wasm.ready,ab=bytesOf(await file.arrayBuffer()),path='/gw14_skymap_'+Date.now()+'.h5';try{Module.FS.writeFile(path,new Uint8Array(ab));const h5=new wasm.File(path,'r');let base=String(opts.path||'');if(!base){for(const p of ['PublicationSamples/skymap','skymap','C01:IMRPhenomD/skymap','PrecessingSpinIMR/skymap']){try{const g=h5.get(p);if(g?.keys){base=p;break}}catch(_){} }}if(!base)throw new Error('HEALPix skymap group not found');const data=h5.get(base+'/data'),vals=Array.from(data.value||[],Number);const md={};try{const g=h5.get(base+'/meta_data');for(const k of keysOf(g)){try{md[k]=scalar(h5.get(base+'/meta_data/'+k))}catch(_){} }}catch(_){}const nest=/true|nest|1/i.test(text(md.nest)),map=credibleMap(vals,opts.levels||[.5,.9],{nest});map.source={backend:'h5wasm@0.11.1',group:'/'+base,dataset:'/'+base+'/data',metadata:md,bytes:ab.byteLength};map.metadata=md;return map}finally{try{Module.FS.unlink(path)}catch(_){} }}
  const api={normalize,credibleMap,pix2ang,nestPix2Ang,ringPix2Ang,mapPoints,draw,parseH5,nsideFromNpix};root.healpix14=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;