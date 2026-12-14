'use strict';
// Called only by the revision-bound material preview. No public writeback.
const {auditPartGradients}=require('./part-height-gradient-audit.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs'),{packHeight16}=require('./height16-preview.cjs'),{tapsBelong}=require('./confirmed-chart-material-preview.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function reviewLocalChartHeight({source,target,plan,geo,allowed,outputs,channels,sourceRaster,sourceAliases=null,globalGrid=null,diagnoseGradientConsensus=false}){
 const height=outputs.find(c=>c.kind==='height'),normal=outputs.find(c=>c.kind==='workshopNormal'),input=channels.find(c=>c.id===height?.id),w=height?.width,h=height?.height,n=w*h,c=geo.correspondence;
 check((globalGrid!==null||w===h)&&w>=3&&h>=3&&w<=512&&h<=512&&allowed instanceof Uint8Array&&allowed.length===n&&sourceRaster instanceof Int32Array&&sourceRaster.length===input.width*input.height,'local relief buffers');
 check(sourceAliases===null||sourceAliases instanceof Map,'source chart aliases');
 // Aliases affect only texture ownership, never the selected triangle frame
 // or the graph's original source/target chart identities.
 const same=(i,j)=>allowed[i]===1&&allowed[j]===1&&c.sourceChart[i]>=0&&c.targetChart[i]>=0&&c.sourceChart[i]===c.sourceChart[j]&&c.targetChart[i]===c.targetChart[j];
 const sample=(i,u,v)=>allowed[i]===1&&tapsBelong(sourceRaster,input.width,input.height,u,v,sourceAliases?.get(c.sourceChart[i])??c.sourceChart[i],'bilinear');
 const resolutionLimit=Math.max(w,h)>256?512:256,coverage=Uint8Array.from(allowed,(v,i)=>v&&height.coverage[i]&&normal.coverage[i]?1:0);
 const audit=auditPartGradients(source,target,plan,{...geo,coverage},height,normal,input,50,'bilinear','deformed','one-sided',true,{resolutionLimit,compact:true,chartGuard:{same,sample},globalGrid}),field=audit.field;
 // Count each failure stage without changing the admitted gradient graph.
 const rejected={coverage:0,confidence:0,discontinuity:0,axes:0,boundary:0,provenance:0},diagnostics={candidates:0,centralAccepted:0,oneSidedAccepted:0,rejected,outerBorder:0,isolatedCenters:0,completeGraphStencils:0};
 for(const p of audit.parts){diagnostics.candidates+=p.candidates;diagnostics.centralAccepted+=p.centralAccepted;diagnostics.oneSidedAccepted+=p.oneSidedAccepted;for(const k of Object.keys(rejected))rejected[k]+=p.rejected[k]}
 for(let i=0;i<n;i++){
  if(coverage[i]&&(i%w===0||i%w===w-1||i<w||i>=n-w))diagnostics.outerBorder++;
  if(field.owners[i]<0)continue;
  const left=i%w>0&&field.validX[i-1],right=field.validX[i],up=i>=w&&field.validY[i-w],down=field.validY[i];
  if(!left&&!right&&!up&&!down)diagnostics.isolatedCenters++;
  if(left&&right&&up&&down)diagnostics.completeGraphStencils++;
 }
 check(diagnostics.candidates===diagnostics.centralAccepted+diagnostics.oneSidedAccepted+Object.values(rejected).reduce((s,v)=>s+v,0),'local gradient rejection accounting');
 const solved=reconstructHeight(field),q=auditQuantization(field,solved,'height16-only'),report={...(globalGrid!==null?{globalGrid,crop:geo.report.crop}:{}),diagnostics,materialOverlap:coverage.reduce((a,b)=>a+b,0),accepted:field.owners.reduce((s,v)=>s+(v>=0?1:0),0),edges:solved.edges,components:solved.components,residual:solved.residual??null,high16Residual:q.high16?.residual??null,comparable:0,automaticApplication:false,warning:'Local raw Height16 gradient comparison only. No material composition, absolute-height shift or native writeback.'};
 check(report.materialOverlap===diagnostics.candidates+diagnostics.outerBorder,'local gradient candidate accounting');
 // Opt-in report only. The strict preview, coverage and original gradients stay unchanged.
 if(diagnoseGradientConsensus){
  if(solved.reason==='inconsistent-gradient-field'){
   const trial=require('./local-gradient-consensus.cjs').reviewGradientConsensus(field);
   report.gradientConsensus={reason:trial.reason,report:trial.report,automaticApplication:false};
   // The weighted fallback is diagnostic only and never supersedes a successful sparse trial.
   if(trial.reason!==null){const weighted=require('./weighted-gradient-clusters.cjs').reviewWeightedGradientClusters(field);report.weightedGradientClusters={reason:weighted.reason,report:weighted.report,automaticApplication:false};}
   else report.weightedGradientClusters={reason:'sparse-consensus-passed',automaticApplication:false};
  }else {report.gradientConsensus={reason:solved.reason===null?'strict-baseline-passed':'strict-baseline-ineligible',baselineReason:solved.reason,automaticApplication:false};report.weightedGradientClusters={reason:report.gradientConsensus.reason,automaticApplication:false};}
 }
 if(!solved.floatPreview||!q.high16?.allPassed)return {width:w,height:h,report,reason:solved.reason||q.reason||'16-bit gradient tolerance not met'};
 check(solved.coverage.every((v,i)=>!v||coverage[i]===1),'local height coverage');
 const packed=packHeight16(w,h,solved.floatPreview,solved.coverage,1,resolutionLimit),original=new Float32Array(n*2),restored=new Float32Array(n*2),mask=new Uint8Array(n);
 const old=i=>height.data[i*4]/255,next=i=>(packed.data[i*4]*256+packed.data[i*4+1])/65535;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
  if(!field.validX[i-1]||!field.validX[i]||!field.validY[i-w]||!field.validY[i])continue;
  check([i-1,i+1,i-w,i+w].every(j=>same(i,j)),'local height stencil crossed chart');
  mask[i]=1;report.comparable++;
  for(const [a,read] of [[original,old],[restored,next]]){a[i*2]=read(i+1)-read(i-1);a[i*2+1]=read(i+w)-read(i-w)}
 }
 return {width:w,height:h,report,reason:report.comparable?null:'no complete comparison stencils',original,restored,mask,packed};
}
module.exports={reviewLocalChartHeight};
