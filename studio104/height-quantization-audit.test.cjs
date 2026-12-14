'use strict';
const {reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const bad=(fn,m)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(m),'expected '+m)};
 function field(w,h,owner,truth){
  const n=w*h,owners=Int32Array.from({length:n},(_,i)=>owner(i%w,Math.floor(i/w))),initial=Float64Array.from({length:n},(_,i)=>truth(i%w,Math.floor(i/w)));
  const gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
  for(let i=0;i<n;i++){if(owners[i]<0)continue;if(i%w<w-1&&owners[i+1]===owners[i]){validX[i]=1;gx[i]=initial[i+1]-initial[i]}if(i+w<n&&owners[i+w]===owners[i]){validY[i]=1;gy[i]=initial[i+w]-initial[i]}}
  return {width:w,height:h,owners,initial,gx,gy,validX,validY};
 }
 const aligned=field(16,12,()=>0,(x,y)=>(40+3*x+2*y)/255),r=reconstructHeight(aligned),a=auditQuantization(aligned,r);
 ok(a.baseline.allPassed&&a.adaptive.allPassed&&a.high16.allPassed,'exact byte ramp retained');
 ok(a.changedComponents===0,'exact ramp needs no phase');
 const phase=field(4,1,()=>0,x=>(10+x+(x%2?.51:.49))/255),pr=reconstructHeight(phase),before=JSON.stringify({phase,pr}),p=auditQuantization(phase,pr);
 ok(!p.baseline.allPassed&&p.adaptive.allPassed&&p.changedComponents===1,'phase optimization recovers near-integer gradient');
 ok(p.adaptive.residual<p.baseline.residual&&p.componentChecks[0].adaptive.meanError<=.5/255+1e-12,'improvement without excessive mean shift');
 ok(JSON.stringify({phase,pr})===before,'no input mutation');
 const sub=field(12,12,()=>0,(x,y)=>.5+.0003*(x+y-11)),sr=reconstructHeight(sub),s=auditQuantization(sub,sr);
 ok(sr.byteReason==='byte-quantization'&&!s.baseline.allPassed&&!s.adaptive.allPassed,'sub-byte ramp remains incompatible with native precision');
 ok(s.high16.allPassed&&s.high16.residual<.10,'16-bit ramp passes independent gradient check');
 const islands=field(12,4,(x,y)=>x===4||x===8?-1:x<4?0:1,(x,y)=>x<4?(10+x+(x%2?.51:.49))/255:.5+.0003*(x+y));
 const ir=reconstructHeight(islands),i=auditQuantization(islands,ir);
 ok(i.components===3&&i.componentChecks[1].owner===i.componentChecks[2].owner,'same owner disconnected islands remain independent');
 ok(i.componentChecks[0].adaptive.passes&&!i.adaptive.allPassed&&i.high16.allPassed,'small failed islands cannot hide in overall residual');
 ok(i.componentChecks.every(c=>c.adaptive.error<=c.baseline.error+1e-18&&c.adaptive.meanError<=.5/255+1e-12),'phase selection never worsens edge energy');
 ok(i.componentChecks.every(c=>c.adaptive.maxPixelError<=1/255+1e-12&&c.high.maxPixelError<=.5/65535+1e-12),'bounded quantization error');
 const badField={...phase,gx:phase.gx.slice()};badField.gx[0]=NaN;bad(()=>auditQuantization(badField,pr),'invalid x edge');
 const badMask={...phase,validX:phase.validX.slice()};badMask.validX[3]=1;bad(()=>auditQuantization(badMask,pr),'invalid x edge');
 const badOwner={...phase,owners:phase.owners.slice()};badOwner.owners[1]=1;bad(()=>auditQuantization(badOwner,pr),'invalid x edge');
 ok(auditQuantization(phase,{reason:'inconsistent-gradient-field',floatPreview:null}).reason==='float-preview-unavailable','failed reconstruction not rescued by precision');
 ok(p.automaticApplication===false&&s.automaticApplication===false,'no native authorization');
 return {assertions,phase:{baseline:p.baseline.residual,adaptive:p.adaptive.residual,high16:p.high16.residual,phase:p.componentChecks[0].phase},subByte:{baseline:s.baseline.residual,adaptive:s.adaptive.residual,high16:s.high16.residual},islands:{count:i.components,adaptivePassed:i.adaptive.passedComponents,highPassed:i.high16.passedComponents}};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
