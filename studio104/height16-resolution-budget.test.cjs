'use strict';
const {reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs'),{packHeight16,sampleHeight16}=require('./height16-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const bad=(fn,m)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(m),'expected '+m)};
 function field(h,columns){
  const w=h*columns,n=w*h,owners=new Int32Array(n),initial=new Float64Array(n),gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
  for(let i=0;i<n;i++){const x=i%w,y=Math.floor(i/w);owners[i]=Math.floor(x/h);initial[i]=.2+.3*((x%h)+y)/(2*(h-1))+.2*owners[i];if(x%h<h-1){validX[i]=1;gx[i]=.3/(2*(h-1))}if(y<h-1){validY[i]=1;gy[i]=.3/(2*(h-1))}}
  return {width:w,height:h,columns,resolutionLimit:h,owners,initial,gx,gy,validX,validY};
 }
 const reports=[];
 for(const [h,columns] of [[512,1],[512,2],[1024,1]]){
  const f=field(h,columns),r=reconstructHeight(f);
  ok(r.reason===null&&r.iterations===0&&r.components===columns,'integrable high-resolution field');
  ok(r.edges===columns*2*h*(h-1)&&r.iterationLimit===Math.min(512,Math.floor(67108864/(f.width*h))),'edge and work budget');
  ok(r.floatPreview.every((v,i)=>Math.abs(v-f.initial[i])<1e-7),'float oracle');
  ok(r.byteReason==='byte-quantization'&&!r.bytePreview,'8-bit gate remains closed');
  const q=auditQuantization(f,r);
  ok(q.high16.allPassed&&q.high16.residual<.10&&!q.adaptive.allPassed,'16-bit numeric gate only');
  const q16=auditQuantization(f,r,'height16-only');
  ok(q16.mode==='height16-only'&&q16.adaptive===null&&q16.baseline===null&&q16.changedComponents===null&&q16.automaticApplication===false,'no 8-bit results invented');
  ok(JSON.stringify(q16.high16)===JSON.stringify(q.high16)&&q16.componentChecks.every((c,i)=>JSON.stringify(c.high)===JSON.stringify(q.componentChecks[i].high)),'exact high16 gate and local metrics parity');
  const p=packHeight16(f.width,h,r.floatPreview,r.coverage,columns,h);
  ok(p.data.length===4*f.width*h&&p.automaticApplication===false,'bounded packed transport');
  if(columns===2){
   ok(sampleHeight16(p,.5,.5).height-sampleHeight16(p,.499999,.5).height>.04,'column seam isolated');
   const seam=h-1;f.owners[seam+1]=f.owners[seam];f.validX[seam]=1;
   bad(()=>reconstructHeight(f),'cross-column edge');bad(()=>auditQuantization(f,r),'invalid x edge');bad(()=>auditQuantization(f,r,'height16-only'),'invalid x edge');
  }
  reports.push({width:f.width,height:h,edges:r.edges,components:r.components,iterations:r.iterations,iterationLimit:r.iterationLimit,high16Residual:q.high16.residual,packedBytes:p.data.length});
 }
 bad(()=>reconstructHeight({width:512,height:512}),'dimensions');
 bad(()=>reconstructHeight({width:2048,height:1024,columns:2,resolutionLimit:1024}),'dimensions');
 bad(()=>auditQuantization({width:2048,height:1024,columns:2,resolutionLimit:1024},{}),'dimensions');
 bad(()=>packHeight16(2048,1024,new Float64Array(0),new Uint8Array(0),2,1024),'dimensions');
 const split=field(512,1);split.validX.fill(0);split.validY.fill(0);
 bad(()=>reconstructHeight(split),'component budget');
 bad(()=>auditQuantization(split,{reason:null,floatPreview:split.initial}),'component budget');
 bad(()=>auditQuantization(split,{reason:null,floatPreview:split.initial},'height16-only'),'component budget');
 bad(()=>auditQuantization(split,{},'invalid'),'quantization mode');
 ok(auditQuantization(split,{reason:'refused'},'height16-only').reason==='float-preview-unavailable','failed preview still refused');
 const limited=field(512,1);limited.gx[512*10+10]+=.001;
 const stop=reconstructHeight({...limited,maxIterations:1});
 ok(!stop.converged&&stop.iterations===1&&!stop.floatPreview,'large perturbed field still enforces iteration limit');
 return {assertions,reports};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
