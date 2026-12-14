'use strict';
const {reconstructHeight}=require('./height-poisson-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const bad=(fn,m)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(m),'expected '+m)};
 function field(w,h,owner,truth,initialValue){
  const n=w*h,owners=Int32Array.from({length:n},(_,i)=>owner(i%w,Math.floor(i/w))),height=Float64Array.from({length:n},(_,i)=>truth(i%w,Math.floor(i/w))),initial=Float64Array.from({length:n},(_,i)=>initialValue(i%w,Math.floor(i/w)));
  const gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
  for(let i=0;i<n;i++){if(owners[i]<0)continue;if(i%w<w-1&&owners[i+1]===owners[i]){validX[i]=1;gx[i]=height[i+1]-height[i]}if(i+w<n&&owners[i+w]===owners[i]){validY[i]=1;gy[i]=height[i+w]-height[i]}}
  return {width:w,height:h,owners,initial,gx,gy,validX,validY,truth:height};
 }
 const f=field(16,12,()=>0,(x,y)=>(40+3*x+2*y)/255,()=> (40+3*7.5+2*5.5)/255),before=JSON.stringify(f);
 const a=reconstructHeight(f);ok(a.converged&&a.reason===null&&a.byteReason===null,'integrable planar field reconstructed');
 ok(a.floatPreview.every((v,i)=>Math.abs(v-f.truth[i])<1e-7),'planar oracle');
 ok(a.bytePreview.every((v,i)=>v===Math.round(f.truth[i]*255)),'quantized planar oracle');
 ok(a.maxCurl<1e-12&&a.residual<1e-7&&a.byteResidual<1e-12,'planar residuals');
 ok(JSON.stringify(f)===before,'input unchanged');
 const islands=field(12,8,(x,y)=>x===5||y===4?-1:x<5?0:1,(x,y)=>(30+3*x+4*y)/255,(x,y)=>(30+3*x+4*y)/255);
 const b=reconstructHeight(islands);
 ok(b.components===4&&b.reason===null&&b.byteReason===null,'separate islands with separate component means');
 ok(b.floatPreview.every((v,i)=>Math.abs(v-islands.truth[i])<1e-7),'all island means retained and holes unchanged');
 ok(b.coverage.every((v,i)=>v===(islands.owners[i]>=0?1:0)),'coverage unchanged');
 const c=field(8,8,()=>0,(x,y)=>.3+.02*x+.01*y,()=>.5);
 c.gx[3+3*8]+=.4;
 const inconsistent=reconstructHeight(c);ok(inconsistent.converged&&inconsistent.reason==='inconsistent-gradient-field'&&!inconsistent.floatPreview&&!inconsistent.bytePreview,'inconsistent cycle refused');
 ok(inconsistent.maxCurl>.39,'curl detects inconsistent field');
 // A small inconsistent island is hidden by a much stronger large island.
 const local=field(24,24,(x,y)=>x<20?0:x>=22&&y<2?1:-1,(x,y)=>x<20?.2+.025*x+.01*y:.5,(x,y)=>x<20?.2+.025*x+.01*y:.5);
 local.gx[22]=.02;
 const localResult=reconstructHeight(local);ok(localResult.converged&&localResult.residual<.10&&localResult.componentChecks.some(c=>!c.passes)&&localResult.reason==='inconsistent-gradient-field','local error cannot hide in global residual');
 const localByte=field(24,24,(x,y)=>x<20?0:x>=22&&y<2?1:-1,(x,y)=>x<20?(20+3*x+2*y)/255:.5+.0003*(x+y-23),(x,y)=>x<20?(20+3*x+2*y)/255:.5);
 const localQuantized=reconstructHeight(localByte);ok(localQuantized.reason===null&&localQuantized.byteResidual<.10&&localQuantized.componentChecks.some(c=>!c.bytePasses)&&localQuantized.byteReason==='byte-quantization','local quantization cannot hide in global residual');
 const q=field(12,12,()=>0,(x,y)=>.5+.0003*(x+y-11),()=>.5);
 const quantized=reconstructHeight(q);ok(quantized.reason===null&&quantized.floatPreview!==null,'sub-byte ramp float preview available');
 ok(quantized.byteReason==='byte-quantization'&&quantized.bytePreview===null&&quantized.byteResidual>.1,'sub-byte ramp cannot pass byte gate');
 const range=field(8,8,()=>0,(x,y)=>.1*x+.1*y,()=>.5);
 const outside=reconstructHeight(range);ok(outside.reason==='height-out-of-range'&&!outside.floatPreview,'range violation not silently clipped');
 const limited=reconstructHeight({...c,maxIterations:1});ok(!limited.converged&&limited.reason==='iteration-budget-or-solver-residual'&&!limited.floatPreview,'iteration bound enforced');
 const flat=field(4,4,()=>0,()=>.4,()=>.4),zero=reconstructHeight(flat);ok(zero.reason===null&&zero.byteReason===null&&zero.residual===null&&zero.rms<1e-10,'flat field uses absolute error');
 const empty=field(3,3,()=>-1,()=>0,()=>0);ok(reconstructHeight(empty).reason==='no-constraints','empty field refused');
 const isolated=field(3,3,(x,y)=>x===0&&y===0?0:x===2&&y===2?1:-1,()=>.5,()=>.5);ok(reconstructHeight(isolated).reason==='no-constraints','isolated pixels not synthesized');
 const mixed=field(5,4,(x,y)=>x<2?0:x===4&&y===3?1:-1,()=>.4,()=>.4);const mi=reconstructHeight(mixed);ok(mi.isolated===1&&mi.floatPreview[19]===.4,'isolated valid pixel retained');
 const wrap={...f,validX:f.validX.slice()};wrap.validX[15]=1;bad(()=>reconstructHeight(wrap),'horizontal wrap');
 const owner={...islands,validX:islands.validX.slice()};owner.validX[4]=1;bad(()=>reconstructHeight(owner),'cross-owner');
 const binary={...f,validY:f.validY.slice()};binary.validY[0]=2;bad(()=>reconstructHeight(binary),'binary');
 const nan={...f,gx:f.gx.slice()};nan.gx[0]=NaN;bad(()=>reconstructHeight(nan),'invalid or cross-owner');
 bad(()=>reconstructHeight({...f,maxIterations:513}),'iteration budget');
 bad(()=>reconstructHeight({...f,width:257}),'dimensions');
 // A ring with a hole has no filled central plaquettes but may still have a
 // non-integrable circulation. Global edge error must refuse it.
 const ring=field(3,3,(x,y)=>x===1&&y===1?-1:0,()=>.5,()=>.5);ring.gx[0]=.1;
 const ri=reconstructHeight(ring);ok(ri.plaquettes===0&&ri.reason==='inconsistent-gradient-field','global cycle residual catches nonlocal curl');
 const dense=field(256,256,()=>0,(x,y)=>.2+.6*(x+y)/510,()=>.5);
 const denseResult=reconstructHeight(dense);
 ok(denseResult.converged&&denseResult.reason===null&&denseResult.iterations===0,'integrable dense field solved by verified seed');
 ok(denseResult.floatPreview.every((v,i)=>Math.abs(v-dense.truth[i])<1e-7),'dense float oracle');
 const perturbed={...dense,gx:dense.gx.slice()};perturbed.gx[12*256+12]+=.001;
 const noisy=reconstructHeight(perturbed);
 ok(noisy.converged&&noisy.iterations>0&&noisy.iterations<=512&&noisy.reason===null,'dense nonintegrable control converges within budget');
 ok(noisy.residual<.002&&noisy.equationResidual<1e-8,'all edges still validated after tree seed');
 ok(noisy.byteReason==='byte-quantization'&&noisy.bytePreview===null,'dense byte gate still refuses quantization');
 const stopped=reconstructHeight({...perturbed,maxIterations:1});
 ok(!stopped.converged&&!stopped.floatPreview,'dense nonintegrable field enforces iteration limit');
 const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{auditPartGradients}=require('./part-height-gradient-audit.cjs');
 const {source,target,plan}=F(R),size=64,config={mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1};
 const t={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map(v=>.25+.5*v)}))};
 const height={id:'height',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:2*((i>>2)%64+Math.floor(i/256)))};
 const normal={id:'normal',kind:'workshopNormal',convention:config.mode,sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)};
 const geo=R.correspondence(source,t,plan,size,size,config),bake=M.bake(source,t,plan,[height,normal],size,size,{filter:'bilinear'});
 const audit=auditPartGradients(source,t,plan,geo,bake.outputs[0],bake.outputs[1],height,50,'bilinear','deformed','one-sided',true);
 const captured=audit.field,preview=reconstructHeight(captured);
 ok(captured.owners.filter(v=>v>=0).length===audit.parts[0].accepted,'field only contains accepted centers');
 ok(preview.reason===null&&preview.residual<1e-7,'captured reference gradients reconstruct');
 ok(preview.coverage.every((v,i)=>!v||bake.outputs[0].coverage[i]===1&&bake.outputs[1].coverage[i]===1),'no synthesized coverage');
 ok(preview.floatPreview.every((v,i)=>!preview.coverage[i]||Math.abs(v-(.5*captured.initial[i]+.5*126/255))<1e-6),'compressed ramp restored around original mean');
 bad(()=>auditPartGradients(source,t,plan,geo,bake.outputs[0],bake.outputs[1],height,50,'nearest','deformed','one-sided',true),'gradient capture');
 return {assertions,dense:{iterations:denseResult.iterations,edges:denseResult.edges,residual:denseResult.residual,noisyIterations:noisy.iterations,noisyResidual:noisy.residual,noisyByteResidual:noisy.byteResidual},captured:{accepted:audit.parts[0].accepted,edges:preview.edges,components:preview.components,residual:preview.residual,byteResidual:preview.byteResidual},plane:{edges:a.edges,iterations:a.iterations,residual:a.residual,byteResidual:a.byteResidual},islands:{components:b.components,edges:b.edges,residual:b.residual},inconsistent:{residual:inconsistent.residual,maxCurl:inconsistent.maxCurl},subByte:{residual:quantized.residual,byteResidual:quantized.byteResidual},ring:{residual:ri.residual}};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
