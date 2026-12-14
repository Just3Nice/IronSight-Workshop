'use strict';
// Offline preview of explicitly confirmed chart pairs, not a new mapping engine.
// Reuse the original material renderer, including its Normal coefficient checks.
const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),{describeIslands,rasterIslands}=require('./uv-island-correspondence-audit.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};

// Explicit, caller-owned session; opaque token, no public access to cached buffers.
// The exact validated geometry/plan snapshot is compared, not a hash alone.
const sessions=new WeakMap(),MiB=1048576;
function createChartGeometryCache(maxBytes=16*MiB){
 check(Number.isInteger(maxBytes)&&maxBytes>=0&&maxBytes<=32*MiB,'chart cache budget');
 const token=Object.freeze({});sessions.set(token,{maxBytes,signature:null,signatureBytes:0,bytes:0,entries:new Map(),hits:0,misses:0,evictions:0,invalidations:0,bypasses:0});
 return token;
}
function cacheState(token){if(token===null)return null;const state=sessions.get(token);check(state,'invalid chart cache token');return state;}
function chartCacheStats(token){const s=cacheState(token);check(s,'chart cache required');return {maxBytes:s.maxBytes,retainedBytes:s.bytes+s.signatureBytes,entries:s.entries.size,hits:s.hits,misses:s.misses,evictions:s.evictions,invalidations:s.invalidations,bypasses:s.bypasses};}
function clearChartGeometryCache(token){const s=cacheState(token);check(s,'chart cache required');s.entries.clear();s.signature=null;s.bytes=0;s.signatureBytes=0;}
function prepareCache(token,source,target,p){
 const s=cacheState(token);if(!s)return null;
 const model=m=>[m.id,m.parts.map(q=>[q.id,q.role,q.pos,q.nrm,q.uv,q.idx])],signature=JSON.stringify([model(source),model(target),p]);
 if(signature!==s.signature){if(s.signature!==null)s.invalidations++;s.entries.clear();s.bytes=0;s.signature=null;s.signatureBytes=0;
  const bytes=signature.length*2;if(bytes>s.maxBytes/2){s.bypasses++;return null}s.signature=signature;s.signatureBytes=bytes;
 }return s;
}
function valueBytes(value){let bytes=0;const seen=new Set();function visit(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){bytes+=v.byteLength;return;}for(const x of Object.values(v))visit(x)}visit(value);return bytes;}
function cached(s,key,build){
 if(!s)return build();
 if(s.entries.has(key)){const row=s.entries.get(key);s.entries.delete(key);s.entries.set(key,row);s.hits++;return row.value}
 s.misses++;const value=build(),bytes=valueBytes(value)+key.length*2+512;
 if(bytes+s.signatureBytes>s.maxBytes){s.bypasses++;return value}
 while(s.bytes+bytes+s.signatureBytes>s.maxBytes&&s.entries.size){const oldest=s.entries.keys().next().value;s.bytes-=s.entries.get(oldest).bytes;s.entries.delete(oldest);s.evictions++}
 s.entries.set(key,{value,bytes});s.bytes+=bytes;return value;
}

// A deterministic non-cryptographic revision fingerprint catches accidental stale selections.
// It is not an authentication token or proof of user authorization.
function bindingFor(source,target,p){
 let a=2166136261,b=0x9e3779b9;const add=s=>{for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);b^=b>>>13}};
 for(const model of [source,target]){add(JSON.stringify([model.id,model.parts.length]));for(const q of model.parts)add(JSON.stringify([q.id,q.role,q.pos,q.nrm,q.uv,q.idx]))}add(JSON.stringify(p));
 return 'chart-selection-v1-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
