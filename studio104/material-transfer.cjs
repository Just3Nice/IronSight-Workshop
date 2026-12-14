'use strict';
function createMaterialTransfer104(Reprojection,Quality){
 const check=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const kinds=new Set(['baseColor','normal','workshopNormal','roughness','metallic','ao','height','mask','emissive','decal','auxiliary']);
 function validate(channels){check(Array.isArray(channels)&&channels.length>0&&channels.length<=12,'channel count');const seen=new Set();let bytes=0;return channels.map(c=>{check(c&&typeof c.id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(c.id)&&!seen.has(c.id)&&kinds.has(c.kind),'channel ID/kind');seen.add(c.id);check(Number.isInteger(c.width)&&Number.isInteger(c.height)&&c.width>0&&c.height>0&&c.width<=4096&&c.height<=4096&&c.data instanceof Uint8Array&&c.data.length===c.width*c.height*4,'channel data');bytes+=c.data.byteLength;check(bytes<=128*1024*1024,'channel byte budget');
  if(['roughness','metallic','ao','height','mask'].includes(c.kind))check(['r','g','b','a'].includes(c.component),'explicit scalar component required');
  if(c.kind==='workshopNormal')check(c.convention==='workshop-cotangent-v1'&&[1,2].includes(c.sourceColumns)&&[1,2].includes(c.targetColumns),'explicit Workshop normal convention and UV columns required');
  if(c.kind==='normal')check(['opengl','directx'].includes(c.sourceConvention)&&['opengl','directx'].includes(c.targetConvention),'explicit normal convention required');
  if(c.kind==='decal')check(Number.isFinite(c.opacity)&&c.opacity>=0&&c.opacity<=1&&Number.isInteger(c.order)&&c.order>=0&&c.order<=127,'decal metadata');
  return c
 })}
 function normal(rgb,m,sourceConvention,targetConvention){const v=Array.from(rgb.slice(0,3),x=>x/127.5-1);if(sourceConvention==='directx')v[1]*=-1;const l=Math.hypot(...v);if(l<.02)return null;const w=[0,1,2].map(i=>m[i*3]*v[0]+m[i*3+1]*v[1]+m[i*3+2]*v[2]),n=Math.hypot(...w);if(n<1e-6)return null;if(targetConvention==='directx')w[1]*=-1;return [...w.map(x=>Math.round(clamp(x/n*.5+.5,0,1)*255)),rgb[3]]}
 // Native PBR normal coefficients are not unit vectors. Preserve amplitude,
 // use shader byte decoding, and reject unrepresentable coefficients.
 function workshopNormal(rgb,m){
  if(rgb[3]!==255)return null;
  const v=[(rgb[0]-128)/127,(rgb[1]-128)/127,rgb[2]/127.5-1];
  if(v[2]<.2-1e-9)return null;
  const w=[0,1,2].map(i=>m[i*3]*v[0]+m[i*3+1]*v[1]+m[i*3+2]*v[2]);
  if(w.some(x=>!Number.isFinite(x))||w[0]<-128/127-1e-6||w[0]>1+1e-6||w[1]<-128/127-1e-6||w[1]>1+1e-6||w[2]<.2-1e-6||w[2]>1+1e-6)return null;
  return [Math.round(clamp(w[0]*127+128,0,255)),Math.round(clamp(w[1]*127+128,0,255)),Math.round(clamp((w[2]+1)*127.5,0,255)),255]
 }
 function basisConfig(cs,plan){
  const native=cs.filter(c=>c.kind==='workshopNormal');if(!native.length)return null;
  check(!cs.some(c=>c.kind==='normal'),'Cannot mix orthonormal and Workshop normal frames in one bake');
  const c=native[0];check(native.every(n=>n.sourceColumns===c.sourceColumns&&n.targetColumns===c.targetColumns),'Workshop normal UV column mismatch');
  check(plan.pairs.every(p=>p.settings.uvScale.every(x=>x===1)&&p.settings.uvOffset.every(x=>x===0)),'Workshop normal requires unmodified sampling UV');
  return {mode:c.convention,sourceColumns:c.sourceColumns,targetColumns:c.targetColumns}
 }
 function renderChannel(c,geo,settings,destination=null){const m=geo.correspondence;const data=destination?.data||new Uint8Array(geo.coverage.length*4),coverage=destination?.coverage||new Uint8Array(geo.coverage.length);let accepted=0,invalidFrame=0,invalidNormal=0;
   for(let i=0;i<coverage.length;i++){if(!geo.coverage[i])continue;const pixel=Quality.sample(c,m.uv[i*2],m.uv[i*2+1],settings.filter);let rgba=pixel;
    if(c.kind==='workshopNormal'){if(!m.basisValid[i]){invalidFrame++;continue}rgba=workshopNormal(pixel,m.basis.subarray(i*9,i*9+9));if(!rgba){invalidNormal++;continue}}
    else if(c.kind==='normal'){if(!m.basisValid[i]){invalidFrame++;continue}rgba=normal(pixel,m.basis.subarray(i*9,i*9+9),c.sourceConvention,c.targetConvention);if(!rgba){invalidNormal++;continue}}
    else if(['roughness','metallic','ao','height','mask'].includes(c.kind)){const v=pixel['rgba'.indexOf(c.component)];rgba=[v,v,v,255]}
    data.set(rgba,i*4);coverage[i]=1;accepted++
   }
return {data,coverage,accepted,invalidFrame,invalidNormal}}

 const HARD_BYTES=128*1024*1024,SOFT_BYTES=96*1024*1024;
 function fullBytes(width,height,cs,settings){return width*height*(57+6*cs.length+(settings.padding?24:0))+cs.reduce((n,c)=>n+c.data.byteLength,0)}
 function bandBytes(width,height,cs,settings,rows){const size=width*height,ownerBytes=settings.padding||settings.seamBlend?size*2:0,paddingBytes=settings.padding?ownerBytes+width*Math.min(rows+2*settings.padding,height)*24:0,seamBytes=settings.seamBlend?262144*16+(settings.padding?0:ownerBytes):0;return {estimate:size*(2+6*cs.length)+width*Math.min(rows,height)*(64+6)+paddingBytes+seamBytes+cs.reduce((n,c)=>n+c.data.byteLength,0),paddingBytes,seamBytes}}
 function admit(width,height,cs,settings){
  const small=Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=1024&&height<=1024,large=width===2048&&(height===2048||height===1024);
  check(small||large,'output dimensions');
  const full=fullBytes(width,height,cs,settings);
  if(small&&full<=SOFT_BYTES)return {mode:'full',estimatedBytes:full,fullEstimateBytes:full,rows:null,reason:'ordinary'};
  for(let rows=Math.min(height,128);rows>=1;rows--){const {estimate}=bandBytes(width,height,cs,settings,rows);if(estimate<=HARD_BYTES&&(!small||full>HARD_BYTES||estimate<full))return {mode:'banded',estimatedBytes:estimate,fullEstimateBytes:full,rows,reason:large?'large atlas':full>HARD_BYTES?'full buffer exceeds hard budget':'reduce estimated working buffers'}}
  if(small&&full<=HARD_BYTES)return {mode:'full',estimatedBytes:full,fullEstimateBytes:full,rows:null,reason:'no smaller banded estimate'};
  throw Error('estimated '+(large?'banded':'bake')+' buffer budget: no admissible row band')
 }
 function planBake(channels,width,height,options={}){return admit(width,height,validate(channels),Quality.options(options))}
 function bake(source,target,plan,channels,width,height,options={},progress=()=>{}){const settings=Quality.options(options),cs=validate(channels),admission=admit(width,height,cs,settings);if(admission.mode==='banded'){const out=bakeBanded(source,target,plan,cs,width,height,settings,progress,admission.rows);out.report.admission=admission;return out}const estimatedBytes=admission.estimatedBytes;progress({stage:'geometry',done:0,total:cs.length+1});const geo=Reprojection.correspondence(source,target,plan,width,height,basisConfig(cs,plan)),m=geo.correspondence,outputs=[],seams=settings.seamBlend?Quality.seamPairs(target,width,height,geo):null;progress({stage:'geometry',done:1,total:cs.length+1});
  for(const c of cs){progress({stage:c.id,done:outputs.length+1,total:cs.length+1});const {data,coverage,accepted,invalidFrame,invalidNormal}=renderChannel(c,geo,settings);
   const seamReport=seams?Quality.blendSeams(data,coverage,seams,c.kind):null;
   const padded=settings.padding?Quality.pad(data,coverage,geo.occupied,m.part,width,height,settings.padding):{data,paddingMask:new Uint8Array(width*height),paddedTexels:0,paddingConflicts:0};
   outputs.push({id:c.id,kind:c.kind,width,height,data:padded.data,coverage,paddingMask:padded.paddingMask,metadata:c.kind==='decal'?{opacity:c.opacity,order:c.order}:c.kind==='normal'?{convention:c.targetConvention}:c.kind==='workshopNormal'?{convention:c.convention,sourceColumns:c.sourceColumns,targetColumns:c.targetColumns,experimental:true}:c.component?{component:c.component}:{},report:{acceptedTexels:accepted,invalidFrame,invalidNormal,paddedTexels:padded.paddedTexels,paddingConflicts:padded.paddingConflicts,...(seamReport?{seams:seamReport}:{})}})
  }
  progress({stage:'complete',done:cs.length+1,total:cs.length+1});return {outputs,geometry:geo.report,confidence:geo.confidence,status:geo.status,report:{method:'shared-correspondence-material-transfer-v1',quality:settings,estimatedBakeBufferBytes:estimatedBytes,...(seams?{seamDiagnostics:{seams:seams.seams,ambiguous:seams.ambiguous,hardEdgesSkipped:seams.skipped,pairedSamples:seams.pairs.length,conflictingSamples:seams.conflictingSamples}}:{}),geometry:geo.report,channels:outputs.map(x=>({id:x.id,kind:x.kind,...(x.kind==='workshopNormal'?{metadata:x.metadata}:{}),...x.report})),warnings:['optional bilinear sampling, conservative padding and opt-in exact-edge color/scalar seam correction; no normal/decal seam blending or mipmaps','normal frame conversion uses triangle UV and interpolated normal; not verified game tangent basis','decal raster retained separately; no vector transform, blend or layer conversion','auxiliary maps have no inferred material meaning',...(cs.some(c=>c.kind==='height')?['Height transfers scalar samples only; UV rescaling and coverage gradients can change the Workshop shader relief. Normal/Height strength and lighting equivalence are not established.']:[]),'no IRC or project export integration']}}
 }

 // The full output is retained, but correspondence arrays are bounded to one row band.
 // Same global UV centers, triangle order and overlap rules as ordinary correspondence.
 function bakeBanded(source,target,plan,channels,width,height,options={},progress=()=>{},rows=128){
  const settings=Quality.options(options),cs=validate(channels);check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=2048&&height<=2048&&Number.isInteger(rows)&&rows>=1&&rows<=128,'banded dimensions');
  const size=width*height,{estimate,paddingBytes,seamBytes}=bandBytes(width,height,cs,settings,rows);check(estimate<=HARD_BYTES,'estimated banded buffer budget');
  const session=Reprojection.prepareBands(source,target,plan,width,height,rows,basisConfig(cs,plan));
  const status=new Uint8Array(size),confidence=new Uint8Array(size),owners=settings.padding||settings.seamBlend?new Uint16Array(size):null,outputs=cs.map(c=>({id:c.id,kind:c.kind,width,height,data:new Uint8Array(size*4),coverage:new Uint8Array(size),paddingMask:new Uint8Array(size),metadata:c.kind==='decal'?{opacity:c.opacity,order:c.order}:c.kind==='normal'?{convention:c.targetConvention}:c.kind==='workshopNormal'?{convention:c.convention,sourceColumns:c.sourceColumns,targetColumns:c.targetColumns,experimental:true}:c.component?{component:c.component}:{},report:{acceptedTexels:0,invalidFrame:0,invalidNormal:0,paddedTexels:0,paddingConflicts:0}}));
  const limits={maxVisits:12000000,maxTests:20000000,maxWork:12000000},counts={empty:0,accepted:0,distance:0,normal:0,ambiguous:0,uv:0,excluded:0,overlap:0,unmatched:0};let geometry=null,sum=0,occupied=0,pruned=0,queries=0,cachedQueries=0,fallbackQueries=0,regionBuilds=0,regionRefusals=0,regionQueries=0,emptyRegionQueries=0,prefilterVisits=0,boundsChecks=0,workspace;const bands=Math.ceil(height/rows),total=bands+(settings.seamBlend?cs.length+1:0)+(settings.padding?cs.length:0);
  try{for(let first=0;first<height;first+=rows){progress({stage:'band '+(Math.floor(first/rows)+1)+' / '+bands,done:Math.floor(first/rows),total});const end=Math.min(height,first+rows),geo=session.read(),g=geo.report,offset=first*width;geometry??=g;
   limits.maxVisits-=g.visits;limits.maxTests-=g.triangleTests;limits.maxWork-=g.rasterWork;for(const k of Object.keys(counts))counts[k]+=g.counts[k];occupied+=g.occupiedTexels;pruned+=g.triangleBoundsPruned;queries+=g.queries;cachedQueries+=g.cachedQueries;fallbackQueries+=g.fallbackQueries;regionBuilds+=g.regionBuilds;regionRefusals+=g.regionRefusals;regionQueries+=g.regionQueries;emptyRegionQueries+=g.emptyRegionQueries;prefilterVisits+=g.prefilterVisits;boundsChecks+=g.boundsChecks;for(const v of geo.confidence)sum+=v;status.set(geo.status,offset);confidence.set(geo.confidence,offset);if(owners)owners.set(geo.correspondence.part,offset);
   for(const [i,c] of cs.entries()){const o=outputs[i],v=renderChannel(c,geo,settings,{data:o.data.subarray(offset*4,end*width*4),coverage:o.coverage.subarray(offset,end*width)});o.report.acceptedTexels+=v.accepted;o.report.invalidFrame+=v.invalidFrame;o.report.invalidNormal+=v.invalidNormal}
  }workspace=session.stats()}finally{session.close()}
  let seams=null;if(settings.seamBlend){progress({stage:'seam analysis',done:bands,total});seams=Quality.seamPairs(target,width,height,{status,correspondence:{part:owners}});for(const [i,o] of outputs.entries()){progress({stage:'seam '+o.id,done:bands+1+i,total});o.report.seams=Quality.blendSeams(o.data,o.coverage,seams,o.kind)}}
  let paddingWorkspace=null;if(settings.padding){const padding=Quality.createBandPadding(width,height,settings.padding,rows);for(const [i,o] of outputs.entries()){progress({stage:'padding '+o.id,done:bands+(settings.seamBlend?cs.length+1:0)+i,total});const p=padding.apply(o.data,o.coverage,status,owners,o.paddingMask);o.report.paddedTexels=p.paddedTexels;o.report.paddingConflicts=p.paddingConflicts}paddingWorkspace=padding.stats()}
  geometry={...geometry,method:'nearest-surface-BVH-row-bands',width,height,occupiedTexels:occupied,acceptedTexels:counts.accepted,coverageOfOccupied:occupied?counts.accepted/occupied:0,meanConfidence:counts.accepted?sum/(255*counts.accepted):0,counts,visits:12000000-limits.maxVisits,triangleTests:20000000-limits.maxTests,triangleBoundsPruned:pruned,queries,cachedQueries,fallbackQueries,regionBuilds,regionRefusals,regionQueries,emptyRegionQueries,prefilterVisits,boundsChecks,rasterWork:12000000-limits.maxWork};
  progress({stage:'complete',done:total,total});return {outputs,geometry,confidence,status,report:{method:'banded-material-transfer-v1',quality:settings,estimatedBakeBufferBytes:estimate,bandRows:rows,bands,paddingBufferEstimateBytes:paddingBytes,seamBufferEstimateBytes:seamBytes,...(seams?{seamDiagnostics:{seams:seams.seams,ambiguous:seams.ambiguous,hardEdgesSkipped:seams.skipped,pairedSamples:seams.pairs.length,conflictingSamples:seams.conflictingSamples}}:{}),workspace,...(paddingWorkspace?{paddingWorkspace}:{}),geometry,channels:outputs.map(x=>({id:x.id,kind:x.kind,...(x.kind==='workshopNormal'?{metadata:x.metadata}:{}),...x.report})),warnings:['experimental row bands, halo padding and exact-edge seam correction before padding; normal/decal/auxiliary seams unchanged','original cumulative compute limits retained; complex models may refuse','estimated typed-array budget excludes JS heap, BVH, structured clone and browser overhead',...(cs.some(c=>c.kind==='height')?['Height transfers scalar samples only; UV rescaling and coverage gradients can change the Workshop shader relief. Normal/Height strength and lighting equivalence are not established.']:[]),'no IRC or project export integration']}}
 }

 return {bake,bakeBanded,planBake,normal,workshopNormal,validate,renderChannel,create:createMaterialTransfer104}
}
const MaterialTransfer104=createMaterialTransfer104(typeof module!=='undefined'?require('./surface-reprojection.cjs'):Reprojection104,typeof module!=='undefined'?require('./texture-quality.cjs'):TextureQuality104);
if(typeof module!=='undefined')module.exports=MaterialTransfer104;
