// Time is always the H1 clock. For a signal arriving earlier at L1, d < 0,
// so the L1 observation at H1 index j is read at j+d. No circular shifts.
function observationModel20(E,table,filter){
 const fs=E.fs, N=E.filtered.H1.length
 const refLo=Math.ceil((E.window[0]-E.t0)*fs),refHi=Math.ceil((E.window[1]-E.t0)*fs)
 let j0=refLo
 for(let j=refLo+1;j<refHi;j++)if(Math.abs(E.filtered.H1[j])>Math.abs(E.filtered.H1[j0]))j0=j
 const displayReference=E.t0+j0/fs,tAt=j=>(j-j0)/fs,displayToIndex=t=>j0+t*fs
 function sample(data,x){
   if(x<0||x>data.length-1||!Number.isFinite(x))return NaN
   const k=Math.floor(x),u=x-k
   if(!u)return data[k]
   if(k===0||k+2>=data.length)return NaN
   return data[k]+u*((data[k+1]-data[k-1])/2+u*(data[k+1]-2*data[k]+data[k-1])/2+
     (u*u-1)*(data[k+2]-3*data[k+1]+3*data[k]-data[k-1])/6)
 }
 // q0 and q90 use the SAME h+ scale at 45 deg. A separate h-cross
 // inclination factor here would bias the phase and gain parameterization.
 const x=new Float64Array(2*fs+1), y=new Float64Array(x.length)
 for(let i=0;i<x.length;i++){
   const t=table.tPeak+(i-fs)/fs,v=table.sample(t)
   if(!v.inSupport)continue
   const amp=.75*v.amp*(.5-.5*Math.cos(Math.PI*Math.min(t/.024,1)))
   x[i]=amp*Math.cos(v.phase);y[i]=amp*Math.sin(v.phase)
 }
 const q0=filter(x),q90=filter(y)
 const basis=(a,j,z)=>sample(a,fs+j-j0-z)
 const shifts=Array.from({length:81},(_,k)=>(k-40)*1e3/fs)
 function windowed(range){
   const start=Math.ceil(displayToIndex(range[0])),end=Math.ceil(displayToIndex(range[1]))
   if(start<fs*.01+2||end>N-fs*.01-2||end-start<8)throw RangeError('分析窗口超出双站记录')
   const h=E.filtered.H1,l=E.filtered.L1
   function pearson(ms){
     let sx=0,sy=0,xx=0,yy=0,xy=0
     const d=ms*fs/1e3,n=end-start
     for(let j=start;j<end;j++){
       const u=h[j],v=sample(l,j+d)
       sx+=u;sy+=v;xx+=u*u;yy+=v*v;xy+=u*v
     }
     const den=Math.sqrt((xx-sx*sx/n)*(yy-sy*sy/n))
     return den>0?(xy-sx*sy/n)/den:NaN
   }
   const scan=shifts.map(pearson)
   const bestMs=shifts[scan.indexOf(Math.min(...scan))]
   // Fit the unmodified filtered strain, with no DC offset. Use one H1
   // template time for both sites. Changing the sign for display never
   // changes the inferred parameters, and L1 has no second time freedom.
   function fit(data,delay,z,full){
     let xx=0,xy=0,yy=0,xd=0,yd=0,dd=0
     for(let j=start;j<end;j++){
       const u=basis(q0,j,z),v=basis(q90,j,z),r=sample(data,j+delay)
       xx+=u*u;xy+=u*v;yy+=v*v;xd+=u*r;yd+=v*r;dd+=r*r
     }
     const det=xx*yy-xy*xy
     if(!(dd>0&&det>1e-12*xx*yy))throw RangeError('记录没有能量或模板基底退化')
     const a=(xd*yy-yd*xy)/det,b=(yd*xx-xd*xy)/det
     const explained=a*xd+b*yd
     if(!full)return explained
     const gain=Math.hypot(a,b),phase=gain>0?Math.atan2(-b,a)*180/Math.PI:NaN
     const model=new Float64Array(N),residual=new Float64Array(N),aligned=new Float64Array(N)
     let rr=0,mm=0,dm=0
     for(let j=0;j<N;j++){
       const d=aligned[j]=sample(data,j+delay)
       const m=model[j]=a*basis(q0,j,z)+b*basis(q90,j,z)
       const r=residual[j]=d-m
       if(j>=start&&j<end){rr+=r*r;mm+=m*m;dm+=d*m}
     }
     return {a,b,gain,phase,model,residual,aligned,match:mm>0?dm/Math.sqrt(dd*mm):0,
       rms:Math.sqrt(rr/(end-start)),ratio:Math.sqrt(rr/dd)}
   }
   const limit=Math.floor(.040*fs*4)
   let best=-Infinity,z=0
   for(let k=-limit;k<=limit;k++){
     const v=fit(h,0,k/4,false)
     if(v>best){best=v;z=k/4}
   }
   const H1=fit(h,0,z,true)
   function evaluate(ms){
     const L1=fit(l,ms*fs/1000,z,true)
     return {H1,L1,peakMs:z*1000/fs,edge:Math.abs(z)===limit/4,lag:ms,
       corr:pearson(ms),deltaPhase:((L1.phase-H1.phase+540)%360)-180,relativeGain:L1.gain/H1.gain}
   }
   return {range,start,end,scan,bestMs,evaluate}
 }
 return {windowed,shifts,j0,displayReference,tAt,displayToIndex,sample,q0,q90,basis}
}
