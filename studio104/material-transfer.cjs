'use strict';
function createMaterialTransfer104(Reprojection,Quality){
 const check=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const kinds=new Set(['baseColor','normal','roughness','metallic','ao','mask','emissive','decal','auxiliary']);
 function validate(channels){check(Array.isArray(channels)&&channels.length>0&&channels.length<=12,'channel count');const seen=new Set();let bytes=0;return channels.map(c=>{check(c&&typeof c.id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(c.id)&&!seen.has(c.id)&&kinds.has(c.kind),'channel ID/kind');seen.add(c.id);check(Number.isInteger(c.width)&&Number.isInteger(c.height)&&c.width>0&&c.height>0&&c.width<=4096&&c.height<=4096&&c.data instanceof Uint8Array&&c.data.length===c.width*c.height*4,'channel data');bytes+=c.data.byteLength;check(bytes<=128*1024*1024,'channel byte budget');
  if(['roughness','metallic','ao','mask'].includes(c.kind))check(['r','g','b','a'].includes(c.component),'explicit scalar component required');
  if(c.kind==='normal')check(['opengl','directx'].includes(c.sourceConvention)&&['opengl','directx'].includes(c.targetConvention),'explicit normal convention required');
  if(c.kind==='decal')check(Number.isFinite(c.opacity)&&c.opacity>=0&&c.opacity<=1&&Number.isInteger(c.order)&&c.order>=0&&c.order<=127,'decal metadata');
  return c
 })}
 function normal(rgb,m,sourceConvention,targetConvention){const v=Array.from(rgb.slice(0,3),x=>x/127.5-1);if(sourceConvention==='directx')v[1]*=-1;const l=Math.hypot(...v);if(l<.02)return null;const w=[0,1,2].map(i=>m[i*3]*v[0]+m[i*3+1]*v[1]+m[i*3+2]*v[2]),n=Math.hypot(...w);if(n<1e-6)return null;if(targetConvention==='directx')w[1]*=-1;return [...w.map(x=>Math.round(clamp(x/n*.5+.5,0,1)*255)),rgb[3]]}
 function renderChannel(c,geo,settings,destination=null){const m=geo.correspondence;const data=destination?.data||new Uint8Array(geo.coverage.length*4),coverage=destination?.coverage||new Uint8Array(geo.coverage.length);let accepted=0,invalidFrame=0,invalidNormal=0;
   for(let i=0;i<coverage.length;i++){if(!geo.coverage[i])continue;const pixel=Quality.sample(c,m.uv[i*2],m.uv[i*2+1],settings.filter);let rgba=pixel;
    if(c.kind==='normal'){if(!m.basisValid[i]){invalidFrame++;continue}rgba=normal(pixel,m.basis.subarray(i*9,i*9+9),c.sourceConvention,c.targetConvention);if(!rgba){invalidNormal++;continue}}
    else if(['roughness','metallic','ao','mask'].includes(c.kind)){const v=pixel['rgba'.indexOf(c.component)];rgba=[v,v,v,255]}
    data.set(rgba,i*4);coverage[i]=1;accepted++
   }
return {data,coverage,accepted,invalidFrame,invalidNormal}}
 function bake(source,target,plan,channels,width,height,options={},progress=()=>{}){if(width===2048&&height===2048)return bakeBanded(source,target,plan,channels,width,height,options,progress);const settings=Quality.options(options),cs=validate(channels);check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=1024&&height<=1024,'output dimensions');const estimatedBytes=width*height*(57+6*cs.length+(settings.padding?24:0))+cs.reduce((n,c)=>n+c.data.byteLength,0);check(estimatedBytes<=128*1024*1024,'estimated bake buffer budget');progress({stage:'geometry',done:0,total:cs.length+1});const geo=Reprojection.correspondence(source,target,plan,width,height),m=geo.correspondence,outputs=[],seams=settings.seamBlend?Quality.seamPairs(target,width,height,geo):null;progress({stage:'geometry',done:1,total:cs.length+1});
  for(const c of cs){progress({stage:c.id,done:outputs.length+1,total:cs.length+1});const {data,coverage,accepted,invalidFrame,invalidNormal}=renderChannel(c,geo,settings);
   const seamReport=seams?Quality.blendSeams(data,coverage,seams,c.kind):null;
   const padded=settings.padding?Quality.pad(data,coverage,geo.occupied,m.part,width,height,settings.padding):{data,paddingMask:new Uint8Array(width*height),paddedTexels:0,paddingConflicts:0};
   outputs.push({id:c.id,kind:c.kind,width,height,data:padded.data,coverage,paddingMask:padded.paddingMask,metadata:c.kind==='decal'?{opacity:c.opacity,order:c.order}:c.kind==='normal'?{convention:c.targetConvention}:c.component?{component:c.component}:{},report:{acceptedTexels:accepted,invalidFrame,invalidNormal,paddedTexels:padded.paddedTexels,paddingConflicts:padded.paddingConflicts,...(seamReport?{seams:seamReport}:{})}})
  }
  progress({stage:'complete',done:cs.length+1,total:cs.length+1});return {outputs,geometry:geo.report,confidence:geo.confidence,status:geo.status,report:{method:'shared-correspondence-material-transfer-v1',quality:settings,estimatedBakeBufferBytes:estimatedBytes,...(seams?{seamDiagnostics:{seams:seams.seams,ambiguous:seams.ambiguous,hardEdgesSkipped:seams.skipped,pairedSamples:seams.pairs.length,conflictingSamples:seams.conflictingSamples}}:{}),geometry:geo.report,channels:outputs.map(x=>({id:x.id,kind:x.kind,...x.report})),warnings:['optional bilinear sampling, conservative padding and opt-in exact-edge color/scalar seam correction; no normal/decal seam blending or mipmaps','normal frame conversion uses triangle UV and interpolated normal; not verified game tangent basis','decal raster retained separately; no vector transform, blend or layer conversion','auxiliary maps have no inferred material meaning','no IRC or project export integration']}}
 }

 // The full output is retained, but correspondence arrays are bounded to one row band.
 // Same global UV centers, triangle order and overlap rules as ordinary correspondence.
 function bakeBanded(source,target,plan,channels,width,height,options={},progress=()=>{},rows=128){
  const settings=Quality.options(options),cs=validate(channels);check(!settings.padding&&!settings.seamBlend,'banded bake requires padding 0 and seam blend off');check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=2048&&height<=2048&&Number.isInteger(rows)&&rows>=1&&rows<=128,'banded dimensions');
  const size=width*height,estimate=size*(2+6*cs.length)+width*Math.min(rows,height)*(64+6)+cs.reduce((n,c)=>n+c.data.byteLength,0);check(estimate<=128*1024*1024,'estimated banded buffer budget');
  const session=Reprojection.prepareBands(source,target,plan,width,height,rows);
  const status=new Uint8Array(size),confidence=new Uint8Array(size),outputs=cs.map(c=>({id:c.id,kind:c.kind,width,height,data:new Uint8Array(size*4),coverage:new Uint8Array(size),paddingMask:new Uint8Array(size),metadata:c.kind==='decal'?{opacity:c.opacity,order:c.order}:c.kind==='normal'?{convention:c.targetConvention}:c.component?{component:c.component}:{},report:{acceptedTexels:0,invalidFrame:0,invalidNormal:0,paddedTexels:0,paddingConflicts:0}}));
  const limits={maxVisits:12000000,maxTests:20000000,maxWork:12000000},counts={empty:0,accepted:0,distance:0,normal:0,ambiguous:0,uv:0,excluded:0,overlap:0,unmatched:0};let geometry=null,sum=0,occupied=0,pruned=0,queries=0,cachedQueries=0,fallbackQueries=0,workspace;const total=Math.ceil(height/rows);
  try{for(let first=0;first<height;first+=rows){progress({stage:'band '+(Math.floor(first/rows)+1)+' / '+total,done:Math.floor(first/rows),total});const end=Math.min(height,first+rows),geo=session.read(),g=geo.report,offset=first*width;geometry??=g;
   limits.maxVisits-=g.visits;limits.maxTests-=g.triangleTests;limits.maxWork-=g.rasterWork;for(const k of Object.keys(counts))counts[k]+=g.counts[k];occupied+=g.occupiedTexels;pruned+=g.triangleBoundsPruned;queries+=g.queries;cachedQueries+=g.cachedQueries;fallbackQueries+=g.fallbackQueries;for(const v of geo.confidence)sum+=v;status.set(geo.status,offset);confidence.set(geo.confidence,offset);
   for(const [i,c] of cs.entries()){const o=outputs[i],v=renderChannel(c,geo,settings,{data:o.data.subarray(offset*4,end*width*4),coverage:o.coverage.subarray(offset,end*width)});o.report.acceptedTexels+=v.accepted;o.report.invalidFrame+=v.invalidFrame;o.report.invalidNormal+=v.invalidNormal}
  }workspace=session.stats()}finally{session.close()}
  geometry={...geometry,method:'nearest-surface-BVH-row-bands',width,height,occupiedTexels:occupied,acceptedTexels:counts.accepted,coverageOfOccupied:occupied?counts.accepted/occupied:0,meanConfidence:counts.accepted?sum/(255*counts.accepted):0,counts,visits:12000000-limits.maxVisits,triangleTests:20000000-limits.maxTests,triangleBoundsPruned:pruned,queries,cachedQueries,fallbackQueries,rasterWork:12000000-limits.maxWork};
  progress({stage:'complete',done:total,total});return {outputs,geometry,confidence,status,report:{method:'banded-material-transfer-v1',quality:settings,estimatedBakeBufferBytes:estimate,bandRows:rows,bands:total,workspace,geometry,channels:outputs.map(x=>({id:x.id,kind:x.kind,...x.report})),warnings:['experimental bounded row bands, full output retained; no padding or seam correction','original cumulative compute limits retained; complex models may refuse','estimated typed-array budget excludes JS heap, BVH, structured clone and browser overhead','no IRC or project export integration']}}
 }

 return {bake,bakeBanded,normal,validate}
}
const MaterialTransfer104=createMaterialTransfer104(typeof module!=='undefined'?require('./surface-reprojection.cjs'):Reprojection104,typeof module!=='undefined'?require('./texture-quality.cjs'):TextureQuality104);
if(typeof module!=='undefined')module.exports=MaterialTransfer104;
