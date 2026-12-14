'use strict';
// Real catalog geometry, synthetic coefficients. Never infer game nm semantics.
const fs=require('node:fs'),assert=require('node:assert/strict'),R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),S=require('./semantic-transfer.cjs');
function runAudit(b,R,M,S){
 assert.equal(b.meta.uvDivisor,1024,'single-column fixture UV divisor');
 for(const model of [b.source,b.target])for(const p of model.parts)assert(p.uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'normalized single-column UV');
 const samples=[[128,128,255,255],[160,144,230,255],[200,176,210,255]],base={id:'base',kind:'baseColor',width:1,height:1,data:Uint8Array.from([45,67,89,255])};
 const channels=[base,...samples.map((v,i)=>({id:'normal-'+i,kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.from(v)}))];
 const mapping=(source,target,pairs)=>({format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs,exclusions:[]});
 const identity=source=>mapping(source,source,source.parts.map(p=>({sourcePart:p.id,targetPart:p.id,confirmed:true,crossRoleConfirmed:true,evidence:'same mesh diagnostic, not a design approval',settings:{...R.defaults(),maxDistance:.00001,ambiguityDistance:0}})));
 const rank=S.rank(b.source,b.target,{strategy:'surface'}),cross=mapping(b.source,b.target,rank.results.filter(x=>x.status!=='unmatched').map(x=>{const c=x.candidates[0];return {sourcePart:c.sourcePart,targetPart:x.targetPart,confirmed:true,crossRoleConfirmed:true,evidence:'unapproved numeric experiment',settings:{...R.defaults(),maxDistance:.06,minNormalDot:.55,ambiguityDistance:.002,scale:c.suggestedScale,translation:c.suggestedTranslation}}}));
 const rows=[];
 for(const [name,source,target,plan,size] of [['source identity',b.source,b.source,identity(b.source),96],['target identity',b.target,b.target,identity(b.target),96],['cross',b.source,b.target,cross,96],['cross',b.source,b.target,cross,256]]){
  const full=M.bake(source,target,plan,channels,size,size),band=M.bakeBanded(source,target,plan,channels,size,size,{},()=>{},17);
  assert.deepEqual(full.status,band.status,'geometry status parity');assert.deepEqual(full.confidence,band.confidence,'confidence parity');
  if(name.endsWith('identity'))assert.equal(full.geometry.exactIdentityPairs,plan.pairs.length,'strict identity proof for every explicit pair');
  const geom=full.geometry.acceptedTexels;assert(geom>0,name+' must exercise correspondence');const colors=full.outputs[0].coverage;
  assert.equal(full.outputs[0].report.acceptedTexels,geom);
  const normal=[];
  for(let k=0;k<channels.length;k++){
   const x=full.outputs[k],y=band.outputs[k];for(const field of ['data','coverage','paddingMask','metadata','report'])assert.deepEqual(x[field],y[field],name+' '+x.id+' '+field);
   if(k===0)continue;
   let accepted=0,maxIdentityByteError=0,changedIdentityTexels=0;
   for(let i=0;i<x.coverage.length;i++){const j=i*4;if(!x.coverage[i]){assert.equal(x.data[j+3],0,'refused normal transparent');continue}assert.equal(colors[i],1,'normal coverage subset of color');assert.equal(x.data[j+3],255,'opaque coefficient');assert(x.data[j+2]>=153,'shader Z floor');accepted++;
    if(name.endsWith('identity')){const err=Math.max(...samples[k-1].slice(0,3).map((v,c)=>Math.abs(v-x.data[j+c])));maxIdentityByteError=Math.max(maxIdentityByteError,err);if(err>1)changedIdentityTexels++}
   }
   if(name.endsWith('identity'))assert.equal(maxIdentityByteError,0,'exact same geometry must retain accepted coefficient bytes');
   assert.equal(accepted,x.report.acceptedTexels);assert.equal(geom,accepted+x.report.invalidFrame+x.report.invalidNormal,'every geometry match accounted for');
   normal.push({id:x.id,accepted,invalidFrame:x.report.invalidFrame,invalidNormal:x.report.invalidNormal,retained:accepted/geom,...(name.endsWith('identity')?{maxIdentityByteError,changedIdentityTexels}: {})})
  }
  const legacy=M.bake(source,target,plan,[base],size,size);let statusChanges=0,lost=0,gained=0;for(let i=0;i<full.status.length;i++){if(full.status[i]!==legacy.status[i])statusChanges++;if(legacy.status[i]===1&&full.status[i]!==1)lost++;if(legacy.status[i]!==1&&full.status[i]===1)gained++}
  rows.push({name,size,pairs:plan.pairs.length,geometry:geom,exactIdentityPairs:full.geometry.exactIdentityPairs,legacyGeometry:legacy.geometry.acceptedTexels,statusChanges,lost,gained,normal,fullBandedParity:true})
 }
 return {models:[b.source.id,b.target.id],kind:'real geometry; synthetic authored normal coefficients; no game normal inference or artistic approval',rows}
}
if(require.main===module){const b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),report=runAudit(b,R,M,S);fs.writeFileSync(__dirname+'/workshop-normal-real-qa.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
module.exports=runAudit;
