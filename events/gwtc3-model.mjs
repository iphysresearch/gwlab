// The catalog values and the specific posterior archive are separate products.
export const fields=['mass_1_source','mass_2_source','chirp_mass_source','chi_eff','luminosity_distance','network_matched_filter_snr','redshift']
export const pairs=[[0,1],[2,3],[4,2]]
export const periods=['O1','O2','O3a','O3b']
export const traces=['GW200311_115853','GW150914','GW170104','GW170809','GW170814','GW170818','GW190408_181802','GW190412','GW190413_052954','GW190413_134308','GW190425','GW190503_185404','GW190513_205428','GW190514_065416','GW190521','GW190521_074359','GW190630_185205','GW190701_203306','GW190814','GW190915_235702','GW190924_021846','GW191109_010717','GW191113_071753','GW191127_050227','GW191204_110529','GW191215_223052','GW191216_213338','GW191219_163120','GW200112_155838','GW200115_042309','GW200129_065458','GW200202_154313','GW200208_130117','GW200224_222234','GW151012','GW151226','GW170608','GW170729','GW170823','GW190421_213856']
export const colors={O1:'#ffad75',O2:'#c5a3ff',O3a:'#65b4fd',O3b:'#61e4d3'}
export const plots=[
 {x:0,y:1,xb:[.9,125],yb:[.9,100],xt:[1,2,5,10,20,50,100],yt:[1,2,5,10,20,50,100]},
 {x:4,y:5,xb:[30,12000],yb:[4,40],xt:[50,100,200,500,1000,2000,5000,10000],yt:[5,8,10,15,20,30]},
 {x:2,y:3,xb:[1,105],yb:[-1,1],xt:[1,2,5,10,20,50,100],yt:[-1,-.5,0,.5,1]}
]
export const format=x=>x==null?'—':String(+x.toPrecision(5)).replace(/^-/, '−')
const frac=(v,[a,b],log)=>log?Math.log(v/a)/Math.log(b/a):(v-a)/(b-a)
export const scaled=(plot,axis,v)=>frac(v,plot[axis+'b'],plot[axis]!==3)
export const point=(e,plot)=>[scaled(plot,'x',e.fields[plot.x][0]),scaled(plot,'y',e.fields[plot.y][0])]
export const filter=(events,period)=>events.filter(e=>!period||period==='all'||(period==='wave'?!!e.strain:period===e.run))
export function verify(c){
 if(c.schema!=='gwlab.gwtc3/1'||c.events.length!==90||c.fields.join('/')!==fields.join('/')||String(c.pairs)!==String(pairs))throw Error('Invalid GWTC-3 catalog')
 if(new Set(c.events.map(e=>e.name)).size!==90)throw Error('Duplicate event')
 for(const e of c.events){
   if(!/^GW\d{6}(_\d{6})?$/.test(e.name)||!periods.includes(e.run)||!e.url.startsWith('https://gwosc.org/eventapi/json/')||
    e.fields.length!==7||!e.fields.every(a=>a.length===3&&Number.isFinite(a[0])&&a.every(x=>x===null||Number.isFinite(x))))throw Error('Invalid event row')
   if(Boolean(e.strain)!==traces.includes(e.name))throw Error('Incorrect strain coverage')
   if(e.strain){
     const s=e.strain,sites=Object.keys(s.files)
     if(s.name!==e.name||s.gps!==e.gps||!sites.length||sites.some(k=>!['H1','L1','V1'].includes(k)||
        s.omitted[k]||s.unavailable?.[k]||!/^[a-f0-9]{64}$/.test(s.files[k].sha256)))throw Error('Invalid strain manifest')
   }
   for(const model of plots)if(!point(e,model).every(v=>v>=0&&v<=1))throw Error('Invalid axis range for '+e.name)
 }
 return c
}
export function checkPE(p,e){
 if(!p||!e.pe||p.file!==e.pe.file||p.sha256!==e.pe.input||p.count!==e.pe.count||p.label!==e.pe.label||
    p.q.length!==5||!p.q.every(a=>a.length===3&&a.every(Number.isFinite)&&a[0]<=a[1]&&a[1]<=a[2])||
    p.pairs.length!==pairs.length)throw Error('Invalid posterior metadata')
 for(const g of p.pairs){
   const [l,h,a,b]=g.bounds
   if(!(Number.isInteger(g.n)&&g.n>=6&&g.n<=38&&g.bounds.every(Number.isFinite)&&h>l&&b>a&&
      g.counts.length===g.n**2&&g.counts.every(v=>Number.isInteger(v)&&v>=0)&&
      g.counts.reduce((a,b)=>a+b,0)===p.count))throw Error('Invalid posterior counts')
 }
 return p
}
export function summarize(grid,level){
 const {n,counts}=grid
 const sorted=counts.slice().sort((a,b)=>b-a)
 const mx=Array(n).fill(0),my=Array(n).fill(0)
 let total=0,limit=0,selected=0
 for(const [j,z] of counts.entries()){mx[j%n]+=z;my[Math.floor(j/n)]+=z;total+=z}
 for(const z of sorted){
   if(selected>=total*level/100&&z<limit)break
   selected+=z;limit=z
 }
 return {total,selected,limit,mx,my,peak:sorted[0],mask:counts.map(v=>v>=limit)}
}
export function csvEvents(events){
 const h=fields.flatMap(k=>[k,k+'_lower_delta',k+'_upper_delta'])
 const rows=[['key','common_name','run','release','GPS_s',...h,'p_astro','posterior_N','trace_ifos','gwosc_url']]
 for(const e of events)rows.push([e.key,e.name,e.run,e.release,e.gps,...e.fields.flat(),e.pastro,e.pe?.count,Object.keys(e.strain?.files||{}).join('+'),e.url])
 return rows.map(r=>r.join(',')).join('\n')+'\n'
}
export function csvGrid(e,g,pair,level){
 const [x,y]=pairs[pair]
 const {total,mask}=summarize(g,level),[a,b,c,d]=g.bounds
 const h=['event','release','group','samples',fields[x]+'_min',fields[x]+'_max',fields[y]+'_min',fields[y]+'_max','count','probability','in_'+level+'pct']
 const rows=g.counts.map((v,k)=>{
   const i=k%g.n,j=Math.floor(k/g.n),fx=t=>a+(b-a)*t/g.n,fy=t=>c+(d-c)*t/g.n
   return [e.name,e.pe.file,e.pe.label,total,fx(i),fx(i+1),fy(j),fy(j+1),v,v/total,+mask[k]].join(',')
 })
 return [h.join(','),...rows].join('\n')+'\n'
}
