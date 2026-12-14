'use strict';
// Plan a bounded tile on the global UV lattice. No UV remapping or implicit
// substitution of local dimensions for global gradient pixel spacing.
const R=require('./surface-reprojection.cjs'),{describeIslands,rasterIslands}=require('./uv-island-correspondence-audit.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function planChartTile(target,targetChart,atlasSize,halo=2){
 check(Number.isInteger(atlasSize)&&atlasSize>=16&&atlasSize<=2048&&Number.isInteger(halo)&&halo>=2&&halo<=8,'tile atlas/halo');
 const d=describeIslands(target),row=d.parts.flatMap(p=>p.islands)[targetChart];
 check(Number.isInteger(targetChart)&&row?.id===targetChart,'tile target chart');
 const [u0,v0,u1,v1]=row.bounds;
 // Pixel-center bounds, conservatively expanded for second-order stencils.
 const x=Math.max(0,Math.floor(u0*atlasSize)-halo),y=Math.max(0,Math.floor(v0*atlasSize)-halo),right=Math.min(atlasSize,Math.ceil(u1*atlasSize)+halo),bottom=Math.min(atlasSize,Math.ceil(v1*atlasSize)+halo);
 const crop={x,y,width:right-x,height:bottom-y},pixels=crop.width*crop.height;
 const admitted=pixels<=262144&&crop.width<=512&&crop.height<=512;
 return {targetChart,targetPart:row.part,atlasSize,halo,crop,pixels,fullPixels:atlasSize*atlasSize,allocationRatio:pixels/(atlasSize*atlasSize),admitted,reason:admitted?null:'tile buffer budget',automaticApplication:false};
}
function auditChartTile(source,target,plan,targetChart,atlasSize,halo=2){
 const tile=planChartTile(target,targetChart,atlasSize,halo);
 if(!tile.admitted)return {...tile,reason:tile.reason};
 const sd=describeIslands(source),td=describeIslands(target),geo=R.correspondenceCrop(source,target,plan,atlasSize,atlasSize,tile.crop,{mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,provenance:true,chartLabels:{source:sd.parts.map(p=>p.labels),target:td.parts.map(p=>p.labels)}});
 const ownership=rasterIslands(target,td,atlasSize,atlasSize,null,null,tile.crop);
 let selected=0,normalBasis=0,unresolved=0,ownershipRejected=0;
 const pairs=new Map();
 for(let i=0;i<geo.coverage.length;i++){
  if(!geo.coverage[i])continue;
  const c=geo.correspondence;if(c.targetChart[i]<0||c.sourceChart[i]<0){unresolved++;continue}
  if(c.targetChart[i]!==targetChart)continue;
  if(ownership.labels[i]!==targetChart){ownershipRejected++;continue}
  selected++;if(c.basisValid[i])normalBasis++;
  pairs.set(c.sourceChart[i],(pairs.get(c.sourceChart[i])||0)+1);
 }
 const bufferBytes=Object.values(geo.correspondence).reduce((a,b)=>a+b.byteLength,0)+['pixels','coverage','confidence','status','occupied'].reduce((a,k)=>a+geo[k].byteLength,0);
 return {...tile,selected,normalBasis,unresolved,ownershipRejected,ownershipBytes:ownership.labels.byteLength,ownershipRasterWork:ownership.work,geometry:geo.report.acceptedTexels,overlap:geo.report.counts.overlap,rasterWork:geo.report.rasterWork,queries:geo.report.queries,bufferBytes,sourceCharts:[...pairs].map(([chart,pixels])=>({chart,pixels})).sort((a,b)=>b.pixels-a.pixels||a.chart-b.chart),warning:'Only correspondence/provenance buffers are cropped. No local gradient reconstruction, UV rescaling, material composition or native export.'};
}
module.exports={planChartTile,auditChartTile};
