 if(o.page==='space'){
   // The spectra have already been transformed back to fractional-frequency
   // amplitude. The axis transform is confined to drawing, not fitting or CSV.
   const logY=dwdScale==='log', top=39, bot=top+(h-135)*.55
   const position=i=>L+i*W/(D.freq.length-1)
   const freq=f=>L+(f-D.freq[0])*W/(D.freq.at(-1)-D.freq[0])
   const all=[D.raw,...D.components,D.residual,D.noiseSpectrum]
   let lo=Infinity,hi=0
   for(const row of all)for(const a of row)if(a>0&&Number.isFinite(a)){
     lo=Math.min(lo,a);hi=Math.max(hi,a)
   }
   const high=hi>0?hi:1,upper=logY?Math.ceil(Math.log10(high)+.06):high*1.08
   const lower=logY?Math.min(upper-1,lo<Infinity?Math.floor(Math.log10(lo)-.06):upper-1):0
   const exponent=v=>'10'+String(v).split('').map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('')
   const graph=(a,b,name,rows)=>{
     label(name,L,a-20,txt,'left',small?11:13)
     const y=v=>b-(b-a)*(v-lower)/(upper-lower)
     const tick=(v,s)=>{
       rule(L,y(v),L+W,y(v))
       label(s,L-7,y(v),sub,'right',small?10:12)
     }
     if(logY){
       const count=upper-lower
       const skip=Math.max(1,Math.ceil(count*17/(b-a)))
       for(let n=0;n<=count;n++){
         if(n===count||n%skip===0&&(count-n)*(b-a)/count>15)tick(upper-n,exponent(upper-n))
         if(n<count&&(b-a)/count>35){
           for(const m of [2,5]){
             const p=y(upper-n-1+Math.log10(m))
             rule(L,p,L+W,p,'#172f42',[2,4])
           }
         }
       }
     }else for(const n of [0,.5,1])tick(upper*n,n?(upper*n).toExponential(1):'0')
     for(let j=-2;j<=2;j++){
       const x=freq(D.carrier+j*1e-6);rule(x,a,x,b);label(j,x,b+12,sub,'center')
     }
     c.save();c.beginPath();c.rect(L,a,W,b-a);c.clip()
     for(const [arr,col,lw,dash=[]] of rows){
       c.beginPath();c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(dash)
       let joined=false
       for(let j=0;j<arr.length;j++){
         const v=arr[j]
         if(!Number.isFinite(v)||v<0||(logY&&v===0)){joined=false;continue}
         c[joined?'lineTo':'moveTo'](position(j),y(logY?Math.log10(v):v));joined=true
       }
       c.stroke()
     }
     c.restore()
   }
   graph(top,bot,'太极 X₂  ·  分数频率幅度谱',[
     ...D.components.map((a,i)=>[a,ink[i]+'ce',1.15]),[D.raw,'#d5e5f5',1.6]])
   graph(bot+52,h-44,'联合拟合残差与纯噪声  ·  同一纵轴',[
     [D.residual,ink[3],1.8],[D.noiseSpectrum,'#ffbd7d',1.4,[4,3]]])
   if(o.truth)for(const r of D.truth){
     const x=freq(r.f);rule(x,top,x,bot,'#f9f9ff8a',[3,3])
   }
   label('相对 3 mHz 的频率偏移 / μHz',L+W/2,h-11,sub,'center')
   if(pick?.j!=null){
     const x=position(pick.j)
     rule(x,top,x,bot,'#fae0b1');rule(x,bot+52,x,h-44,'#fae0b1')
     for(const [arr,col] of [[D.residual,ink[3]],[D.noiseSpectrum,'#ffbd7d']]){
       const v=arr[pick.j]
       if(!Number.isFinite(v)||v<0||(logY&&v===0))continue
       const y=h-44-(h-44-bot-52)*((logY?Math.log10(v):v)-lower)/(upper-lower)
       c.beginPath();c.arc(x,y,3,0,2*Math.PI);c.fillStyle=col;c.fill()
     }
   }
   return x=>({j:Math.min(D.freq.length-1,Math.max(0,Math.round((x-L)/W*(D.freq.length-1))))})
 }
