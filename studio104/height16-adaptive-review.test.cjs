'use strict';
const B=require('./height16-review-budget.cjs'),R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{reviewHeight16}=require('./height16-review.cjs'),{reviewHeightStack}=require('./height16-stack-review.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const bad=(fn,m)=>{let err;try{fn()}catch(e){err=e}ok(err?.message.includes(m),'expected '+m)};
 const estimate=(requested,columns=1,patch={})=>B.estimate({requested,columns,...patch});
 ok(estimate(512).admitted&&estimate(512).estimatedBytes===75*1048576,'single raw 512 budget');
 ok(estimate(512,2).admitted,'dual raw 512 budget');
 const stackHeavy=estimate(512,2,{mode:'stack',layers:3,maps:9});
 ok(!stackHeavy.admitted&&stackHeavy.recommended===256,'heavy dual stack recommends 256');
 const limited=estimate(1024);
 ok(!limited.admitted&&limited.reason==='preview-resolution-limit'&&limited.recommended===512,'1024 remains unavailable');
 ok(!estimate(128,1,{sourceBytes:100*1048576}).admitted&&estimate(128,1,{sourceBytes:100*1048576}).recommended===null,'source exceeds fixed budget');
 ok(B.sourceBytes([{data:Uint8Array.of(1,2,3,4)}])===4,'source bytes counted');
 bad(()=>estimate(512,3),'invalid');bad(()=>estimate(512,1,{maps:10}),'invalid');bad(()=>B.sourceBytes([{}]),'invalid source');
 const {source,target,plan}=F(R),channels=[{id:'base',kind:'baseColor',width:1,height:1,data:Uint8Array.of(30,80,160,255)},{id:'height',kind:'height',component:'r',width:1,height:1,data:Uint8Array.of(45,0,0,255)},{id:'normal',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)}],w=512;
 const b=M.bake(source,target,plan,channels,w,w,{filter:'bilinear'}),args={source,target,plan,columns:1,filter:'bilinear',padding:0,seamBlend:false};
 const r=reviewHeight16({...args,height:b.outputs[1],normal:b.outputs[2],input:channels[1],strength:50});
 ok(r.reason===null&&r.report.budget.admitted&&r.report.accepted===260100&&r.report.comparable===258064&&r.report.edges===519180,'raw 512 full validated path');
 ok(r.original.every(v=>v===0)&&r.restored.every(v=>v===0),'flat height parity');
 const s=reviewHeightStack({...args,pbr:true,outputs:b.outputs,channels,manifest:[{id:'base',material:{enabled:true,clip:true,levels:[70,20,90,100,50],maps:{Height:'height',Normal:'normal'}}}]});
 ok(s.reason===null&&s.report.budget.admitted&&s.report.comparable===258064&&s.pbr.pixels===258064,'stack 512 full validated path');
 ok(s.pbr.atlas.length===w*w*8&&s.pbr.sidecar.length===w*w*4&&s.pbr.sidecar.every((v,i)=>i%4!==2||v===s.mask[i>>2]*255),'rectangular payload and coverage');
 ok(s.report.automaticApplication===false&&r.report.automaticApplication===false,'no native authorization');
 return {assertions,raw:r.report,stack:s.report};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
