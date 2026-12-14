'use strict';
// Private catalog geometry; authored scalar/Normal controls only. No native writeback.
const assert=require('node:assert/strict'),R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),S=require('./semantic-transfer.cjs'),B=require('./height16-review-budget.cjs'),{auditPartGradients}=require('./part-height-gradient-audit.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs');
const {auditIslands,describeIslands}=require('./uv-island-correspondence-audit.cjs'),{isolateChartField}=require('./height16-exact-chart-field.cjs');
const height={id:'height-ramp',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:Math.floor((i>>2)%64*2+Math.floor(i/256)*2))};
const normal={id:'normal-1',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)};
const ratio=(a,b)=>b?a/b:null;
function caseAudit(source,target,plan,size,input=height,withIslands=false){
 const budget=B.estimate({requested:size,columns:1,maps:2,sourceBytes:B.sourceBytes([input]),mode:'raw'});
 const row={size,budget,automaticApplication:false,pairs:plan.pairs.length,texels:size*size};
 if(!budget.admitted)return {...row,reason:budget.reason};
 const t=Date.now(),times={};
 const stage=(name,fn)=>{const start=Date.now();try{return fn()}finally{times[name]=Date.now()-start}};
 try{
  const baked=stage('bakeMs',()=>M.bake(source,target,plan,[normal,input],size,size,{filter:'bilinear'})),h=baked.outputs[1],n=baked.outputs[0];
  const chartLabels=withIslands?stage('chartLabelsMs',()=>({source:describeIslands(source).parts.map(p=>p.labels),target:describeIslands(target).parts.map(p=>p.labels)})):null;
  const geo=stage('correspondenceMs',()=>R.correspondence(source,target,plan,size,size,{mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,provenance:withIslands,...(withIslands?{chartLabels}:{})}));
  assert.deepEqual(geo.coverage,h.coverage,'same geometric coverage');
  const {field,parts}=stage('captureMs',()=>auditPartGradients(source,target,plan,geo,h,n,input,50,'bilinear','deformed','one-sided',true,{resolutionLimit:size>256?512:256,compact:true}));
  let accepted=0,candidates=0;const rejected={};
  for(const p of parts){accepted+=p.accepted;candidates+=p.candidates;assert.equal(p.candidates,p.accepted+Object.values(p.rejected).reduce((a,b)=>a+b,0));for(const [key,v] of Object.entries(p.rejected))rejected[key]=(rejected[key]||0)+v}
  assert.equal(field.owners.filter(v=>v>=0).length,accepted);
  const geometry=baked.geometry.acceptedTexels,normalAccepted=n.report.acceptedTexels;
  assert(accepted<=normalAccepted&&normalAccepted<=geometry&&geometry<=row.texels);
  const solved=stage('solveMs',()=>reconstructHeight(field)),q=stage('quantizationMs',()=>auditQuantization(field,solved,'height16-only'));
  let comparable=0;
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const i=y*size+x;if(field.validX[i-1]&&field.validX[i]&&field.validY[i-size]&&field.validY[i])comparable++}
  if(solved.coverage)assert(solved.coverage.every((v,i)=>!v||h.coverage[i]===1&&n.coverage[i]===1),'no fabricated coverage');
  const high16Passed=!!solved.floatPreview&&q.high16?.allPassed===true;
  const previewComparable=high16Passed?comparable:0;
  let rangeExperiment=null;
  if(solved.reason==='height-out-of-range'){
   const shifted=stage('rangeSolveMs',()=>reconstructHeight({...field,rangeMode:'bounded-shift-preview'})),shiftedQ=stage('rangeQuantizationMs',()=>auditQuantization(field,shifted,'height16-only'));
   const passed=!!shifted.floatPreview&&shiftedQ.high16?.allPassed===true;
   rangeExperiment={strictMin:solved.min,strictMax:solved.max,rangeAudit:shifted.rangeAudit??null,min:shifted.min,max:shifted.max,reason:shifted.reason||shiftedQ.reason||(!passed?'16-bit tolerance':!comparable?'no complete comparison stencils':null),floatResidual:shifted.residual??null,high16:shiftedQ.high16??null,high16Passed:passed,previewComparable:passed?comparable:0,automaticApplication:false};
   if(shifted.coverage)assert.deepEqual(shifted.coverage,solved.coverage,'range experiment cannot invent coverage');
  }
  let islandAudit=null;
  if(withIslands)try{islandAudit=stage('islandAuditMs',()=>auditIslands(source,target,plan,geo,field));assert.equal(islandAudit.totalGeometry,geometry);assert.equal(islandAudit.totalCenters,accepted);assert.equal(islandAudit.totalStencils,comparable)}catch(e){if(!/^(island raster budget|source island raster count budget|source island raster work budget)$/.test(e.message))throw e;islandAudit={reason:e.message,automaticApplication:false}}
  const chartRun=(mode)=>{let result=null;try{
   const isolated=stage(mode+'ChartMs',()=>isolateChartField(source,target,geo,field,mode)),r=isolated.report;
   assert.equal(r.geometry,geometry);assert.equal(r.centers,accepted);assert.equal(r.edges,solved.edges);
   const attempt=stage(mode+'SolveMs',()=>reconstructHeight(isolated.field)),precision=stage(mode+'QuantizationMs',()=>auditQuantization(isolated.field,attempt,'height16-only')),passed=!!attempt.floatPreview&&precision.high16?.allPassed===true;
   if(attempt.coverage)assert(attempt.coverage.every((v,i)=>!v||field.owners[i]>=0),'isolated chart may not create coverage');
   result={...r,components:attempt.components,reason:attempt.reason||precision.reason||(!passed?'16-bit tolerance':!r.comparable?'no complete comparison stencils':null),high16:precision.high16??null,previewComparable:passed?r.comparable:0};
  }catch(e){if(e.message!=='high-resolution component budget')throw e;result={reason:e.message,automaticApplication:false,previewComparable:0}}return result};
  const chartExperiment=withIslands?chartRun('strict-triangle'):null,chartConsensusExperiment=withIslands?chartRun('chart-consensus'):null;
  return {...row,rangeExperiment,...(withIslands?{islandAudit,chartExperiment,chartConsensusExperiment}:{}),geometry,normalAccepted,candidates,accepted,rejected,edges:solved.edges,components:solved.components,iterations:solved.iterations,iterationLimit:solved.iterationLimit,floatResidual:solved.residual??null,high16:q.high16??null,high16Passed,comparable,previewComparable,acceptedOfGeometry:ratio(accepted,geometry),previewOfGeometry:ratio(previewComparable,geometry),previewOfAtlas:ratio(previewComparable,row.texels),reason:solved.reason||q.reason||(!high16Passed?'16-bit tolerance':!comparable?'no complete comparison stencils':null),parts:parts.map(p=>({targetPart:p.targetPart,candidates:p.candidates,accepted:p.accepted,rejected:p.rejected})),times,totalMs:Date.now()-t};
 }catch(e){
  // Expected bounded work refusal is reportable; unexpected defects still fail CI.
  const message=String(e.message||e);
  if(!/^(BVH visit budget|triangle test budget|triangle bounds budget|raster budget|group BVH budget|high-resolution component budget|estimated bake buffer budget)$/.test(message))throw e;
  return {...row,reason:message,times,totalMs:Date.now()-t};
 }
}
function runAudit(b,sizes=[256,512]){
 assert.equal(b.meta.uvDivisor,1024,'single-column fixture UV divisor');
 for(const model of [b.source,b.target])for(const p of model.parts)assert(p.uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'normalized UV');
 const mapping=(source,target,pairs)=>({format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs,exclusions:[]});
 const rank=S.rank(b.source,b.target,{strategy:'surface'}),plan=mapping(b.source,b.target,rank.results.filter(x=>x.status!=='unmatched').map(x=>{const c=x.candidates[0];return {sourcePart:c.sourcePart,targetPart:x.targetPart,confirmed:true,crossRoleConfirmed:true,evidence:'unapproved numeric experiment',settings:{...R.defaults(),maxDistance:.06,minNormalDot:.55,ambiguityDistance:.002,scale:c.suggestedScale,translation:c.suggestedTranslation}}}));
 const rows=sizes.map(size=>caseAudit(b.source,b.target,plan,size,height,true));
 return {models:[b.source.id,b.target.id],kind:'actual catalog geometry, synthetic ramp and Normal; not artistic adaptation or native export',rows};
}
function comparePrevious(report,previous){
 const a=report.rows.find(x=>x.size===256),b=previous.rows.find(x=>x.name==='cross'&&x.size===256);
 assert(a&&b,'required 256px cross reference');
 assert.deepEqual(report.models,previous.models,'same real fixture');
 assert.equal(a.geometry,b.geometry,'geometry parity');
 assert.equal(a.accepted,b.bilinearPrecision.parts.reduce((sum,p)=>sum+p.accepted,0),'compact capture parity');
 assert.equal(a.edges,b.reconstruction.edges,'edge parity');
 assert.equal(a.components,b.reconstruction.components,'component parity');
 assert.deepEqual(a.high16,b.reconstruction.quantization.high16,'Height16-only gate parity');
 return true;
}
if(require.main===module){const fs=require('node:fs'),b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),report=runAudit(b);if(process.argv[3])report.previous256Parity=comparePrevious(report,JSON.parse(fs.readFileSync(process.argv[3],'utf8')));fs.writeFileSync(__dirname+'/height16-real-resolution-audit.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
module.exports={caseAudit,runAudit,comparePrevious};
