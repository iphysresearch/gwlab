import {IDS,defaults,DAY} from './model.mjs'
import {modes} from './galaxy-charts.mjs'
import {sourceFor} from './population33.mjs'
export const steps=96,periods=[1,7,30,90,180,270,365.25],years=[0,.5,1,2,4]
export const manual={...defaults,frequency:.0014,amplitude:9e-22}
export const limits=[
 ['frequency','频率','Frequency','mHz',.1,100,1e3],
 ['amplitude','应变','Strain','×10⁻²¹',.01,10,1e21],
 ['inclination','倾角','Inclination','°',0,180,1],
 ['lon','黄经','Longitude','°',0,360,1],
 ['lat','黄纬','Latitude','°',-90,90,1],
 ['psi','偏振角','Polarization','°',0,180,1]
]
export const clamp=(v,l,r)=>Math.max(l,Math.min(r,v))
const assign=fn=>Object.fromEntries(IDS.map(k=>[k,fn(k)]))
export function read(p){
 const choice=(k,values,d)=>values.find(v=>String(v)===p.get(k))??d
 const num=(k,defaultValue,l,h)=>p.get(k)?.trim()&&Number.isFinite(+p.get(k))?clamp(+p.get(k),l,h):defaultValue
 const id=p.get('source')||'sdss0651'
 // A named binary may return from the editable v3.2 map. Retain
 // its attribution only if the complete source vector is unchanged.
 const known=sourceFor(id)
 const binary=known&&(!p.has('returned')||Object.entries(known).every(([k,x])=>p.has(k)&&+p.get(k)===x))?known:null
 const selected=IDS.filter(id=>p.get('include')?.split(',').includes(id))
 const days=choice('days',periods,365.25)
 const plan={days,start:Math.round(num('start',0,0,Math.floor(365.25-days)))*DAY,
  duty:assign(id=>Math.round(num('up_'+id,100,0,100))/100),seasonal:p.get('season')!=='0',
  selected:selected.length?selected:[...IDS]}
 const settings={steps,diagnostics:true,angular:choice('angular',['evolving','fixed'],'evolving'),foreground:choice('fg',years,1),oms:assign(id=>num('oms_'+id,1,.25,4)),acc:assign(id=>num('acc_'+id,1,.25,4))}
 const s=binary||{...manual}
 if(!binary){
   for(const [k,,,,l,h,a] of limits)s[k]=num(k,manual[k],l/a,h/a)
   s.phase=num('phase',0,0,360)
 }
 const mode=choice('mode',modes,'network')
 let against=choice('against',modes,'independent')
 if(mode===against)against=mode==='network'?'independent':'network'
 return {s,plan,settings,id:binary?id:'custom',mode,against,
  window:choice('window',[0,10],0),index:Math.round(num('frame',steps,0,steps)),auto:p.get('auto')==='1'}
}
export function params(state,sky=false){
 const {s,plan,settings,id,mode,against,index,auto}=state
 const args={...s,angular:settings.angular,include:plan.selected.join(','),days:plan.days,start:plan.start/DAY,season:+plan.seasonal,fg:settings.foreground}
 for(const k of IDS)Object.assign(args,{['up_'+k]:Math.round(100*plan.duty[k]),['oms_'+k]:settings.oms[k],['acc_'+k]:settings.acc[k]})
 if(sky)Object.assign(args,{metric:'area',kind:'tone',binary:id,skyMode:mode,against,window:state.window,frame:index,auto:+auto})
 else Object.assign(args,{source:id,mode,against,window:state.window,frame:index,auto:+auto})
 return new URLSearchParams(args)
}
function csv(rows){
 return rows.map(row=>row.map(v=>v==null?'':typeof v==='number'?(Number.isFinite(v)?v:''):/[,"\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':String(v)).join(',')).join('\n')+'\n'
}
export function seriesCSV(state,frames){
 const {s,plan,settings,id,mode,against}=state,all=[...modes,...IDS]
 const title=['day','t_s','source','frequency_Hz','h0','lon_deg','lat_deg','inclination_deg','psi_deg','phase_deg','selected','start_s','span_d','alternating','subtraction_yr','mode','compare',
  ...IDS.flatMap(k=>['duty','oms_scale','acc_scale','active','modulation'].map(v=>k+'_'+v)),
  ...all.flatMap(k=>['snr','area90_deg2','major_deg','minor_deg','angle_east_to_north_deg','detector_days','status'].map(v=>k+'_'+v)),
  'taiji_lisa_max_corr','taiji_tianqin_max_corr','lisa_tianqin_max_corr']
 return csv([title,...frames.map(f=>[f.day,f.t,id,s.frequency,s.amplitude,s.lon,s.lat,s.inclination,s.psi,s.phase,plan.selected.join('+'),plan.start,plan.days,+plan.seasonal,settings.foreground,mode,against,
  ...IDS.flatMap((k,i)=>[plan.duty[k],settings.oms[k],settings.acc[k],+f.active[i],f.modulation[i]]),
  ...all.flatMap(k=>{const d=f[k];return [d.snr,d.area,d.major,d.minor,d.angle,d.live,d.status]}),
  ...f.correlations])])
}
export const channels=IDS.flatMap(k=>[k+'_A',k+'_E'])
export function matrixCSV(state,frames){
 const rows=[['day','t_s','model','frequency_Hz','residual_years','channel_i','channel_j','active_i','active_j','total_asd_i','total_asd_j','coherence_magnitude','phase_ij_rad','condition_bound']]
 for(const f of frames)for(let i=0;i<6;i++)for(let j=0;j<6;j++)
   rows.push([f.day,f.t,'network',state.s.frequency,state.settings.foreground,channels[i],channels[j],+f.active[i>>1],+f.active[j>>1],f.asd[i],f.asd[j],f.corr[i][j],f.corrPhase[i][j],f.condition])
 return csv(rows)
}
export function catalogCSV(rows){
 return csv([['id','name','kind','source','lon_deg','lat_deg','frequency_Hz','h0','inclination_deg','psi_deg','phase_deg','period_s','distance_kpc','distance_error_kpc','m1_solar','m2_solar','selectable','class','position_source','simulation_row'],
  ...rows.map(q=>[q.id,q.name,q.kind,q.source,q.lon,q.lat,q.frequency,q.amplitude,q.inclination,q.psi,q.phase,q.period,q.distance,q.distanceError,q.m1,q.m2,+q.selectable,q.className,q.positionSource??q.source,q.row])])
}

export function cadenceCSV(state,points){
 return csv([['day','t_s','frequency_Hz','residual_yr','taiji_mod','lisa_mod','tianqin_mod','taiji_lisa_max_corr','taiji_tianqin_max_corr','lisa_tianqin_max_corr'],
  ...points.time.map((day,i)=>[day,state.plan.start+DAY*day,state.s.frequency,state.settings.foreground,...points.modulation[i],...points.correlations[i]])])
}
export function selectWindow(a,run){
 const {time}=run.highCadence,end=time.length-1,days=a.plan.days
 const half=a.window?Math.min(end/2,Math.round(end*a.window/(2*days))):end/2
 const mid=clamp(a.index*end/steps,half,end-half)
 return [mid-half,mid+half]
}
