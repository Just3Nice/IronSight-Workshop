'use strict';
const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{reviewHeightStack}=require('./height16-stack-review.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const {source,target,plan}=F(R),w=64;
 const t={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map(v=>.25+.5*v)}))};
 const rgba=(id,kind,bytes,extra={})=>({id,kind,width:1,height:1,data:Uint8Array.from(bytes),...extra});
 const height={id:'height',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:2*((i>>2)%64+Math.floor(i/256)))};
 const normal=rgba('normal','workshopNormal',[160,144,230,255],{convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1});
 const channels=[rgba('base','baseColor',[20,80,160,255]),height,normal,rgba('layer1','baseColor',[200,80,30,255]),rgba('mask1','mask',[0,0,0,128],{component:'a'}),rgba('height1','height',[90,0,0,255],{component:'r'})];
 const manifest=[{id:'base',visible:true,opacity:100,material:{enabled:true,clip:true,levels:[70,20,90,100,50],maps:{Height:'height',Normal:'normal'}}},{id:'layer1',visible:true,opacity:50,maskId:'mask1',material:{enabled:true,clip:true,levels:[70,20,90,100,80],maps:{Height:'height1'}}}];
 const bake=M.bake(source,t,plan,channels,w,w,{filter:'bilinear'}),args={source,target:t,plan,outputs:bake.outputs,channels,manifest,columns:1,filter:'bilinear',padding:0,seamBlend:false};
 const before=JSON.stringify(args),r=reviewHeightStack(args);
 ok(r.reason===null&&r.report.reconstructed===1&&r.report.accepted===1024&&r.report.comparable===900,'composed stack review');
 ok(r.report.automaticApplication===false&&JSON.stringify(args)===before,'read-only');
 const sample=r.mask.findIndex(Boolean);
 ok(sample>=0&&Math.abs(r.restored[sample*2])>1e-5,'restored gradient visible');
 const bottom=reviewHeightStack({...args,manifest:[manifest[0]]});
 ok(bottom.reason===null&&Math.abs(r.restored[sample*2])<Math.abs(bottom.restored[sample*2]),'masked upper layer attenuates lower gradient');
 const hidden=reviewHeightStack({...args,manifest:[manifest[0],{...manifest[1],visible:false}]});
 ok(hidden.restored.every((v,i)=>v===bottom.restored[i]),'hidden material ignored');
 const bypassed=reviewHeightStack({...args,manifest:[manifest[0],{...manifest[1],bypass:true}]});
 ok(bypassed.reason===null&&Math.abs(bypassed.restored[sample*2])<Math.abs(r.restored[sample*2]),'bypassed mask applies full upper opacity');
 const secondNormal={...normal,id:'normal1'},channels2=[...channels,secondNormal],b2=M.bake(source,t,plan,channels2,w,w,{filter:'bilinear'});
 const both=reviewHeightStack({...args,channels:channels2,outputs:b2.outputs,manifest:[manifest[0],{...manifest[1],material:{...manifest[1].material,maps:{Height:'height1',Normal:'normal1'}}}]});
 ok(both.reason===null&&both.report.reconstructed===2&&both.report.comparable===900,'two independently reconstructed layers compose');
 const brokenMask=reviewHeightStack({...args,outputs:args.outputs.map(o=>o.id==='mask1'?{...o,coverage:new Uint8Array(w*w)}:o)});
 ok(brokenMask.reason==='no shared stack stencils','missing mask cannot invent relief');
 const missing=reviewHeightStack({...args,outputs:args.outputs.map(o=>o.id==='height1'?{...o,coverage:new Uint8Array(w*w)}:o)});
 ok(missing.reason==='no shared stack stencils'&&missing.report.comparable===0,'missing upper map cannot fabricate comparison');
 const removed=reviewHeightStack({...args,manifest:[manifest[1]]});
 ok(removed.reason==='no eligible reconstructed layers','no reconstruction refused');
 const invalid=reviewHeightStack({...args,outputs:args.outputs.map(o=>o.id==='normal'?{...o,coverage:new Uint8Array(w*w)}:o)});
 ok(!!invalid.reason&&!invalid.mask,'failed reconstruction refuses stack');
 for(const patch of [{columns:2},{filter:'nearest'},{padding:1},{seamBlend:true}]){
  let refused=false;try{reviewHeightStack({...args,...patch})}catch{refused=true}ok(refused,'unsupported configuration refused');
 }
 return {assertions,report:r.report,original:r.original[sample*2],restored:r.restored[sample*2],bottom:bottom.restored[sample*2]};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
