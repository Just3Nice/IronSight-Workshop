'use strict';
// Explicit diagnostic-preview mode only; never replaces a passing strict result.
const {reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs'),{reviewGradientConsensus}=require('./local-gradient-consensus.cjs'),{reviewWeightedGradientClusters}=require('./weighted-gradient-clusters.cjs');
function selectReliefPreview(field,{diagnose=false,allowCorrection=false,phase=false}={}){
 if(typeof phase!=='boolean'||typeof diagnose!=='boolean'||typeof allowCorrection!=='boolean'||allowCorrection&&!diagnose)throw Error('correction requires diagnostic mode');
 const strict=reconstructHeight(field),strictQ=auditQuantization(field,strict,phase?'height16-phase':'height16-only');
 const report={mode:allowCorrection?'corrected-preview':'strict',selected:'strict',strictReason:strict.reason,strictHeight16Residual:strictQ.high16?.residual??null,correctionCount:0,quantizationMode:phase?'component-phase':'nearest',automaticApplication:false};
 let solved=strict,q=strictQ,usedField=field,sparse=null,weighted=null;
 const result=()=>({solved,q,usedField,report,sparse,weighted});
 if(!diagnose)return result();
 if(strict.reason!=='inconsistent-gradient-field'){
  const reason=strict.reason===null?'strict-baseline-passed':'strict-baseline-ineligible';
  sparse={reason,baselineReason:strict.reason,automaticApplication:false};weighted={reason,automaticApplication:false};return result();
 }
 const a=reviewGradientConsensus(field,phase);sparse={reason:a.reason,report:a.report,automaticApplication:false};
 let trial=a,method='sparse';
 if(a.reason!==null){trial=reviewWeightedGradientClusters(field,phase);method='weighted';weighted={reason:trial.reason,report:trial.report,automaticApplication:false}}
 else weighted={reason:'sparse-consensus-passed',automaticApplication:false};
 if(!allowCorrection||trial.reason!==null)return result();
 const f=trial.correctedField,p=trial.preview,n=field.width*field.height;
 if(!f||!p||p.reason!==null||!p.floatPreview||f.owners!==field.owners||f.initial!==field.initial||f.validX!==field.validX||f.validY!==field.validY||p.edges!==strict.edges||p.components!==strict.components||!p.coverage.every((v,i)=>v===strict.coverage[i])){report.refusal='correction-provenance-gate';return result()}
 const quant=auditQuantization(f,p,phase?'height16-phase':'height16-only');
 if(!quant.high16?.allPassed){report.refusal='corrected-height16-gate';return result()}
 // Audit unchanged edges separately per connected component so a large island
 // cannot conceal a failure on a small island. Never connect across masks.
 const {width:w,owners,validX,validY,gx,gy}=field,labels=new Int32Array(n).fill(-1),queue=new Int32Array(n),rows=[];
 let corrections=0,maxDelta=0;
 const Q=i=>(quant.codes?quant.codes[i]:Math.round(p.floatPreview[i]*65535))/65535;
 for(let i=0;i<n;i++){
  if(owners[i]<0||labels[i]>=0)continue;
  const id=rows.length,row={unchanged:0,energy:0,error:0,maxError:0,changed:0};let begin=0,end=1;queue[0]=i;labels[i]=id;
  const visit=j=>{if(labels[j]<0){labels[j]=id;queue[end++]=j}};
  const measure=(a,b,g,g2)=>{if(g!==g2){row.changed++;corrections++;maxDelta=Math.max(maxDelta,Math.abs(g-g2));return}const e=Q(b)-Q(a)-g;row.unchanged++;row.energy+=g*g;row.error+=e*e;row.maxError=Math.max(row.maxError,Math.abs(e))};
  while(begin<end){const j=queue[begin++];if(validX[j]){visit(j+1);measure(j,j+1,gx[j],f.gx[j])}if(j%w&&validX[j-1])visit(j-1);if(validY[j]){visit(j+w);measure(j,j+w,gy[j],f.gy[j])}if(j>=w&&validY[j-w])visit(j-w)}
  rows.push(row);
 }
 const bad=rows.some(r=>r.changed&&!r.unchanged||r.unchanged&&(r.maxError>2/255||(r.energy>1e-20?Math.sqrt(r.error/r.energy)>.10:Math.sqrt(r.error/r.unchanged)>2/65535)));
 report.componentAudit={components:rows.length,changedComponents:rows.filter(r=>r.changed).length,unchangedEdges:rows.reduce((s,r)=>s+r.unchanged,0),maxUnchangedError:rows.reduce((m,r)=>Math.max(m,r.maxError),0),allPassed:!bad};
 if(bad||!corrections||corrections>Math.floor(strict.edges*.02)||maxDelta>.05+1e-12){report.refusal='correction-component-gate';return result()}
 solved=p;q=quant;usedField=f;Object.assign(report,{selected:method,correctionCount:corrections,maxDelta,correctedHeight16Residual:quant.high16.residual,originalHeight16Residual:trial.report.originalHeight16Residual??null});
 return result();
}
module.exports={selectReliefPreview};
