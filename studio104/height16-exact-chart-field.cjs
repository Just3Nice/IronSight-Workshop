'use strict';
// Exact selected triangle IDs, not proof of unique closest source surface.
const {describeIslands}=require('./uv-island-correspondence-audit.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function isolateChartField(source,target,geo,field,mode='strict-triangle'){
 const {width:w,height:h,owners,validX,validY,gx,gy}=field,n=w*h,c=geo.correspondence;
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&n<=262144&&owners instanceof Int32Array&&owners.length===n&&[validX,validY,geo.coverage].every(a=>a instanceof Uint8Array&&a.length===n)&&[gx,gy].every(a=>a instanceof Float64Array&&a.length===n)&&['part','sourcePart','sourceTriangle','targetTriangle'].every(k=>c?.[k] instanceof Int32Array&&c[k].length===n),'exact chart buffers');
 check(['strict-triangle','chart-consensus'].includes(mode),'chart field mode');
 const consensus=mode==='chart-consensus';if(consensus)check(['sourceChart','targetChart'].every(k=>c[k] instanceof Int32Array&&c[k].length===n),'chart consensus buffers');
 const sd=describeIslands(source),td=describeIslands(target),sc=new Int32Array(n).fill(-1),tc=new Int32Array(n).fill(-1);
 const next={...field,owners:owners.slice(),validX:validX.slice(),validY:validY.slice()};
 const targetRows=td.parts.flatMap(p=>p.islands);
 const counts={geometry:0,resolvedGeometry:0,centers:0,retainedCenters:0,recoveredGeometry:0,recoveredCenters:0,edges:0,retainedEdges:0,unresolvedEdges:0,crossSourceEdges:0,crossTargetEdges:0,crossBothEdges:0};
 const pairs=new Map();
 const chart=(d,p,t)=>p>=0&&t>=0?d.parts[p]?.labels[t]??-1:-1;
 for(let i=0;i<n;i++){
  if(geo.coverage[i]){counts.geometry++;sc[i]=chart(sd,c.sourcePart[i],c.sourceTriangle[i]);tc[i]=chart(td,c.part[i],c.targetTriangle[i]);const strict=sc[i]>=0&&tc[i]>=0;if(consensus){const a=c.sourceChart[i],b=c.targetChart[i];check(a>=-1&&a<sd.islands&&b>=-1&&b<td.islands,'consensus chart range');if(a>=0&&b>=0){check(targetRows[b].part===target.parts[c.part[i]]?.id,'consensus target identity');if(strict)check(sc[i]===a&&tc[i]===b,'consensus triangle identity');if(!strict){counts.recoveredGeometry++;if(owners[i]>=0&&owners[i]===c.part[i])counts.recoveredCenters++}}sc[i]=a;tc[i]=b}if(sc[i]>=0&&tc[i]>=0)counts.resolvedGeometry++}
  if(owners[i]<0)continue;
  counts.centers++;
  if(sc[i]<0||tc[i]<0||owners[i]!==c.part[i]){next.owners[i]=-1;continue}
  counts.retainedCenters++;
  const key=tc[i]+':'+sc[i];let r=pairs.get(key);if(!r){r={targetChart:tc[i],sourceChart:sc[i],centers:0};pairs.set(key,r)}r.centers++;
 }
 const edge=(i,j,mask)=>{
  counts.edges++;check(j<n&&owners[i]>=0&&owners[j]===owners[i],'invalid input chart edge');
  if(next.owners[i]<0||next.owners[j]<0){counts.unresolvedEdges++;mask[i]=0;return}
  const s=sc[i]!==sc[j],t=tc[i]!==tc[j];if(s||t){counts[s&&t?'crossBothEdges':s?'crossSourceEdges':'crossTargetEdges']++;mask[i]=0;return}
  counts.retainedEdges++;
 };
 for(let i=0;i<n;i++){
  if(validX[i]){check(i%w<w-1,'chart edge wrap');edge(i,i+1,next.validX)}
  if(validY[i])edge(i,i+w,next.validY);
 }
 let comparable=0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(next.validX[i-1]&&next.validX[i]&&next.validY[i-w]&&next.validY[i])comparable++}
 check(counts.edges===counts.retainedEdges+counts.unresolvedEdges+counts.crossSourceEdges+counts.crossTargetEdges+counts.crossBothEdges,'chart edge accounting');
 return {field:next,report:{mode,...counts,comparable,sourceCharts:sd.islands,targetCharts:td.islands,pairs:[...pairs.values()].sort((a,b)=>a.targetChart-b.targetChart||a.sourceChart-b.sourceChart),automaticApplication:false,warning:consensus?'Compatible common-edge chart consensus; triangle identity may be unresolved. Only removes edges from the original field. No remapping or native authorization.':'Selected triangle provenance; ambiguous raster writes unresolved. Edges may only be removed. No new coverage, remapping or native authorization.'}};
}
module.exports={isolateChartField};
