'use strict';
const {auditQuantization}=require('./height-quantization-audit.cjs'),{packHeight16}=require('./height16-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const make=values=>{
  const w=values.length,h=1,owners=Int32Array.from(values,v=>v===null?-1:0),f=Float64Array.from(values,v=>(v??0)/65535),gx=new Float64Array(w),gy=new Float64Array(w),validX=new Uint8Array(w),validY=new Uint8Array(w);
  for(let i=0;i<w-1;i++)if(owners[i]>=0&&owners[i+1]>=0){validX[i]=1;gx[i]=f[i+1]-f[i]}
  return {field:{width:w,height:h,owners,gx,gy,validX,validY},preview:{reason:null,floatPreview:f,coverage:Uint8Array.from(owners,v=>v<0?0:1)}};
 };
 const {field,preview}=make([20000.52,20001.47,null,30000.1,30005.1,30010.1]);
 const nearest=auditQuantization(field,preview,'height16-only'),phase=auditQuantization(field,preview,'height16-phase');
 ok(!nearest.high16.allPassed&&nearest.passedComponents===undefined&&nearest.high16.passedComponents===1,'nearest failure localized');
 ok(phase.high16.allPassed&&phase.changedComponents===1&&phase.phaseTrials===32,'phase rescues weak gradient');
 ok(phase.componentChecks[0].phase!==0&&phase.componentChecks[1].phase===0,'one phase per failing component only');
 ok(phase.codes.slice(3).every((v,i)=>v===Math.round(preview.floatPreview[i+3]*65535)),'passing component unchanged');
 ok(phase.codes[2]===0,'unowned gap unchanged');
 ok(phase.componentChecks.every(c=>c.high.meanError<=.5/65535+1e-12&&c.high.maxPixelError<=1/65535+1e-12),'mean and pixel limits retained');
 ok(phase.high16.residual<nearest.high16.residual,'global improvement');
 const packed=packHeight16(field.width,field.height,Float64Array.from(phase.codes,v=>v/65535),preview.coverage);
 ok(phase.codes.every((v,i)=>v===packed.data[4*i]*256+packed.data[4*i+1]),'audited exact transport');
 ok(preview.floatPreview[0]===20000.52/65535&&field.gx[0]===preview.floatPreview[1]-preview.floatPreview[0],'input not mutated');
 const impossible=make([10000.10,10000.20]),bad=auditQuantization(impossible.field,impossible.preview,'height16-phase');
 ok(!bad.high16.allPassed&&bad.componentChecks[0].high.passes===false,'sub-quantum defect still rejected');
 const flat=make([10000.5,10000.5]),clean=auditQuantization(flat.field,flat.preview,'height16-phase');
 ok(clean.high16.allPassed&&clean.phaseTrials===0&&clean.changedComponents===0,'flat clean component unchanged');
 const limits=make([0,.95,null,65534.05,65535]),lim=auditQuantization(limits.field,limits.preview,'height16-phase');
 ok(lim.high16.allPassed&&lim.codes[0]===0&&lim.codes[4]===65535,'endpoint range preserved');
 const again=auditQuantization(field,preview,'height16-phase');
 ok(again.codes.every((v,i)=>v===phase.codes[i]),'deterministic phases');
 return {assertions,nearest:nearest.high16,phase:phase.high16,changedComponents:phase.changedComponents,phaseTrials:phase.phaseTrials,weak:phase.componentChecks[0],impossible:bad.high16};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
