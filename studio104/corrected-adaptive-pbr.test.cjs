'use strict';
// Fault injection is confined to this test process; no production override.
const {fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewAdaptiveTilePbr}=require('./adaptive-tile-pbr.cjs');
const auditPath=require.resolve('./part-height-gradient-audit.cjs'),localPath=require.resolve('./local-chart-height16.cjs'),auditModule=require(auditPath);
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const original=auditModule.auditPartGradients,savedLocal=require.cache[localPath],f=fixture();
 let injected=0;
 try{
  auditModule.auditPartGradients=(...args)=>{
   const a=original(...args),field=a.field,{width:w,height:h,owners,initial,gx,gy,validX,validY}=field,n=w*h;
   for(let i=0;i<n;i++)if(owners[i]>=0)initial[i]=.35+.001*(i%w)+.0015*Math.floor(i/w);
   for(let i=0;i<n;i++){if(validX[i])gx[i]=initial[i+1]-initial[i];if(validY[i])gy[i]=initial[i+w]-initial[i]}
   const cell=i=>i>=0&&i+w<n&&i%w<w-1&&validX[i]&&validX[i+w]&&validY[i]&&validY[i+1];
   let index=-1;for(let i=w;i<n-w;i++)if(cell(i-w)&&cell(i)){index=i;break}
   if(index<0)throw Error('missing internal test edge');
   gx[index]+=.04;injected++;return a;
  };
  delete require.cache[localPath];
  const strict=previewAdaptiveTilePbr(f),corrected=previewAdaptiveTilePbr({...f,reliefMode:'corrected-preview'});
  ok(injected===2,'fault injected into both independent bakes');
  ok(strict.reason==='inconsistent-gradient-field'&&!strict.pbr&&!strict.rgba,'strict PBR remains refused');
  ok(corrected.reason===null&&corrected.report.reliefSelection.selected==='sparse'&&corrected.report.reliefSelection.correctionCount===1,'corrected field reaches PBR');
  ok(corrected.pbr.pixels>0&&corrected.report.reliefSelection.componentAudit.allPassed,'strict component gate and valid PBR centers');
  ok(corrected.support.every((v,i)=>v||!corrected.pbr.sidecar.subarray(i*4,i*4+4).some(Boolean)),'no corrected sidecar outside support');
  ok(!corrected.report.automaticApplication&&corrected.relief.high16Residual<=.10,'read-only Height16 gate');
  return {assertions,report:corrected.report};
 }finally{auditModule.auditPartGradients=original;delete require.cache[localPath];if(savedLocal)require.cache[localPath]=savedLocal}
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
