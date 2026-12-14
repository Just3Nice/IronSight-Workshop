'use strict';
// Preview-only scalar quantization. Never change native material encoding.
function auditQuantization(field,preview,mode='full'){
 const {width:w,height:h,owners,gx,gy,validX,validY,columns=1,resolutionLimit=256}=field,n=w*h;
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(mode==='full'||mode==='height16-only'||mode==='height16-phase'||mode==='height24-only'||mode==='height32-only','quantization mode');
 const phase16=mode==='height16-phase',highOnly=mode!=='full',bits=mode==='height24-only'?24:mode==='height32-only'?32:16,levels=2**bits-1;
 check([256,512,1024].includes(resolutionLimit)&&Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&h<=resolutionLimit&&(columns===1?w<=resolutionLimit:columns===2&&w===2*h)&&w*h<=1048576,'dimensions');
 if(!preview?.floatPreview||preview.reason!==null)return {reason:'float-preview-unavailable',automaticApplication:false};
 const f=preview.floatPreview;
 check(f instanceof Float64Array&&f.length===n&&owners instanceof Int32Array&&owners.length===n&&gx instanceof Float64Array&&gx.length===n&&gy instanceof Float64Array&&gy.length===n&&validX instanceof Uint8Array&&validX.length===n&&validY instanceof Uint8Array&&validY.length===n,'buffers');
 const labels=new Int32Array(n).fill(-1),queue=new Int32Array(n);
 for(let i=0;i<n;i++){
  check(Number.isFinite(f[i])&&f[i]>=0&&f[i]<=1&&owners[i]>=-1&&validX[i]<=1&&validY[i]<=1,'invalid pixel');
  if(validX[i])check(i%w<w-1&&(columns!==2||i%h<h-1)&&owners[i]>=0&&owners[i]===owners[i+1]&&Number.isFinite(gx[i])&&Math.abs(gx[i])<=1,'invalid x edge');
  if(validY[i])check(i+w<n&&owners[i]>=0&&owners[i]===owners[i+w]&&Number.isFinite(gy[i])&&Math.abs(gy[i])<=1,'invalid y edge');
 }
 const phases=[0,-.125,.125,-.25,.25,-.375,.375,-.5,.5];
 const baseline=highOnly?null:new Uint8Array(n),adaptive=highOnly?null:new Uint8Array(n),high=bits===16?new Uint16Array(n):new Uint32Array(n);
 const q=(v,levels,phase=0)=>Math.max(0,Math.min(levels,Math.round(v*levels+phase)));
 for(let i=0;i<n;i++)if(owners[i]>=0){if(!highOnly)baseline[i]=adaptive[i]=q(f[i],255);high[i]=q(f[i],levels)}
 const metrics=(pixels,levels,group)=>{
  let energy=0,error=0,edges=0,mean=0,maxPixelError=0;
  for(const i of group){
   const v=pixels[i]/levels;mean+=v-f[i];maxPixelError=Math.max(maxPixelError,Math.abs(v-f[i]));
   const edge=(j,g)=>{edges++;energy+=g*g;error+=(pixels[j]/levels-v-g)**2};
   if(validX[i])edge(i+1,gx[i]);if(validY[i])edge(i+w,gy[i]);
  }
  const relative=energy>1e-20?Math.sqrt(error/energy):null,rms=edges?Math.sqrt(error/edges):0,meanError=Math.abs(mean/group.length);
  return {edges,energy,error,relative,rms,meanError,maxPixelError,passes:(relative===null?rms<=1e-8:relative<=.10)&&meanError<=.5/levels+1e-12};
 };
 const components=[];let changed=0,phaseTrials=0;
 const inspect=group=>{
  if(highOnly){
   const base=metrics(high,levels,group);
   if(!phase16){components.push({owner:owners[group[0]],pixels:group.length,high:base});return}
   let best=base,bestPhase=0;
   // Preserve every already-passing component byte-for-byte. Search only a
   // failing component, using one common rounding phase (no spatial dither).
   if(!base.passes)for(let step=1;step<=16;step++)for(const sign of [-1,1]){
    const phase=sign*step/32;phaseTrials++;
    for(const i of group)high[i]=q(f[i],65535,phase);
    const m=metrics(high,65535,group);
    if(m.meanError<=.5/65535+1e-12&&m.maxPixelError<=1/65535+1e-12&&((m.passes&&!best.passes)||(m.passes===best.passes&&m.error<best.error-1e-22))){best=m;bestPhase=phase}
   }
   for(const i of group)high[i]=q(f[i],65535,bestPhase);
   if(bestPhase!==0)changed++;
   components.push({owner:owners[group[0]],pixels:group.length,phase:bestPhase,nearest:base,high:metrics(high,65535,group)});return
  }
  const base=metrics(baseline,255,group);let best=base,bestPhase=0;
  // A single quantization phase per island. No dithering, rescaling or altered strength.
  for(const phase of phases.slice(1)){
   for(const i of group)adaptive[i]=q(f[i],255,phase);
   const m=metrics(adaptive,255,group);
   if(m.meanError<=.5/255+1e-12&&m.error<best.error-1e-18){best=m;bestPhase=phase}
  }
  for(const i of group)adaptive[i]=q(f[i],255,bestPhase);
  if(bestPhase!==0)changed++;
  components.push({owner:owners[group[0]],pixels:group.length,phase:bestPhase,baseline:base,adaptive:metrics(adaptive,255,group),high:metrics(high,65535,group)});
 };
 for(let i=0;i<n;i++){
  if(owners[i]<0||labels[i]>=0)continue;
  let start=0,end=1;const id=components.length;queue[0]=i;labels[i]=id;
  const visit=j=>{if(labels[j]<0){labels[j]=id;queue[end++]=j}};
  while(start<end){const j=queue[start++];if(validX[j])visit(j+1);if(j%w&&validX[j-1])visit(j-1);if(validY[j])visit(j+w);if(j>=w&&validY[j-w])visit(j-w)}
  check(resolutionLimit===256||components.length<4096,'high-resolution component budget');
  inspect(queue.subarray(0,end));
 }
 const summary=key=>{let energy=0,error=0,edges=0;for(const c of components){energy+=c[key].energy;error+=c[key].error;edges+=c[key].edges}return {edges,residual:energy>1e-20?Math.sqrt(error/energy):null,rms:edges?Math.sqrt(error/edges):0,passedComponents:components.filter(c=>c[key].passes).length,allPassed:edges>0&&components.every(c=>c[key].passes)}};
 const h16=summary('high');
 if(bits!==16)return {reason:null,mode,bits,levels,components:components.length,highPrecision:h16,componentChecks:components,codes:high,automaticApplication:false,warning:'CPU numerical audit only; no WebGL decoding or native export.'};
 if(highOnly)return {reason:null,mode,components:components.length,changedComponents:phase16?changed:null,baseline:null,adaptive:null,high16:h16,componentChecks:components,...(phase16?{nearest16:summary('nearest'),phaseTrials,codes:high}:{}),automaticApplication:false,warning:'16-bit numerical audit only; 8-bit phase search not performed.'};
 const b=summary('baseline'),a=summary('adaptive');
 return {reason:null,components:components.length,changedComponents:changed,baseline:b,adaptive:a,high16:h16,componentChecks:components,automaticApplication:false,warning:'16-bit is an experimental numeric representation; native RGBA8 compositor and shader do not decode it.'};
}
module.exports={auditQuantization};
