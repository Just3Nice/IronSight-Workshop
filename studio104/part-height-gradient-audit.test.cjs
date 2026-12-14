'use strict';
const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{auditPartGradients}=require('./part-height-gradient-audit.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const {source,target,plan}=F(R),size=64,config={mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1};
 const height={id:'height',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:2*((i>>2)%64+Math.floor(i/256)))};
 const normal={id:'normal',kind:'workshopNormal',convention:config.mode,sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)};
 const run=(t,mutate=()=>{})=>{const geo=R.correspondence(source,t,plan,size,size,config),b=M.bake(source,t,plan,[height,normal],size,size,{filter:'bilinear'});mutate(geo,b);return auditPartGradients(source,t,plan,geo,b.outputs[0],b.outputs[1],height,50,'bilinear').parts[0]};
 const baseline=run(target);ok(baseline.accepted>3000&&baseline.fit.suggestion===50,'aligned reference retains strength');
 const compressed={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map(v=>.25+.5*v)}))};
 const c=run(compressed);ok(c.accepted>800&&c.fit.suggestion===25&&c.fit.residual<.01,'2x compression recommends half strength');
 const mirrored={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?v:1-v)}))};
 const m=run(mirrored);ok(m.accepted===0&&m.rejected.axes>0&&m.fit.suggestion===null,'mirrored axes refuse fit');
 const anisotropic={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?v:.25+.5*v)}))};
 const a=run(anisotropic);ok(a.accepted===0&&a.rejected.axes>0,'anisotropic UV refuses fit');
 const missing=run(target,(g,b)=>b.outputs[1].coverage.fill(0));ok(!missing.accepted&&missing.rejected.coverage>0,'Normal coverage required');
 const low=run(target,g=>g.confidence.fill(127));ok(!low.accepted&&low.rejected.confidence>0,'low confidence rejected');
 const tampered=run(target,(g,b)=>b.outputs[0].data.fill(0));ok(!tampered.accepted&&tampered.rejected.provenance>0,'different bake pixels rejected');
 const seam=run(target,g=>{const i=32*size+32;g.correspondence.uv[i*2]+=.03});ok(seam.rejected.discontinuity+seam.rejected.axes>0,'UV discontinuity excluded');
 const wrong=run(target,g=>{const i=32*size+32;g.correspondence.part[i]=99});ok(wrong.rejected.coverage>0,'owner discontinuity excluded');
 for(const r of [baseline,c,m,a,missing,low,tampered,seam,wrong])ok(r.candidates===r.accepted+Object.values(r.rejected).reduce((x,y)=>x+y,0),'every candidate accounted for');
 return {assertions,baseline:baseline.fit,compressed:c.fit};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
