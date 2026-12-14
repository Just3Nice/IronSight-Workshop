'use strict';
// Opt-in local weighted dual-graph experiment; no writeback.
const {reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs');
function weightedGradientClusters(field,reconstructHeight,auditQuantization,phase=false){
 const baseline=reconstructHeight(field),{width:w,height:h,owners,initial,gx,gy,validX,validY}=field,n=w*h;
 const minCurl=1e-5,referenceFloor=2/255,maxDelta=.05,maxFraction=.02,maxCells=64,maxTotalCells=1024;
 const report={baselineReason:baseline.reason,baselineResidual:baseline.residual,baselineCurlRms:baseline.curlRms,thresholds:{minCurl,referenceFloor,maxDelta,maxFraction,maxCells,maxTotalCells},activeCells:0,candidates:0,clusters:[],corrections:[],automaticApplication:false};
 const fail=reason=>({reason,report,preview:null,correctedField:null});
 if(baseline.reason!=='inconsistent-gradient-field')return fail(baseline.reason===null?'strict-baseline-passed':'strict-baseline-ineligible');
 const curl=new Float64Array(n),cells=new Map();
 for(let i=0;i<n;i++)if(i%w<w-1&&i+w<n&&validX[i]&&validY[i]&&validX[i+w]&&validY[i+1]){
  curl[i]=gx[i]+gy[i+1]-gx[i+w]-gy[i];
  if(Math.abs(curl[i])>=minCurl){report.activeCells++;if(report.activeCells>maxTotalCells)return fail('active-cell-budget');cells.set(i,[])}
 }
 if(!cells.size)return fail('no-active-cells');
 const edges=[],budget=Math.floor(baseline.edges*maxFraction);
 const consider=(axis,index,a,b,sign)=>{
  if(!cells.has(b))return;
  const j=index+(axis==='x'?1:w),g=axis==='x'?gx[index]:gy[index],ref=initial[j]-initial[index],mismatch=ref-g;
  // Scalar Height is a weak corroborating prior, never a direct replacement.
  if(Math.abs(mismatch)<referenceFloor)return;
  const weight=Math.min(1,Math.abs(mismatch)/maxDelta)**2;
  const e={axis,index,a,b,sign,weight,mismatch};edges.push(e);cells.get(a).push(e);cells.get(b).push(e);
 };
 for(const i of cells.keys()){if(i%w<w-2)consider('y',i+1,i,i+1,1);if(i+2*w<n)consider('x',i+w,i,i+w,-1)}
 report.candidates=edges.length;
 if(!edges.length)return fail('no-supported-edges');
 if(edges.length>budget)return fail('correction-budget');
 const seen=new Set(),x=gx.slice(),y=gy.slice();
 for(const start of cells.keys()){
  if(seen.has(start))continue;
  const group=[start],links=new Set();seen.add(start);
  for(let k=0;k<group.length;k++)for(const e of cells.get(group[k])){links.add(e);const v=e.a===group[k]?e.b:e.a;if(!seen.has(v)){seen.add(v);group.push(v);if(group.length>maxCells)return fail('cluster-budget')}}
  const total=group.reduce((s,i)=>s+curl[i],0);
  report.clusters.push({cells:group.length,edges:links.size,netCurl:total});
  if(group.length<2||Math.abs(total)>minCurl)return fail('unbalanced-or-boundary-cluster');
  const ids=new Map(group.map((v,i)=>[v,i])),m=group.length-1;
  // Weighted minimum-norm flow delta=W B^T lambda; anchored dual Laplacian.
  const A=Array.from({length:m},()=>new Float64Array(m)),rhs=Float64Array.from(group.slice(0,m),i=>-curl[i]);
  for(const e of links){const a=ids.get(e.a),b=ids.get(e.b);if(a<m)A[a][a]+=e.weight;if(b<m)A[b][b]+=e.weight;if(a<m&&b<m){A[a][b]-=e.weight;A[b][a]-=e.weight}}
  for(let k=0;k<m;k++){const pivot=A[k][k];if(!(pivot>1e-12))return fail('singular-cluster');for(let i=k+1;i<m;i++){const v=A[i][k]/pivot;for(let j=k+1;j<m;j++)A[i][j]-=v*A[k][j];rhs[i]-=v*rhs[k]}}
  const lambda=new Float64Array(m+1);
  for(let i=m-1;i>=0;i--){let v=rhs[i];for(let j=i+1;j<m;j++)v-=A[i][j]*lambda[j];lambda[i]=v/A[i][i]}
  const balance=new Float64Array(group.length);
  for(const e of links){const a=ids.get(e.a),b=ids.get(e.b),delta=e.sign*e.weight*(lambda[a]-lambda[b]);
   if(!Number.isFinite(delta)||Math.abs(delta)>maxDelta+1e-12)return fail('edge-delta-budget');
   if(Math.abs(delta)<1e-12)continue;
   if(delta*e.mismatch<=0||Math.abs(e.mismatch-delta)>Math.abs(e.mismatch)+1e-12)return fail('reference-disagreement');
   const g=e.axis==='x'?x:y,before=g[e.index],after=before+delta;
   if(Math.abs(after)>1)return fail('gradient-range');
   g[e.index]=after;balance[a]+=e.sign*delta;balance[b]-=e.sign*delta;
   report.corrections.push({axis:e.axis,index:e.index,owner:owners[e.index],before,after,delta,weight:e.weight,referenceMismatch:e.mismatch});
  }
  if(group.some((i,k)=>Math.abs(curl[i]+balance[k])>minCurl+1e-12))return fail('cluster-balance-gate');
 }
 if(!report.corrections.length)return fail('no-corrections');
 const corrected={...field,gx:x,gy:y},solved=reconstructHeight(corrected);
 report.correctedReason=solved.reason;report.correctedResidual=solved.residual;report.correctedCurlRms=solved.curlRms;
 if(solved.reason!==null||!solved.floatPreview||solved.edges!==baseline.edges||solved.components!==baseline.components||!(solved.curlRms<baseline.curlRms))return fail('strict-corrected-gate');
 const q=auditQuantization(corrected,solved,phase?'height16-phase':'height16-only');report.high16Residual=q.high16?.residual??null;
 if(!q.high16?.allPassed)return fail('corrected-height16-gate');
 let en=0,err=0,uen=0,uerr=0,unchanged=0,maxError=0,detailEdges=0,detailError=0,detailEnergy=0;
 const f=solved.floatPreview,Q=i=>(q.codes?q.codes[i]:Math.round(f[i]*65535))/65535;
 const measure=(i,j,g,g2)=>{const e=Q(j)-Q(i)-g;en+=g*g;err+=e*e;if(g===g2){unchanged++;uen+=g*g;uerr+=e*e;maxError=Math.max(maxError,Math.abs(e));if(Math.abs(g)>=referenceFloor){detailEdges++;detailError+=e*e;detailEnergy+=g*g}}};
 for(let i=0;i<n;i++){if(validX[i])measure(i,i+1,gx[i],x[i]);if(validY[i])measure(i,i+w,gy[i],y[i])}
 report.originalHeight16Residual=en>1e-20?Math.sqrt(err/en):null;report.unchangedEdges=unchanged;report.unchangedHeight16Residual=uen>1e-20?Math.sqrt(uerr/uen):null;report.unchangedHeight16Rms=unchanged?Math.sqrt(uerr/unchanged):null;report.maxUnchangedEdgeError=maxError;report.detailEdges=detailEdges;report.detailResidual=detailEnergy?Math.sqrt(detailError/detailEnergy):null;
 if(!unchanged||(report.unchangedHeight16Residual===null?report.unchangedHeight16Rms>1e-8:report.unchangedHeight16Residual>.10)||maxError>2/255||(report.detailResidual!==null&&report.detailResidual>.10))return fail('unchanged-detail-gate');
 return {reason:null,report,preview:solved,correctedField:corrected};
}
module.exports={reviewWeightedGradientClusters:(field,phase=false)=>weightedGradientClusters(field,reconstructHeight,auditQuantization,phase)};
