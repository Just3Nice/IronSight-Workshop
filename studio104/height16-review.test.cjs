'use strict';
const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{reviewHeight16}=require('./height16-review.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const {source,target,plan}=F(R);
 const t={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map(v=>.25+.5*v)}))};
 const input={id:'height',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:2*((i>>2)%64+Math.floor(i/256)))};
 const normal={id:'normal',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)};
 const b=M.bake(source,t,plan,[input,normal],64,64,{filter:'bilinear'}),args={source,target:t,plan,height:b.outputs[0],normal:b.outputs[1],input,strength:50,columns:1,filter:'bilinear',padding:0,seamBlend:false};
 const before=JSON.stringify(args),r=reviewHeight16(args);
 ok(r.reason===null&&r.report.accepted===1024&&r.report.comparable===900&&r.report.edges===1984,'compressed control');
 ok(r.report.high16Residual<1e-9&&r.report.automaticApplication===false,'numerical acceptance only');
 ok(r.mask.every((v,i)=>!v||args.height.coverage[i]===1&&args.normal.coverage[i]===1),'common coverage only');
 ok(r.mask.every((v,i)=>!v||[0,1].every(k=>Math.abs(r.original[2*i+k]-2*r.restored[2*i+k])<1e-7)),'restored directional gradient half');
 ok(r.mask.every((v,i)=>v||r.original[i*2]===0&&r.restored[i*2]===0),'no output slopes outside review');
 ok(JSON.stringify(args)===before,'inputs unchanged');
 const flat={...input,width:1,height:1,data:Uint8Array.of(45,0,0,255)},fb=M.bake(source,target,plan,[flat,normal],128,128,{filter:'bilinear'});
 const f=reviewHeight16({...args,target,height:fb.outputs[0],normal:fb.outputs[1],input:flat});
 ok(f.reason===null&&f.report.comparable===15376&&f.report.high16Residual===null,'flat review');
 ok(f.original.every(v=>v===0)&&f.restored.every(v=>v===0),'flat maps identical');
 const missing=reviewHeight16({...args,normal:{...args.normal,coverage:new Uint8Array(64*64)}});
 ok(!!missing.reason&&!missing.mask,'absent Normal does not create preview');
 const wrong=reviewHeight16({...args,height:{...args.height,data:new Uint8Array(args.height.data.length)}});
 ok(!!wrong.reason&&!wrong.mask,'tampered Height refused');
 for(const patch of [{columns:2},{filter:'nearest'},{padding:1},{seamBlend:true},{normal:{...args.normal,metadata:{...args.normal.metadata,sourceColumns:2}}}]){
  let refused=false;try{reviewHeight16({...args,...patch})}catch{refused=true}ok(refused,'unsupported configuration refused');
 }
 return {assertions,compressed:r.report,flat:f.report};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
