'use strict';
// Exact chart topology, conservative atlas raster and read-only local correspondence audit.
// Charts use shared geometric+UV edges, not UV proximity or shared corners.
const check=(v,m)=>{if(!v)throw Error(m)};
function describeIslands(model){
 check(model&&Array.isArray(model.parts)&&model.parts.length>0&&model.parts.length<=512,'island model');
 const ids=new Set(),parts=[];let total=0,nextId=0;
 for(const p of model.parts){
  const nv=p.pos?.length/3,nt=p.idx?.length/3;
  check(typeof p.id==='string'&&!ids.has(p.id)&&Number.isInteger(nv)&&nv>=1&&nv<=65536&&Number.isInteger(nt)&&nt>=1&&(total+=nt)<=250000,'island part budget');ids.add(p.id);
  check(Array.isArray(p.pos)&&p.pos.every(Number.isFinite)&&Array.isArray(p.uv)&&p.uv.length===nv*2&&p.uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&Array.isArray(p.idx)&&p.idx.every(v=>Number.isInteger(v)&&v>=0&&v<nv),'island geometry');
  const keys=Array.from({length:nv},(_,i)=>JSON.stringify([...p.pos.slice(i*3,i*3+3),...p.uv.slice(i*2,i*2+2)]));
  const parent=new Int32Array(nt).fill(-1),edges=new Map(),labels=new Int32Array(nt).fill(-1);
  const root=i=>{let j=i;while(parent[j]!==j)j=parent[j];while(i!==j){const k=parent[i];parent[i]=j;i=k}return j};
  const join=(a,b)=>{a=root(a);b=root(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b)};
  let degenerate=0,nonManifoldEdges=0;
  for(let t=0;t<nt;t++){
   const ix=p.idx.slice(3*t,3*t+3),[a,b,c]=ix.map(i=>p.uv.slice(2*i,2*i+2));
   const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   const [pa,pb,pc]=ix.map(i=>p.pos.slice(3*i,3*i+3)),u=pb.map((v,k)=>v-pa[k]),v=pc.map((v,k)=>v-pa[k]),area3=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
   if(Math.abs(d)<1e-12||area3<1e-12){degenerate++;continue}
   parent[t]=t;
   for(let k=0;k<3;k++){const a=keys[ix[k]],b=keys[ix[(k+1)%3]],key=JSON.stringify(a<b?[a,b]:[b,a]),e=edges.get(key);if(!e)edges.set(key,{a:t,b:-1,count:1});else{e.count++;if(e.count===2)e.b=t}}
  }
  for(const e of edges.values())if(e.count===2)join(e.a,e.b);else if(e.count>2)nonManifoldEdges++;
  const byRoot=new Map(),islands=[];
  for(let t=0;t<nt;t++){if(parent[t]<0)continue;const r=root(t);let row=byRoot.get(r);if(!row){row={id:nextId++,part:p.id,firstTriangle:t,triangles:0,bounds:[1,1,0,0],uvArea:0};byRoot.set(r,row);islands.push(row)}
   labels[t]=row.id;row.triangles++;
   const q=p.idx.slice(3*t,3*t+3).map(i=>p.uv.slice(i*2,i*2+2));for(const [x,y] of q){row.bounds[0]=Math.min(row.bounds[0],x);row.bounds[1]=Math.min(row.bounds[1],y);row.bounds[2]=Math.max(row.bounds[2],x);row.bounds[3]=Math.max(row.bounds[3],y)}
   row.uvArea+=Math.abs((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]))/2;
  }
  parts.push({id:p.id,labels,islands,degenerate,nonManifoldEdges});
 }
 return {modelId:model.id,parts,islands:nextId,triangles:total};
}
function rasterIslands(model,desc,w,h,onlyPart=null,onlyChart=null,crop=null){
 check(onlyChart===null||Number.isInteger(onlyChart)&&onlyChart>=0&&onlyChart<desc.islands,'island raster chart');
 check(desc?.modelId===model.id&&Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&w<=(crop?2048:1024)&&h<=(crop?2048:512)&&(crop||w*h<=524288),'island raster dimensions');
 check(!crop||([crop.x,crop.y,crop.width,crop.height].every(Number.isInteger)&&crop.x>=0&&crop.y>=0&&crop.width>0&&crop.height>0&&crop.x+crop.width<=w&&crop.y+crop.height<=h&&crop.width*crop.height<=262144),'island raster crop');
 const left=crop?.x??0,top=crop?.y??0,rw=crop?.width??w,rh=crop?.height??h;
 const labels=new Int32Array(rw*rh).fill(-1);let work=0;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(const [k,p] of model.parts.entries()){
  if(onlyPart!==null&&p.id!==onlyPart)continue;
  const d=desc.parts[k];check(d.id===p.id&&d.labels.length===p.idx.length/3,'island descriptor identity');
  for(let t=0;t<d.labels.length;t++){
   const id=d.labels[t];if(id<0||onlyChart!==null&&id!==onlyChart)continue;const q=p.idx.slice(3*t,3*t+3).map(i=>p.uv.slice(2*i,2*i+2)),area=cross(...q);
   const loX=Math.max(left,Math.ceil(Math.min(...q.map(v=>v[0]))*w-.5)),hiX=Math.min(left+rw-1,Math.floor(Math.max(...q.map(v=>v[0]))*w-.5)),loY=Math.max(top,Math.ceil(Math.min(...q.map(v=>v[1]))*h-.5)),hiY=Math.min(top+rh-1,Math.floor(Math.max(...q.map(v=>v[1]))*h-.5));
   work+=Math.max(0,hiX-loX+1)*Math.max(0,hiY-loY+1);check(work<=12000000,'island raster budget');
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const uv=[(x+.5)/w,(y+.5)/h],a=cross(uv,q[1],q[2])/area,b=cross(q[0],uv,q[2])/area;
    if(Math.min(a,b,1-a-b)<-1e-9)continue;const i=(y-top)*rw+x-left;
    if(labels[i]===-1)labels[i]=id;else if(labels[i]!==id)labels[i]=-2;
   }
  }
 }
 return {labels,work};
}
function auditIslands(source,target,plan,geo,field){
 const {width:w,height:h,owners,validX,validY}=field,n=w*h,c=geo.correspondence;
 check(w<=512&&h<=512&&w*h<=262144&&owners instanceof Int32Array&&owners.length===n&&[validX,validY,geo.coverage].every(a=>a instanceof Uint8Array&&a.length===n)&&c?.part instanceof Int32Array&&c.part.length===n&&c.uv instanceof Float32Array&&c.uv.length===2*n,'island audit buffers');
 const sd=describeIslands(source),td=describeIslands(target),tr=rasterIslands(target,td,w,h),rows=td.parts.flatMap(p=>p.islands.map(r=>({...r,atlasPixels:0,geometry:0,centers:0,completeStencils:0,sourceAmbiguous:0,sourceUnresolved:0,sourceCharts:{}})));
 const partPairs=new Map(plan.pairs.map(p=>[p.targetPart,p])),cache=new Map();
 let sourceRasterWork=0,sourceRasterCount=0,ambiguousTargetPixels=0,unresolvedGeometry=0,crossChartEdges=0,unresolvedChartEdges=0,totalGeometry=0,totalCenters=0,totalStencils=0;
 // At most one source chart raster per target part; retain only current raster.
 const byPart=target.parts.map(p=>[]);
 for(let i=0;i<n;i++){
  const id=tr.labels[i];if(id===-2)ambiguousTargetPixels++;
  if(geo.coverage[i])totalGeometry++;
  if(owners[i]>=0)totalCenters++;
  const full=owners[i]>=0&&i%w>0&&i%w<w-1&&i>=w&&i+w<n&&validX[i-1]&&validX[i]&&validY[i-w]&&validY[i];
  if(full)totalStencils++;
  if(id>=0)rows[id].atlasPixels++;
  if(geo.coverage[i]){
   if(id<0||rows[id].part!==target.parts[c.part[i]]?.id){unresolvedGeometry++}
   else{const r=rows[id];r.geometry++;if(owners[i]>=0)r.centers++;if(full)r.completeStencils++;byPart[c.part[i]].push(i)}
  }
  const edge=j=>{if(id<0||tr.labels[j]<0)unresolvedChartEdges++;else if(tr.labels[j]!==id)crossChartEdges++};
  if(validX[i])edge(i+1);
  if(validY[i])edge(i+w);
 }
 for(let p=0;p<byPart.length;p++){
  if(!byPart[p].length)continue;
  const pair=partPairs.get(target.parts[p].id),ids=pair?.sourceParts||[pair?.sourcePart];
  if(ids.length!==1||!source.parts.some(x=>x.id===ids[0])){for(const i of byPart[p])rows[tr.labels[i]].sourceUnresolved++;continue}
  const id=ids[0];let raster=cache.get(id);
  if(!raster){
   check(sourceRasterCount<32,'source island raster count budget');
   raster=rasterIslands(source,sd,w,h,id);sourceRasterWork+=raster.work;sourceRasterCount++;
   check(sourceRasterWork<=24000000,'source island raster work budget');cache.clear();cache.set(id,raster);
  }
  for(const i of byPart[p]){const r=rows[tr.labels[i]],u=c.uv[2*i],v=c.uv[2*i+1];if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1){r.sourceUnresolved++;continue}
   const x=Math.min(w-1,Math.floor(u*w)),y=Math.min(h-1,Math.floor(v*h)),hit=raster.labels[y*w+x];
   if(hit===-2)r.sourceAmbiguous++;else if(hit<0)r.sourceUnresolved++;else r.sourceCharts[hit]=(r.sourceCharts[hit]||0)+1;
  }
 }
 check(rows.reduce((s,r)=>s+r.geometry,0)+unresolvedGeometry===totalGeometry,'target chart accounting');
 for(const r of rows){const charts=Object.entries(r.sourceCharts).map(([id,pixels])=>({id:+id,pixels})).sort((a,b)=>b.pixels-a.pixels||a.id-b.id);r.sourceCharts=charts;const resolved=charts.reduce((s,c)=>s+c.pixels,0);check(resolved+r.sourceAmbiguous+r.sourceUnresolved===r.geometry,'source chart accounting');r.dominantShare=resolved?charts[0].pixels/resolved:null}
 return {width:w,height:h,targetCharts:td.islands,sourceCharts:sd.islands,targetDegenerate:td.parts.reduce((s,p)=>s+p.degenerate,0),targetNonManifoldEdges:td.parts.reduce((s,p)=>s+p.nonManifoldEdges,0),ambiguousTargetPixels,unresolvedGeometry,crossChartEdges,unresolvedChartEdges,totalGeometry,totalCenters,totalStencils,sourceRasterCount,sourceRasterWork,rows,automaticApplication:false,warning:'Exact edge-connected UV charts; source labels inferred from nearest atlas pixel within the mapped source part, not exact triangle identity. Diagnostic only; no remapping, changed coverage, or export.'};
}
module.exports={describeIslands,rasterIslands,auditIslands};
