'use strict';
// Exact UV triangle multiset equality only. Not a material equivalence proof.
// Shared-source preview requires an explicit revision-bound group confirmation.
const check=(v,m)=>{if(!v)throw Error(m)};
function exactUvGroups(model,desc){
 check(desc?.modelId===model.id&&desc.parts.length===model.parts.length,'shared atlas descriptor identity');
 const signatures=new Map(),rows=desc.parts.flatMap(p=>p.islands),triangles=Array.from({length:desc.islands},()=>[]);
 for(const [k,p] of model.parts.entries()){
  const d=desc.parts[k];check(d.id===p.id&&d.labels.length===p.idx.length/3,'shared atlas part identity');
  for(let t=0;t<d.labels.length;t++){
   const id=d.labels[t];if(id<0)continue;
   const v=p.idx.slice(3*t,3*t+3).map(i=>JSON.stringify(p.uv.slice(2*i,2*i+2))).sort();
   triangles[id].push(JSON.stringify(v));
  }
 }
 for(const row of rows){
  const ts=triangles[row.id];check(ts.length===row.triangles,'shared atlas triangle accounting');
  // Duplicated UV triangles inside a chart are not a simple shared domain.
  if(new Set(ts).size!==ts.length)continue;
  const signature=JSON.stringify(ts.sort());let g=signatures.get(signature);if(!g){g=[];signatures.set(signature,g)}g.push(row.id);
 }
 const groups=[...signatures.values()].filter(g=>g.length>=2).map(g=>g.sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]);
 return {groups,chartCount:desc.islands,sharedCharts:groups.reduce((n,g)=>n+g.length,0),automaticApplication:false,warning:'Exact UV triangle multiset equality only; no material semantics or authorization inferred.'};
}
function confirmedSharedRasterDescriptor(model,desc,binding,confirmations,requireNormal=false){
 check(typeof requireNormal==='boolean','shared normal option');
 check(Array.isArray(confirmations)&&confirmations.length>=1&&confirmations.length<=4,'shared atlas group budget');
 const available=exactUvGroups(model,desc),aliases=new Map(),approved=[];
 for(const c of confirmations){
  check(c?.binding===binding&&c.confirmed===true&&typeof c.evidence==='string'&&c.evidence.trim().length>0&&c.evidence.length<=512&&Array.isArray(c.charts)&&c.charts.length>=2&&c.charts.length<=32,'explicit shared atlas confirmation');
  if(requireNormal)check(c.normalConvention==='workshop-cotangent-v1'&&c.normalConfirmed===true,'explicit shared Normal convention confirmation');
  const ids=c.charts.slice().sort((a,b)=>a-b);
  check(ids.every(Number.isInteger)&&new Set(ids).size===ids.length,'shared atlas chart IDs');
  // Require the entire exact equivalence group, never an arbitrary subset.
  check(available.groups.some(g=>g.length===ids.length&&g.every((id,i)=>id===ids[i])),'shared atlas exact group required');
  for(const id of ids){check(!aliases.has(id),'duplicate shared atlas group');aliases.set(id,ids[0])}
  approved.push(ids);
 }
 const rasterDescriptor={...desc,parts:desc.parts.map(p=>({...p,labels:Int32Array.from(p.labels,id=>aliases.get(id)??id)}))};
 return {rasterDescriptor,aliases,groups:approved,normalConfirmed:requireNormal,automaticApplication:false};
}
module.exports={exactUvGroups,confirmedSharedRasterDescriptor};
