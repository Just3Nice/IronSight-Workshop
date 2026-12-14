'use strict';
// Experimental sparse curl consensus. No writeback, no graph changes.
const {reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs');
function reviewGradientConsensus(field,reconstructHeight,auditQuantization,phase=false){
 const baseline=reconstructHeight(field);
 const {width:w,height:h,owners,gx,gy,validX,validY}=field,n=w*h;
 const minCurl=1e-5,maxDelta=.05,maxFraction=.02;
 const report={baselineReason:baseline.reason,baselineResidual:baseline.residual??null,baselineCurlRms:baseline.curlRms,baselineEdges:baseline.edges,baselineComponents:baseline.components,thresholds:{minCurl,maxDelta,maxFraction},suspectPlaquettes:0,ambiguousPlaquettes:0,candidateEdges:0,corrections:[],automaticApplication:false};
 const reject=reason=>({reason,report,preview:null,correctedField:null});
 if(baseline.reason!=='inconsistent-gradient-field')return reject(baseline.reason===null?'strict-baseline-passed':'strict-baseline-ineligible');
 const curl=new Float64Array(n),active=new Uint8Array(n),degree=new Uint8Array(n);
 for(let i=0;i<n;i++)if(i%w<w-1&&i+w<n&&validX[i]&&validY[i]&&validX[i+w]&&validY[i+1]){
  curl[i]=gx[i]+gy[i+1]-gx[i+w]-gy[i];
  if(Math.abs(curl[i])>=minCurl){active[i]=1;report.suspectPlaquettes++}
 }
 const candidates=[],budget=Math.floor(baseline.edges*maxFraction);
 const consider=(axis,index,a,b,sign)=>{
  if(!active[a]||!active[b])return;
  const ca=curl[a],cb=curl[b],d=-(ca-cb)/(2*sign);
  if(ca*cb>=0||Math.abs(ca+cb)>.10*Math.max(Math.abs(ca),Math.abs(cb))||Math.abs(d)>maxDelta)return;
  degree[a]++;degree[b]++;report.candidateEdges++;
  // Store only a bounded number of candidates. Reject rather than truncate.
  if(candidates.length<=budget)candidates.push({axis,index,a,b,delta:d});
 };
 for(let i=0;i<n;i++)if(active[i]){
  if(i%w<w-2)consider('y',i+1,i,i+1,1);
  if(i+2*w<n)consider('x',i+w,i,i+w,-1);
 }
 for(let i=0;i<n;i++)if(active[i]&&degree[i]!==1)report.ambiguousPlaquettes++;
 if(!report.candidateEdges)return reject('no-consensus-edges');
 if(report.candidateEdges>budget)return reject('correction-budget');
 if(report.ambiguousPlaquettes)return reject('ambiguous-curl-localization');
 const x=gx.slice(),y=gy.slice();
 for(const c of candidates){
  const g=c.axis==='x'?x:y,before=g[c.index],after=before+c.delta;
  if(!Number.isFinite(after)||Math.abs(after)>1)return reject('gradient-range');
  g[c.index]=after;report.corrections.push({...c,owner:owners[c.index],before,after});
 }
 const corrected={...field,gx:x,gy:y},solved=reconstructHeight(corrected);
 report.correctedReason=solved.reason;report.correctedResidual=solved.residual??null;report.correctedCurlRms=solved.curlRms;
 if(solved.reason!==null||!solved.floatPreview||solved.edges!==baseline.edges||solved.components!==baseline.components||!(solved.curlRms<baseline.curlRms))return reject('strict-corrected-gate');
 const q=auditQuantization(corrected,solved,phase?'height16-phase':'height16-only');
 report.high16Residual=q.high16?.residual??null;
 if(!q.high16?.allPassed)return reject('corrected-height16-gate');
 // Audit the accepted result against the original field, separately from the corrected field.
 let energy=0,error=0,unchangedEnergy=0,unchangedError=0,unchangedEdges=0;
 const f=solved.floatPreview;
 const measure=(i,j,old,next)=>{
  const Q=k=>(q.codes?q.codes[k]:Math.round(f[k]*65535))/65535;
  const e=(Q(j)-Q(i)-old)**2;
  energy+=old*old;error+=e;
  if(old===next){unchangedEdges++;unchangedEnergy+=old*old;unchangedError+=e}
 };
 for(let i=0;i<n;i++){if(validX[i])measure(i,i+1,gx[i],x[i]);if(validY[i])measure(i,i+w,gy[i],y[i])}
 report.originalHeight16Residual=energy>1e-20?Math.sqrt(error/energy):null;
 report.unchangedHeight16Residual=unchangedEnergy>1e-20?Math.sqrt(unchangedError/unchangedEnergy):null;
 report.unchangedHeight16Rms=unchangedEdges?Math.sqrt(unchangedError/unchangedEdges):null;
 if(!unchangedEdges||(report.unchangedHeight16Residual===null?report.unchangedHeight16Rms>1e-8:report.unchangedHeight16Residual>.10))return reject('unchanged-edge-height16-gate');
 return {reason:null,report,preview:solved,correctedField:corrected};
}
module.exports={reviewGradientConsensus:(field,phase=false)=>reviewGradientConsensus(field,reconstructHeight,auditQuantization,phase)};
