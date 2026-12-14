'use strict';
// Bounded read-only resolution comparison. Never resize a target baseline
// implicitly, change a mapping, or weaken the existing reconstruction gates.
const {previewLocalChartPbr}=require('./local-chart-pbr.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function summarize(size,result){
 const r=result.report,d=result.relief?.diagnostics;
 check(result.width===size&&result.height===size&&r&&r.automaticApplication===false,'resolution result identity');
 const eligible=r.eligible,materialOverlap=r.materialOverlap,pbr=r.pbrComparable;
 check([eligible,materialOverlap,pbr].every(v=>Number.isInteger(v)&&v>=0)&&eligible<=size*size&&materialOverlap<=eligible&&pbr<=materialOverlap,'resolution counts');
 check(!result.reason||pbr===0,'refused PBR payload');
 return {size,reason:result.reason,eligible,materialOverlap,acceptedGradients:result.relief?.accepted??0,edges:result.relief?.edges??0,components:result.relief?.components??0,completeGraphStencils:d?.completeGraphStencils??null,pbrComparable:pbr,pbrShare:eligible?pbr/eligible:0,normalizedPbrArea:pbr/(size*size),high16Residual:result.relief?.high16Residual??null,diagnostics:d??null,estimatedBytes:r.estimatedBytes,automaticApplication:false};
}
function compareRows(rows){
 check(Array.isArray(rows)&&rows.length===2&&rows[1].size===rows[0].size*2,'resolution comparison pair');
 const [a,b]=rows;
 const improved=!b.reason&&b.pbrComparable>a.pbrComparable&&b.pbrShare>=a.pbrShare&&b.normalizedPbrArea>=a.normalizedPbrArea;
 return {rows,recommendation:improved?{size:b.size,reason:'More complete PBR stencils without lower eligible share or normalized atlas coverage; manual review only'}:null,automaticApplication:false,warning:'Pixel counts at different resolutions are not equivalent area. Same mapping and source maps; no automatic resize or native approval.'};
}
function compareLocalChartResolution({source,target,plan,channels,selection,sharedAtlas=null,baseline,largerBaseline}){
 const size=baseline?.width,larger=largerBaseline?.width;
 check(Number.isInteger(size)&&size>=3&&larger===size*2&&larger<=512,'resolution comparison dimensions');
 const args={source,target,plan,channels,selection,sharedAtlas};
 const a=summarize(size,previewLocalChartPbr({...args,size,baseline}));
 return compareLargerResolution(args,a,largerBaseline);
}
// Reuse a measured lower-resolution summary only within the same diagnostic fixture.
// The caller must keep the source, mapping, channels and selection identical.
function compareLargerResolution(args,a,largerBaseline){
 const larger=largerBaseline?.width;check(Number.isInteger(a?.size)&&larger===a.size*2&&larger<=512,'resolution comparison dimensions');
 let b;
 try{b=summarize(larger,previewLocalChartPbr({...args,size:larger,baseline:largerBaseline}))}catch(e){
  if(!/^(local PBR buffer budget|chart material buffer budget|island raster budget|chart material source raster budget|high-resolution component budget)$/.test(e.message))throw e;
  b={size:larger,reason:e.message,eligible:0,materialOverlap:0,pbrComparable:0,pbrShare:0,normalizedPbrArea:0,automaticApplication:false};
 }
 return compareRows([a,b]);
}
module.exports={summarize,compareRows,compareLocalChartResolution,compareLargerResolution};
