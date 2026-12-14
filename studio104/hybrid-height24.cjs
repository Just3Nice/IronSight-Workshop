'use strict';
// Experimental hybrid transport: RG16/A255 or RGB24/A128; B is reserved
// for the legacy PBR mask only on 16-bit texels. No native material encoding.
const {auditQuantization}=require('./height-quantization-audit.cjs');
function packHybridHeight(field,solved,phase){
 const {width:w,height:h,owners,validX,validY}=field,n=w*h;
 const refuse=reason=>({reason,packed:null,report:{automaticApplication:false}});
 if(solved.reason!==null||!solved.floatPreview||!phase?.codes||phase.mode!=='height16-phase')return refuse('hybrid requires audited float and phase codes');
 const high=auditQuantization(field,solved,'height24-only'),rows=phase.componentChecks;
 if(!rows||rows.length!==high.componentChecks.length)return refuse('hybrid component audit mismatch');
 const seen=new Uint8Array(n),queue=new Int32Array(n),data=new Uint8Array(n*4);
 let index=0,upgradedComponents=0,upgradedPixels=0,retainedPixels=0,energy=0,error=0,edges=0;
 const report={components:rows.length,upgradedComponents:0,upgradedPixels:0,retainedPixels:0,automaticApplication:false};
 for(let i=0;i<n;i++){
  if(owners[i]<0||seen[i])continue;
  let start=0,end=1;queue[0]=i;seen[i]=1;
  const visit=j=>{if(!seen[j]){seen[j]=1;queue[end++]=j}};
  while(start<end){const j=queue[start++];if(validX[j])visit(j+1);if(j%w&&validX[j-1])visit(j-1);if(validY[j])visit(j+w);if(j>=w&&validY[j-w])visit(j-w)}
  const lo=rows[index],hi=high.componentChecks[index++];
  if(lo.owner!==owners[i]||hi.owner!==owners[i]||lo.pixels!==end||hi.pixels!==end)return refuse('hybrid component order mismatch');
  const promote=!lo.high.passes,m=promote?hi.high:lo.high;
  if(!m.passes)return {...refuse('24-bit gradient tolerance not met'),report:{...report,failedComponent:index-1}};
  if(promote){upgradedComponents++;upgradedPixels+=end}else retainedPixels+=end;
  energy+=m.energy;error+=m.error;edges+=m.edges;
  for(let k=0;k<end;k++){
   const j=queue[k],a=j*4;
   if(solved.coverage[j]!==1)return refuse('hybrid coverage mismatch');
   const code=promote?high.codes[j]:phase.codes[j];
   if(promote){data[a]=code>>>16;data[a+1]=(code>>>8)&255;data[a+2]=code&255;data[a+3]=128}
   else{data[a]=code>>>8;data[a+1]=code&255;data[a+3]=255}
  }
 }
 if(index!==rows.length||!edges||solved.coverage.some((v,i)=>!!v!==!!seen[i]))return refuse('hybrid graph coverage mismatch');
 Object.assign(report,{upgradedComponents,upgradedPixels,retainedPixels,edges,residual:energy>1e-20?Math.sqrt(error/energy):null,rms:Math.sqrt(error/edges),allPassed:true});
 return {reason:null,report,packed:{width:w,height:h,data,encoding:'height16-24-hybrid-preview-v1',automaticApplication:false}};
}
module.exports={packHybridHeight};
