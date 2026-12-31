// BBH detection efficiencies from the LVK O1–O3 mixture. See selection.md.
export const cuts={early:[9,10,11],late:[.1,1,10]}
const sum=values=>values.reduce((s,v)=>s+v,0)
const normalize=values=>{const total=sum(values);return values.map(x=>x/total)}
const finite=x=>Number.isFinite(x)&&x>=0
export function verifySelection(data,events){
 if(data.schema!=='gwlab.selection/1'||data.retained!==289620||data.inDomain!==127472||
    !(data.totalGenerated>data.retained)||data.sha256!=='81883c571a9fe0b30747c7bc9daca6d358fcd68ef375c7ace0b93aa9ea2e74fe')throw Error('Invalid injection manifest')
 for(const run of ['o1','o2','o3']){
  let previous
  for(const cut of (run==='o3'?cuts.late:[...cuts.early].reverse())){
   const rows=data.runs[run][cut]
   if(rows?.length!==12)throw Error('Missing mass bins')
   rows.forEach((row,i)=>{
    const [n,u,v]=row
    if(row.length!==3||!row.every(finite)||!Number.isSafeInteger(n)||n>data.inDomain||u>1||
      !(v>0)||u*u>v*n*(1+1e-10)||u*u<v*(1-1e-10)||
      previous&&row.some((x,j)=>x<previous[i][j]-1e-12))throw Error('Invalid injection moments')
   })
   previous=rows
  }
 }
 const late=events.filter(e=>e.run.startsWith('O3'))
 if(late.length!==79||late.some(e=>!finite(data.catalogFAR[e.key])))throw Error('Missing catalog FAR')
 return data
}

export function readSettings(params){
 const pick=(key,values,d)=>params.get(key)?.trim()&&values.includes(+params.get(key))?+params.get(key):d
 const raw=params.get('alpha')
 return {early:pick('early',cuts.early,10),late:pick('late',cuts.late,1),
   alpha:raw?.trim()&&+raw>=-4&&+raw<=6?Math.round(100*raw)/100:2.3,
   bin:pick('bin',Array.from({length:12},(_,i)=>i),4)}
}

// Integrated power-law bin probabilities. Within each bin the target remains
// uniform in m1, as in the archived Monte Carlo weights.
export function primary(alpha){
 const p=1-alpha
 return normalize(Array.from({length:12},(_,i)=>{
  const l=10+i*5,span=Math.log1p(5/l)
  return p===0?span:Math.pow(l,p)*Math.expm1(p*span)/p
 }))
}

function prediction(bins,alpha,fold){
 const input=primary(alpha),weights=bins.map((b,i)=>input[i]*(fold?b.efficiency:1))
 const expected=normalize(weights)
 const logL=sum(bins.map((b,i)=>b.events.length*Math.log(expected[i])))
 return {input,expected,logL,efficiency:sum(weights)}
}

export function selectBins(data,events,{early,late}){
 if(!cuts.early.includes(early)||!cuts.late.includes(late))throw Error('Unsupported threshold')
 const bins=data.runs.o1[early].map((row,i)=>{
   const rows=[row,data.runs.o2[early][i],data.runs.o3[late][i]]
   const [recovered,efficiency,second]=row.map((_,j)=>sum(rows.map(r=>r[j])))
   return {lo:10+5*i,hi:15+5*i,recovered,efficiency,second,ess:efficiency**2/second,events:[]}
 })
 for(const e of events){
  const [m,n,,,,snr,z]=e.fields.map(x=>x[0])
  if(m<10||m>=70||n/m<.5||n>m||z>=1||z<0)continue
  if(e.run.startsWith('O3')?data.catalogFAR[e.key]<late:snr>=early)
    bins[Math.floor((m-10)/5)].events.push(e.name)
 }
 // Conditional multinomial likelihood grid. Its limits are UI limits, not priors.
 const best=fold=>{
  let best=-Infinity,alpha
  for(let j=-400;j<=600;j++){
   const {logL}=prediction(bins,j/100,fold)
   if(logL>best){best=logL;alpha=j/100}
  }
  return alpha
 }
 return {bins,count:sum(bins.map(b=>b.events.length)),recovered:sum(bins.map(b=>b.recovered)),
   folded:best(true),naive:best(false)}
}

export function forecast(sample,alpha){
 if(!Number.isFinite(alpha)||alpha< -4||alpha>6)throw Error('Invalid mass slope')
 const {bins,count}=sample
 const {input,expected,efficiency}=prediction(bins,alpha,true)
 const ess=efficiency**2/sum(bins.map((b,i)=>b.second*input[i]**2))
 const rows=bins.map((bin,i)=>({...bin,intrinsic:input[i],detected:expected[i],observed:bin.events.length/count}))
 return {...sample,alpha,rows,efficiency,ess}
}

export function csv(result,settings){
 const lines=['m1_lo_Msun,m1_hi_exclusive_Msun,n_catalog,n_detected_inj,efficiency,sum_w2,kish_ess,model_intrinsic,model_detected,catalog_fraction,alpha,snr_min_o12,far_max_exclusive_o3_per_yr,events']
 for(const r of result.rows)lines.push([r.lo,r.hi,r.events.length,r.recovered,r.efficiency,r.second,r.ess,r.intrinsic,r.detected,r.observed,result.alpha,settings.early,settings.late,r.events.join('|')].join(','))
 return lines.join('\n')+'\n'
}
