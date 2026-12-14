'use strict';
const {selectReliefPreview}=require('./corrected-relief-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const w=20,h=18,n=w*h,owners=new Int32Array(n).fill(-1),initial=new Float64Array(n),gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
 for(let y=0;y<16;y++)for(let x=0;x<w;x++){const i=y*w+x;owners[i]=0;initial[i]=.35+.001*x+.0015*y}
 const a=17*w+5,b=a+1;owners[a]=owners[b]=1;initial[a]=20000.52/65535;initial[b]=20001.47/65535;
 for(let i=0;i<n;i++)if(owners[i]>=0){if(i%w<w-1&&owners[i+1]===owners[i]){validX[i]=1;gx[i]=initial[i+1]-initial[i]}if(i+w<n&&owners[i+w]===owners[i]){validY[i]=1;gy[i]=initial[i+w]-initial[i]}}
 const field={width:w,height:h,owners,initial,gx,gy,validX,validY,resolutionLimit:512},i=6*w+7;
 gx[i]+=.035;
 const nearest=selectReliefPreview(field,{diagnose:true,allowCorrection:true}),phase=selectReliefPreview(field,{diagnose:true,allowCorrection:true,phase:true});
 ok(nearest.report.selected==='strict'&&nearest.solved.reason==='inconsistent-gradient-field','nearest correction rejected on weak component');
 ok(phase.report.selected==='sparse'&&phase.solved.reason===null&&phase.q.high16.allPassed,'combined sparse/phase accepted: '+JSON.stringify(phase.report));
 ok(phase.q.changedComponents===1&&phase.report.correctionCount===1,'one defect, one phased component');
 ok(phase.report.componentAudit.allPassed&&phase.report.componentAudit.components===2,'per-component unchanged edge audit');
 ok(phase.q.codes[b]-phase.q.codes[a]===1,'weak edge preserved by audited codes');
 ok(field.gx[i]>.03&&phase.usedField.owners===owners,'original immutable and graph retained');
 const nearest24=auditQuantization(phase.usedField,phase.solved,'height24-only'),nearest32=auditQuantization(phase.usedField,phase.solved,'height32-only');
 ok(nearest24.highPrecision.allPassed&&nearest32.highPrecision.allPassed,'higher precision accepted');
 ok(nearest32.highPrecision.residual<nearest24.highPrecision.residual&&nearest24.highPrecision.residual<phase.q.high16.residual,'higher precision improvement');
 const f=Float64Array.from([.5,.5+1e-7]),weak={width:2,height:1,owners:new Int32Array(2),gx:Float64Array.from([f[1]-f[0],0]),gy:new Float64Array(2),validX:Uint8Array.from([1,0]),validY:new Uint8Array(2)},p={reason:null,floatPreview:f};
 const low=auditQuantization(weak,p,'height16-phase'),high=auditQuantization(weak,p,'height32-only');
 ok(!low.high16.allPassed&&high.highPrecision.allPassed,'sub-quantum 16-bit edge resolved at 32-bit');
 const endpoints={...weak,gx:Float64Array.from([1,0])},e=auditQuantization(endpoints,{reason:null,floatPreview:Float64Array.from([0,1])},'height32-only');
 ok(e.codes[0]===0&&e.codes[1]===4294967295&&e.highPrecision.allPassed,'unsigned 32-bit endpoints');
 ok(!('high16' in e)&&e.bits===32&&!e.automaticApplication,'diagnostic distinct from native height16');
 return {assertions,combined:phase.report,phase16:phase.q.high16,high24:nearest24.highPrecision,high32:nearest32.highPrecision,weak32:high.highPrecision};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
