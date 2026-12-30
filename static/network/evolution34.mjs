// CEb60 angle-only templates. Total PSD remains budget(...).foregroundAsd²
// at the actual signal frequency. See evolution34.md for provenance and limits.
import {templates} from './evolution34-data.mjs'

export const availableBandHz=Object.freeze([1e-4,4e-3])
const yearsGrid=[.5,1,2,4],removedCounts=[225,548,683,1705],localCount=795503

// Nonnegative, C¹ quadratic B-spline in log frequency. Reflect the two
// external control rows to meet the constant extension with zero slope.
function blend(usedHz,last){
 const [lo,hi]=availableBandHz
 const x=last*Math.log(usedHz/lo)/Math.log(hi/lo)
 const j=Math.round(x),d=x-j
 const parts=new Map()
 for(const [i,w] of [[Math.abs(j-1),.5*(.5-d)**2],[j,.75-d*d],
                     [j===last?last-1:j+1,.5*(.5+d)**2]]){
   if(w>0)parts.set(i,w+(parts.get(i)||0))
 }
 return [...parts].sort((a,b)=>a[0]-b[0])
}

// Frequencies in Hz. The subtraction horizon is a discrete scenario,
// separate from the coherent integration time and detector duty cycle.
export function foregroundFor(frequencyHz,years){
 if(!Number.isFinite(frequencyHz)||frequencyHz<1e-4||frequencyHz>.1)throw RangeError('Frequency outside 0.1–100 mHz')
 if(years===0)return {nodes:[],frequencyHz,years,clamped:false,usedHz:null,
   remaining:null,removed:null,planeFraction:null,effectiveSources:null,meanHz:null}
 const year=yearsGrid.indexOf(years)
 if(year<0)throw RangeError('Use a residual horizon of 0.5, 1, 2 or 4 years, or 0 to disable')
 const usedHz=Math.min(frequencyHz,availableBandHz[1])
 const data=templates[year],terms=blend(usedHz,data.length-1),nodes=[]
 let planeFraction=0,meanHz=0,power2=0,total=0
 for(const [i,w] of terms){
   const row=data[i]
   planeFraction+=w*row[0]
   meanHz+=w*row[1]
   // ESS is calculated from the full source weights. The neighbouring
   // kernels overlap, so treating their effective counts as additive fails.
   for(const [j,v] of terms)power2+=w*v*data[Math.max(i,j)][2+Math.abs(i-j)]
   for(let k=5;k<row.length;k+=3){
     const weight=w*row[k+2]
     if(weight>0){
       nodes.push({lon:row[k],lat:row[k+1],weight})
       total+=weight
     }
   }
 }
 for(const p of nodes)p.weight/=total
 const removed=removedCounts[year]
 return {nodes,frequencyHz,years,clamped:frequencyHz!==usedHz,usedHz,
   remaining:localCount-removed,removed,planeFraction,effectiveSources:1/power2,meanHz}
}
