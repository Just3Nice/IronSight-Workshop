'use strict';
// Inject the same defect in every capture of its global UV position.
const {fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
const auditPath=require.resolve('./part-height-gradient-audit.cjs'),localPath=require.resolve('./local-chart-height16.cjs'),auditModule=require(auditPath);
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const original=auditModule.auditPartGradients,savedLocal=require.cache[localPath],f=fixture(),args={...f,size:1024,coreSize:64,includePbr:true};
 let injected=0;
 try{
  auditModule.auditPartGradients=(...params)=>{
   const a=original(...params),field=a.field,geo=params[3],crop=geo.report.crop,{width:w,height:h,owners,initial,gx,gy,validX,validY}=field,n=w*h;
   for(let i=0;i<n;i++)if(owners[i]>=0)initial[i]=.35+.001*(crop.x+i%w-254)+.0015*(crop.y+Math.floor(i/w)-254);
   for(let i=0;i<n;i++){if(validX[i])gx[i]=initial[i+1]-initial[i];if(validY[i])gy[i]=initial[i+w]-initial[i]}
   const x=274-crop.x,y=318-crop.y;
   if(x>=0&&x<w-1&&y>=0&&y<h&&validX[y*w+x]){gx[y*w+x]+=.04;injected++}
   return a;
  };
  delete require.cache[localPath];
  const strict=previewSegmentedChartHeight(args),fixed=previewSegmentedChartHeight({...args,reliefMode:'corrected-preview'}),combined=previewSegmentedChartHeight({...args,reliefMode:'corrected-preview',quantizationMode:'component-phase'});
  ok(injected>=4,'fault reproduced in overlapping captures');
  ok(strict.reason==='inconsistent-gradient-field'&&!strict.pbr&&!strict.packed,'strict rejects corrupted global graph: '+strict.reason);
  ok(fixed.reason===null&&fixed.report.reliefSelection.selected==='sparse','explicit corrected global graph admitted: '+fixed.reason);
  ok(fixed.report.reliefSelection.correctionCount===1&&fixed.report.assembly.conflicts===0,'single global correction, no duplicate seam correction');
  ok(fixed.report.pbr.seamCenters>0&&fixed.report.quantizationAudit.failedComponents===0,'corrected PBR seam and component gates');
  ok(!fixed.report.automaticApplication&&fixed.report.high16Residual<=.10,'read-only corrected output');
  ok(!combined.reason&&combined.report.reliefSelection.selected==='sparse'&&combined.report.quantizationAudit.failedComponents===0,'combined correction and phase PBR');
  ok(combined.pbr.sidecar.every((v,i)=>v===fixed.pbr.sidecar[i]),'passing corrected nearest codes preserved');
  return {assertions,selection:fixed.report.reliefSelection,pbr:fixed.report.pbr,injected};
 }finally{auditModule.auditPartGradients=original;delete require.cache[localPath];if(savedLocal)require.cache[localPath]=savedLocal}
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
