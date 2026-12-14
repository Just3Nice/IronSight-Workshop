'use strict';
// Admission estimate, NOT measured peak heap/RSS, browser free memory or GPU allocation.
const HeightReviewBudget104=(()=>{
 const MiB=1048576,limit=128*MiB;
 function estimate({requested,columns,layers=1,maps=2,sourceBytes=0,mode='raw'}){
  if(!Number.isSafeInteger(requested)||requested<3||requested>2048||![1,2].includes(columns)||!Number.isInteger(layers)||layers<1||layers>3||!Number.isInteger(maps)||maps<1||maps>9||!Number.isSafeInteger(sourceBytes)||sourceBytes<0||sourceBytes>512*MiB||!['raw','stack'].includes(mode))throw Error('invalid Height16 review budget');
  // 57 B correspondence, field+capture temporaries, solver+quantizer,
  // retained inputs/outputs, extra layer stencils/values and display reserve.
  const bytesPerPixel=160+6*maps+(mode==='stack'?24*layers+24:0),reserve=32*MiB;
  const bytesFor=h=>reserve+sourceBytes+h*h*columns*bytesPerPixel;
  const supported=h=>h<=512&&bytesFor(h)<=limit;
  const admitted=supported(requested),recommended=admitted?requested:[512,256,128,64,32].find(h=>h<requested&&supported(h))??null;
  return {admitted,requested,columns,recommended,estimatedBytes:bytesFor(requested),limitBytes:limit,bytesPerPixel,reason:admitted?null:requested>512?'preview-resolution-limit':'estimated-preview-budget',automaticApplication:false};
 }
 function sourceBytes(channels){let sum=0;for(const c of channels){if(!(c?.data instanceof Uint8Array))throw Error('invalid source texture');sum+=c.data.byteLength}return sum}
 return {estimate,sourceBytes};
})();
if(typeof module!=='undefined')module.exports=HeightReviewBudget104;
