'use strict';
// Real catalog geometry, synthetic coefficients. Never infer game nm semantics.
const fs=require('node:fs'),assert=require('node:assert/strict'),R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),S=require('./semantic-transfer.cjs');
const {auditPartGradients}=require('./part-height-gradient-audit.cjs');
const {reconstructHeight}=require('./height-poisson-preview.cjs');
const {auditQuantization}=require('./height-quantization-audit.cjs');
function runAudit(b,R,M,S){
 assert.equal(b.meta.uvDivisor,1024,'single-column fixture UV divisor');
 for(const model of [b.source,b.target])for(const p of model.parts)assert(p.uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'normalized single-column UV');
 const samples=[[128,128,255,255],[160,144,230,255],[200,176,210,255]],base={id:'base',kind:'baseColor',width:1,height:1,data:Uint8Array.from([45,67,89,255])};
 const channels=[base,...samples.map((v,i)=>({id:'normal-'+i,kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.from(v)}))];
 // Authored 2D scalar ramp, not a reinterpretation of the game's auxiliary maps.
 const height={id:'height-ramp',kind:'height',component:'r',width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>i%4===3?255:Math.floor((i>>2)%64*2+Math.floor(i/256)*2))};
 channels.push(height);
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
   if(k===0||x.kind!=='workshopNormal')continue;
   let accepted=0,maxIdentityByteError=0,changedIdentityTexels=0;
   for(let i=0;i<x.coverage.length;i++){const j=i*4;if(!x.coverage[i]){assert.equal(x.data[j+3],0,'refused normal transparent');continue}assert.equal(colors[i],1,'normal coverage subset of color');assert.equal(x.data[j+3],255,'opaque coefficient');assert(x.data[j+2]>=153,'shader Z floor');accepted++;
    if(name.endsWith('identity')){const err=Math.max(...samples[k-1].slice(0,3).map((v,c)=>Math.abs(v-x.data[j+c])));maxIdentityByteError=Math.max(maxIdentityByteError,err);if(err>1)changedIdentityTexels++}
   }
   if(name.endsWith('identity'))assert.equal(maxIdentityByteError,0,'exact same geometry must retain accepted coefficient bytes');
   assert.equal(accepted,x.report.acceptedTexels);assert.equal(geom,accepted+x.report.invalidFrame+x.report.invalidNormal,'every geometry match accounted for');
   normal.push({id:x.id,accepted,invalidFrame:x.report.invalidFrame,invalidNormal:x.report.invalidNormal,retained:accepted/geom,...(name.endsWith('identity')?{maxIdentityByteError,changedIdentityTexels}: {})})
  }
  const h=full.outputs.at(-1),n=full.outputs[2];assert.equal(h.kind,'height');assert.equal(h.report.acceptedTexels,geom,'scalar Height coverage equals geometry');
  let heightAccepted=0,common=0,interior=0,sumSlope=0,sumSlopeSq=0,maxSlope=0,nonzero=0;
  for(let i=0;i<h.coverage.length;i++){
   if(!h.coverage[i])continue;heightAccepted++;assert.equal(colors[i],1,'Height coverage subset of color');
   const j=i*4;assert(h.data[j]===h.data[j+1]&&h.data[j]===h.data[j+2]&&h.data[j+3]===255,'Height remains opaque scalar');
   if(!n.coverage[i])continue;common++;
   const x=i%size,y=Math.floor(i/size);if(x===0||y===0||x===size-1||y===size-1)continue;
   const adjacent=[i-1,i+1,i-size,i+size];if(!adjacent.every(k=>h.coverage[k]&&n.coverage[k]))continue;
   // UV-pixel central differences only; no physical-distance or lighting equivalence.
   const dx=(h.data[(i+1)*4]-h.data[(i-1)*4])/510,dy=(h.data[(i+size)*4]-h.data[(i-size)*4])/510,slope=Math.hypot(dx,dy);
   interior++;sumSlope+=slope;sumSlopeSq+=slope*slope;maxSlope=Math.max(maxSlope,slope);if(slope>0)nonzero++;
  }
  assert.equal(heightAccepted,geom);assert.equal(common,n.report.acceptedTexels);assert(interior<=common);
  if(name.endsWith('identity'))assert(interior>0&&nonzero>0,'identity ramp exercises interior gradients');
  assert(full.report.warnings.some(w=>w.includes('Height transfers scalar samples only')));
  const relief={heightAccepted,normalAndHeightAccepted:common,interior,nonzero,meanUvPixelSlope:interior?sumSlope/interior:null,rmsUvPixelSlope:interior?Math.sqrt(sumSlopeSq/interior):null,maxUvPixelSlope:interior?maxSlope:null,method:'central difference of authored scalar ramp on common covered five-pixel neighborhoods; not physical surface slope or lighting'};
  // Recompute the same correspondence in a separate bounded diagnostic, using the
  // native basis mode to keep coverage decisions identical to the material bake.
  let partGradients=null,rotatedPartGradients=null,edgePartGradients=null,deformedPartGradients=null,bilinearPrecision=null,reconstruction=null;
  if(name==='cross'){
   const geo=R.correspondence(source,target,plan,size,size,{mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1});
   assert.deepEqual(geo.coverage,h.coverage,'diagnostic geometry matches Height bake');
   partGradients=auditPartGradients(source,target,plan,geo,h,n,height,50,'nearest');
   rotatedPartGradients=auditPartGradients(source,target,plan,geo,h,n,height,50,'nearest','rotated');
   edgePartGradients=auditPartGradients(source,target,plan,geo,h,n,height,50,'nearest','rotated','one-sided');
   deformedPartGradients=auditPartGradients(source,target,plan,geo,h,n,height,50,'nearest','deformed','one-sided');
   for(const audit of [partGradients,rotatedPartGradients,edgePartGradients,deformedPartGradients])for(const row of audit.parts)assert.equal(row.candidates,row.accepted+Object.values(row.rejected).reduce((a,b)=>a+b,0),'all per-part candidates accounted for');
   // Compare byte and unrounded gradients within the same bilinear bake.
   const bilinear=M.bake(source,target,plan,[channels[2],height],size,size,{filter:'bilinear'});
   assert.deepEqual(bilinear.outputs[1].coverage,h.coverage,'scalar filter does not change geometric coverage');
   assert.deepEqual(bilinear.outputs[0].coverage,n.coverage,'constant authored Normal retains coverage');
   const captured=auditPartGradients(source,target,plan,geo,bilinear.outputs[1],bilinear.outputs[0],height,50,'bilinear','deformed','one-sided',true);
   const {field,...precision}=captured;bilinearPrecision=precision;
   assert.equal(field.owners.filter(v=>v>=0).length,precision.parts.reduce((s,p)=>s+p.accepted,0),'captured field contains accepted centers only');
   const solved=reconstructHeight(field),quantization=auditQuantization(field,solved);
   const {floatPreview,bytePreview,coverage,...report}=solved;
   if(coverage)assert(coverage.every((v,i)=>!v||bilinear.outputs[1].coverage[i]===1&&bilinear.outputs[0].coverage[i]===1),'reconstruction never synthesizes coverage');
   reconstruction={...report,floatPreviewAvailable:!!floatPreview,bytePreviewAvailable:!!bytePreview,quantization};
   for(const row of bilinearPrecision.parts){assert.equal(row.candidates,row.accepted+Object.values(row.rejected).reduce((a,b)=>a+b,0));assert.equal(row.deformation.precision.samples,row.accepted);if(row.deformation.anisotropic)assert.equal(row.fit.suggestion,null)}
   assert.equal(rotatedPartGradients.parts.reduce((s,r)=>s+r.candidates,0),partGradients.parts.reduce((s,r)=>s+r.candidates,0),'aligned and rotated compare same candidates');
   assert.equal(edgePartGradients.parts.length,rotatedPartGradients.parts.length);
   for(let k=0;k<edgePartGradients.parts.length;k++){
    const e=edgePartGradients.parts[k],c=rotatedPartGradients.parts[k];
    assert.equal(e.targetPart,c.targetPart);assert.equal(e.candidates,c.candidates);
    assert.equal(e.centralAccepted,c.accepted,'one-sided mode preserves central accepted set size');
    assert.equal(e.accepted,e.centralAccepted+e.oneSidedAccepted);
    const d=deformedPartGradients.parts[k];assert.equal(d.targetPart,e.targetPart);assert.equal(d.candidates,e.candidates);assert.equal(d.deformation.samples,d.accepted);if(d.deformation.anisotropic)assert.equal(d.fit.suggestion,null);
   }
  }
  const legacy=M.bake(source,target,plan,[base],size,size);let statusChanges=0,lost=0,gained=0;for(let i=0;i<full.status.length;i++){if(full.status[i]!==legacy.status[i])statusChanges++;if(legacy.status[i]===1&&full.status[i]!==1)lost++;if(legacy.status[i]!==1&&full.status[i]===1)gained++}
  rows.push({name,size,pairs:plan.pairs.length,geometry:geom,exactIdentityPairs:full.geometry.exactIdentityPairs,legacyGeometry:legacy.geometry.acceptedTexels,statusChanges,lost,gained,normal,relief,partGradients,rotatedPartGradients,edgePartGradients,deformedPartGradients,bilinearPrecision,reconstruction,fullBandedParity:true})
 }
 return {models:[b.source.id,b.target.id],kind:'real geometry; synthetic authored normal coefficients and Height ramp; no game map inference, lighting equivalence or artistic approval',rows}
}
if(require.main===module){const b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),report=runAudit(b,R,M,S);fs.writeFileSync(__dirname+'/workshop-normal-real-qa.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
module.exports=runAudit;