function chartSelectionBinding(source,target,plan){return bindingFor(source,target,R.plan(source,target,plan))}
function tapsBelong(labels,w,h,u,v,chart,filter){
 if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)return false;
 const clamp=(v,n)=>Math.max(0,Math.min(n-1,v)),at=(x,y)=>labels[clamp(y,h)*w+clamp(x,w)]===chart;
 if(filter==='nearest')return at(Math.floor(u*w),Math.floor(v*h));
 const x=u*w-.5,y=v*h-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
 return [[ix,iy,(1-a)*(1-b)],[ix+1,iy,a*(1-b)],[ix,iy+1,(1-a)*b],[ix+1,iy+1,a*b]].every(([x,y,k])=>k===0||at(x,y));
}
function previewChartMaterials(source,target,plan,channels,size,selection,filter='bilinear',withRelief=false,diagnoseSampling=false,sharedAtlas=null,localTile=false,diagnoseGradientConsensus=false,allowGradientCorrection=false,segment=null,geometryCache=null,spatialWorkspace=null){
 check(spatialWorkspace===null||localTile,'spatial workspace requires crop');
 const cacheBudget=geometryCache===null?0:chartCacheStats(geometryCache).maxBytes,spatialBudget=spatialWorkspace===null?0:R.cropWorkspaceStats(spatialWorkspace).maxBytes;
 check(segment===null||(localTile&&withRelief&&!diagnoseGradientConsensus&&!allowGradientCorrection&&Number.isInteger(segment.index)&&[64,128,256].includes(segment.coreSize)),'segmented field options');
 check(typeof allowGradientCorrection==='boolean'&&(!allowGradientCorrection||(localTile&&withRelief&&diagnoseGradientConsensus)),'gradient correction preview options');
 check(typeof diagnoseGradientConsensus==='boolean'&&(!diagnoseGradientConsensus||(localTile&&withRelief)),'gradient consensus diagnostic options');
 check(typeof localTile==='boolean'&&(!localTile||(!diagnoseSampling&&selection?.length===1)),'local tile requires one selected chart');
 check(sharedAtlas===null||(!diagnoseSampling&&Array.isArray(channels)&&channels.every(c=>['baseColor','roughness','metallic','ao','height','mask','workshopNormal'].includes(c.kind))),'shared atlas preview options');
 check(typeof diagnoseSampling==='boolean'&&(!diagnoseSampling||selection?.length<=4),'sampling audit options');
 check(typeof withRelief==='boolean'&&(!withRelief||filter==='bilinear'),'local relief options');
 check(Number.isInteger(size)&&size>=3&&size<=(localTile?2048:512)&&['nearest','bilinear'].includes(filter),'chart material dimensions/filter');
 const p=R.plan(source,target,plan),cs=M.validate(channels),catalog=cs.some(c=>c.catalogDiagnostic!==undefined)?require('./catalog-normal-wear.cjs'):null;
 if(catalog)check(!withRelief&&!diagnoseSampling&&cs.every(c=>c.catalogDiagnostic===undefined||c.catalogDiagnostic==='derivedNormal'&&c.kind==='workshopNormal'||c.catalogDiagnostic==='wearPriority'&&c.kind==='mask'&&c.component==='r'),'catalog diagnostic options');
 check(cs.length<=9&&cs.every(c=>['baseColor','workshopNormal','roughness','metallic','ao','height','mask'].includes(c.kind)&&c.width<=512&&c.height<=512),'chart material channels');
 check(cs.every(c=>c.kind!=='workshopNormal'||c.sourceColumns===1&&c.targetColumns===1),'single-column normal only');
 check(p.pairs.every(e=>e.settings.uvScale.every(v=>v===1)&&e.settings.uvOffset.every(v=>v===0)),'chart material requires unmodified UV');
 check(Array.isArray(selection)&&selection.length>0&&selection.length<=64,'chart selection limit');
 const sd=describeIslands(source),td=describeIslands(target),sr=sd.parts.flatMap(p=>p.islands),tr=td.parts.flatMap(p=>p.islands);
 const binding=bindingFor(source,target,p);
 const choices=new Map(),mapping=new Map(p.pairs.map(e=>[e.targetPart,e]));
 for(const e of selection){
  const s=sr[e.sourceChart],t=tr[e.targetChart],m=mapping.get(t?.part);
  check(Number.isInteger(e.sourceChart)&&Number.isInteger(e.targetChart)&&s&&t&&s.part===e.sourcePart&&t.part===e.targetPart&&s.firstTriangle===e.sourceFirstTriangle&&t.firstTriangle===e.targetFirstTriangle&&e.binding===binding&&e.confirmed===true&&typeof e.evidence==='string'&&e.evidence.trim().length>0&&e.evidence.length<=512,'explicit chart confirmation');
  check(m&&(m.sourceParts||[m.sourcePart]).includes(s.part)&&!choices.has(t.id),'chart outside confirmed part mapping or duplicate target');
  choices.set(t.id,s.id);
 }
 const shared=sharedAtlas===null?null:require('./exact-shared-atlas.cjs').confirmedSharedRasterDescriptor(source,sd,binding,sharedAtlas,cs.some(c=>c.kind==='workshopNormal'));
 const raster=require('./local-adaptive-raster.cjs'),segments=segment?raster.planChartSegments(target,selection[0].targetChart,size,segment.coreSize):null;
 if(segment)check(!segments.reason&&segment.index>=0&&segment.index<segments.segments.length,'segment plan budget/index');
 const tile=segment?segments.segments[segment.index]:localTile?raster.planChartTile(target,selection[0].targetChart,size):null;
 if(tile)check(tile.admitted&&tile.crop.width>=3&&tile.crop.height>=3,'local chart tile budget');
 const width=tile?.crop.width??size,height=tile?.crop.height??size;
 const n=width*height,sourceBytes=cs.reduce((s,c)=>s+c.data.byteLength,0),estimate=32*1048576+n*(96+12*cs.length+(withRelief?112:0)+(diagnoseGradientConsensus?160:0)+(allowGradientCorrection?48:0))+sourceBytes+(diagnoseSampling?8*512*512:0)+n*new Set(cs.map(c=>c.width+'x'+c.height+':'+(c.catalogDiagnostic??'ordinary'))).size;
 if(withRelief)check(cs.filter(c=>c.kind==='height').length===1&&cs.filter(c=>c.kind==='workshopNormal').length===1,'local relief requires one Height and one Workshop Normal');
 check(estimate+cacheBudget+spatialBudget<=128*1048576,'chart material buffer budget');
 const cache=diagnoseSampling?null:prepareCache(geometryCache,source,target,p);
 const chartLabels={source:sd.parts.map(p=>p.labels),target:td.parts.map(p=>p.labels)};
 const config={mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,provenance:true,chartLabels};
 const cropKey=JSON.stringify([size,tile?.crop??null]);
 const rawGeo=cached(cache,'geometry:'+cropKey,()=>tile?R.correspondenceCrop(source,target,p,size,size,tile.crop,config,spatialWorkspace):R.correspondence(source,target,p,size,size,config));
 // The relief report exposes crop metadata; never expose cache-owned objects.
 const geo={...rawGeo,report:{...rawGeo.report,...(rawGeo.report.crop?{crop:{...rawGeo.report.crop}}:{})}};
 const c=geo.correspondence,allowed=new Uint8Array(n),targetRaster=cached(cache,'target:'+cropKey,()=>rasterIslands(target,td,size,size,null,null,tile?.crop??null)).labels;
 let eligible=0,unresolved=0,unselected=0,targetConflict=0,work=0;
 for(let i=0;i<n;i++){if(!geo.coverage[i])continue;
  if(c.sourceChart[i]<0||c.targetChart[i]<0){unresolved++;continue}
  if(targetRaster[i]!==c.targetChart[i]){targetConflict++;continue}
  if(choices.get(c.targetChart[i])!==c.sourceChart[i]){unselected++;continue}
  eligible++;allowed[i]=1;
 }
 const outputs=[];
 // Rasterize all source parts at each texture size to reject shared/ambiguous atlas pixels.
 // This intentionally also refuses narrow charts that cannot be resolved at that resolution.
 const rasters=new Map(),samplingAudits=new Map(),permittedBySize=new Map();
 const sharedKey=JSON.stringify(sharedAtlas);
 for(const input of cs){
  const key=input.width+'x'+input.height;let raster=rasters.get(key);
  if(!raster){const r=cached(cache,'source:'+key+':'+sharedKey,()=>rasterIslands(source,shared?.rasterDescriptor??sd,input.width,input.height));work+=r.work;check(work<=24000000,'chart material source raster budget');raster=r.labels;rasters.set(key,raster)}
  if(diagnoseSampling&&!samplingAudits.has(key))try{samplingAudits.set(key,require('./source-atlas-ownership-audit.cjs').auditSourceSampling({source,desc:sd,width:input.width,height:input.height,full:raster,allowed,correspondence:c,selection,filter}))}catch(e){if(!['island raster budget','sampling audit raster budget'].includes(e.message))throw e;samplingAudits.set(key,{width:input.width,height:input.height,reason:e.message,automaticApplication:false})}
  const admissionKey=key+':'+(input.catalogDiagnostic??'ordinary');
  let admission=permittedBySize.get(admissionKey);
  if(!admission){const permitted=new Uint8Array(n);let sampleRejected=0;
   for(let i=0;i<n;i++){if(!allowed[i])continue;if((catalog&&!catalog.diagnosticDomain(input,c.uv[2*i],c.uv[2*i+1],filter))||!tapsBelong(raster,input.width,input.height,c.uv[2*i],c.uv[2*i+1],shared?.aliases.get(c.sourceChart[i])??c.sourceChart[i],filter)){sampleRejected++;continue}permitted[i]=1}
   admission={permitted,sampleRejected};permittedBySize.set(admissionKey,admission);
  }const {permitted,sampleRejected}=admission;
  // Use the exact correspondence that supplied the chart IDs. Never sample
  // a channel outside the permitted mask or run an independent second bake.
  const {data,coverage,accepted,invalidFrame,invalidNormal}=M.renderChannel(input,{...geo,coverage:permitted},{filter});
  const channelRejected=invalidFrame+invalidNormal;
  check(accepted+sampleRejected+channelRejected===eligible,'chart channel accounting');
  if(diagnoseSampling&&samplingAudits.get(key).rows)check(samplingAudits.get(key).rows.reduce((s,r)=>s+r.eligible-r.reasons.valid,0)===sampleRejected,'diagnostic sampling parity');
  const metadata=input.kind==='workshopNormal'?{convention:input.convention,sourceColumns:1,targetColumns:1,experimental:true}:input.component?{component:input.component}:{};
  outputs.push({id:input.id,kind:input.kind,width,height,data,coverage,metadata,...(input.catalogDiagnostic?catalog.diagnosticMetadata(input):{}),report:{acceptedTexels:accepted,sampleRejected,channelRejected,invalidFrame,invalidNormal}});
 }
 check(eligible+unresolved+unselected+targetConflict===geo.report.acceptedTexels,'chart geometry accounting');
 const relief=withRelief?require('./local-chart-height16.cjs').reviewLocalChartHeight({source,target,plan:p,geo,allowed,outputs,channels:cs,sourceRaster:rasters.get(cs.find(c=>c.kind==='height').width+'x'+cs.find(c=>c.kind==='height').height),sourceAliases:shared?.aliases??null,globalGrid:tile?size:null,diagnoseGradientConsensus,allowGradientCorrection,fieldOnly:segment!==null}):null;
 return {outputs,...(tile?{tile}:{}),...(withRelief?{relief}:{}),...(diagnoseSampling?{samplingAudit:[...samplingAudits.values()]}:{}),report:{...(tile?{tile}:{}),geometry:geo.report.acceptedTexels,eligible,unresolved,unselected,targetConflict,estimatedBytes:estimate+cacheBudget+spatialBudget,...(geometryCache!==null?{geometryCache:chartCacheStats(geometryCache),samplingMasksBuilt:permittedBySize.size}:{}),...(shared?{sharedAtlas:{groups:shared.groups,scope:shared.normalConfirmed?'normal-relief-preview-only':'scalar-preview-only',automaticApplication:false}}:{}),selection:selection.map(e=>({...e})),channels:outputs.map(o=>({id:o.id,...o.report})),automaticApplication:false,warning:'Explicit chart pair preview only. Existing geometry mapping is unchanged. Every weighted source sample must belong to the selected chart or an explicitly confirmed exact shared domain. Height is scalar transfer, not reconstructed relief. No native export.'}};
}
module.exports={previewChartMaterials,tapsBelong,chartSelectionBinding,createChartGeometryCache,chartCacheStats,clearChartGeometryCache};
