// Match at absolute coordinate times without phase alignment. KerrGeoPy
// reference records contain the integrated angles, never a wrapped argument.
import {presets} from './inclined.mjs'
import {D} from '../tdi/model.mjs'

export function comparison(data,key,s){
 const rec=data.cases[key]
 if(data.schema!=='gwlab.emri-phase31/1'||rec.sha256!==presets[key]||s.days!==90)throw Error('Unmatched record')
 const rows={}
 for(const name of ['wide','same','coarse']){
  const steps=name==='coarse'?4:8,src=rec[name]
  if(!Array.isArray(src)||src.length!==steps+1)throw Error('Incomplete trajectory')
  rows[name]=src.map((v,i)=>{
   const [day,...phase]=v
   if(day!==s.days*i/steps||phase.length!==3||!phase.every(Number.isFinite))throw Error('Bad reference')
   const table=s.phases(day*D)
   return {day,phase,table,delta:table.map((x,j)=>x-phase[j])}
  })
 }
 const rk=rows.coarse.map(({phase},i)=>phase.map((x,j)=>x-rows.same[2*i].phase[j]))
 return {...rows,rk}
}
export const angle=(phase,id)=>id===3?2*phase[2]:phase[id]
export function csvPhases(rows){
 const lines=['day,radial_table_rad,polar_table_rad,azimuth_table_rad,radial_same_rad,polar_same_rad,azimuth_same_rad,radial_wide_rad,polar_wide_rad,azimuth_wide_rad,radial_same_coarse_rad,polar_same_coarse_rad,azimuth_same_coarse_rad']
 rows.same.forEach(({day,phase,table},i)=>lines.push([day,...table,...phase,...rows.wide[i].phase,...(i%2?['','','']:rows.coarse[i/2].phase)].join(',')))
 return lines.join('\n')+'\n'
}
