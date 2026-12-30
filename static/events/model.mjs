// The GWTC-1 public GPS field is rounded to tenths of a second. All arithmetic
// below uses small offsets from the integer file epoch, never float GPS deltas.
export const fs = 4096, anchor = 3072, stepMS = 1000/fs
export const intervals = [[-300,150], [-125,75], [-600,350]]
export const freq = Array.from({length:39},(_,k)=>40+8*k)
export const traces = ['H1','L1','V1']
const kernel = freq.map(f=>{
  const w=Array.from({length:256},(_,j)=>.5-.5*Math.cos(Math.PI*j/128))
  return {c:w.map((a,j)=>a*Math.cos(2*Math.PI*f*j/fs)),
          s:w.map((a,j)=>a*Math.sin(2*Math.PI*f*j/fs))}
})
export function offset(event) {
  const [seconds,decimal='0']=event.gps.split('.')
  return (event.zero/fs - (Number(seconds)-event.start))*1000 - Number('0.'+decimal)*1000
}
export const at=(event,k)=>k*stepMS+offset(event)
export function gps(event,k) {
  const sample=event.zero+k
  return String(event.start+Math.floor(sample/fs))+(sample%fs/fs).toFixed(12).slice(1)
}
export const rangeMS=interval=>[Math.ceil(interval[0]/stepMS),Math.floor(interval[1]/stepMS)]
export const rms=(series,k)=>{
  // 205 samples centred on cursor, ~50.05 ms.
  const j=anchor+k
  let p=0
  for(let n=j-102;n<=j+102;n++)p+=series.white[n]**2
  return Math.sqrt(p/205)
}
export function power(series,k,out=new Float32Array(freq.length)) {
  // Periodic 256-sample Hann, 512-point DFT on the displayed bins only.
  const j=anchor+k-128
  for(let f=0;f<freq.length;f++){
    const {c,s}=kernel[f]
    let u=0,v=0
    for(let t=0;t<256;t++){
      const a=series.white[j+t]
      u+=a*c[t];v+=a*s[t]
    }
    out[f]=10*Math.log10(Math.max(1e-30,(u*u+v*v)/series.background[f]))
  }
  return out
}
export function spectrogram(series){
  const frames=[]
  // Fixed 8-sample hop. Changing the visible time range leaves tiles unchanged.
  for(let k=-2472;k<=1448;k+=8)frames.push(power(series,k))
  return {frames,lo:-2472,hop:8}
}
export function check(data,event){
  if(data.key!==event.key)throw Error('Event identifier mismatch')
  for(const name of Object.keys(event.files)){
    const row=data.streams[name]
    for(const [key,n] of [['white',5121],['strain',5121],['psd',631],['background',39]]){
      const a=row[key]
      if(!a||a.length!==n||!a.every(Number.isFinite)||(['psd','background'].includes(key)&&a.some(x=>x<=0)))throw Error('Invalid '+name+' '+key)
    }
  }
  return data
}
export function csv(pair,interval){
  const [lo,hi]=rangeMS(interval)
  const titles=pair.flatMap(({event,site},i)=>['gps_s','dt_ms','h_35_350','white_rms_units'].map(s=>['AB'[i],event.name,site,s].join('_')))
  const rows=[['relative_sample',...titles].join(',')]
  for(let k=lo;k<=hi;k++){
    const values=pair.flatMap(({event,series})=>[gps(event,k),at(event,k).toFixed(9),
      (series.strain[anchor+k]*1e-21).toExponential(7),series.white[anchor+k]])
    rows.push([k,...values].join(','))
  }
  return rows.join('\n')+'\n'
}
export function spectraCSV(pair){
  const head=pair.map(({event,site},i)=>['AB'[i],event.name,site,'ASD_per_sqrt_Hz'].join('_'))
  const rows=[['frequency_Hz',...head].join(',')]
  for(let i=0;i<631;i++)rows.push([35+i/2,...pair.map(p=>Math.sqrt(p.series.psd[i]).toExponential(8))].join(','))
  return rows.join('\n')+'\n'
}
