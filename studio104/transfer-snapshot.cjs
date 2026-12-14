'use strict';
// A read-only snapshot of the decoded renderer geometry. No inferred semantic roles.
function createTransferSnapshot104(){
 const check=(v,m)=>{if(!v)throw Error(m)},LIMIT=32*1024*1024;
 function model(id,parts,div=1024){
  check(typeof id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(id),'asset ID');check(Array.isArray(parts)&&parts.length&&parts.length<=512&&div===1024,'mesh/UV convention');
  const result=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let triangles=0,vertices=0,mixed=0,unclassified=0,columns=1;for(const p of parts){check(p.uv instanceof Uint16Array&&p.uv.length%2===0,'UV channel');for(let i=0;i<p.uv.length;i+=2){check(p.uv[i]<=2*div&&p.uv[i+1]<=div,'UV outside supported two-column atlas');if(p.uv[i]>div)columns=2}}
  for(const [mi,p] of parts.entries()){
   const {pos,nrm,uv,idx,pid}=p,n=pos?.length/3;
   check(pos instanceof Float32Array&&nrm instanceof Int8Array&&uv instanceof Uint16Array&&idx instanceof Uint16Array,'decoded geometry types');check(Number.isInteger(n)&&n>0&&n<=65536&&nrm.length===3*n&&uv.length===2*n&&idx.length>0&&idx.length%3===0&&(!pid||pid instanceof Uint8Array&&pid.length===n),'geometry channels');
   triangles+=idx.length/3;vertices+=n;check(triangles<=250000&&vertices<=500000,'snapshot geometry budget');
   for(const x of pos)check(Number.isFinite(x)&&Math.abs(x)<=1e9,'position');
   const groups=new Map();
   for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];check(Math.max(a,b,c)<n,'triangle index');let key='unclassified';if(!pid)unclassified++;else if(pid[a]===pid[b]&&pid[a]===pid[c])key='piece-'+pid[a];else{key='mixed';mixed++}
    let group=groups.get(key);if(!group){group={id:'mesh-'+mi+'-'+key,role:'unknown',pos:[],nrm:[],uv:[],idx:[],remap:new Map()};groups.set(key,group);check(result.length+groups.size<=512,'part limit')}
    for(const j of [a,b,c]){if(!group.remap.has(j)){group.remap.set(j,group.remap.size);for(let k=0;k<3;k++){const x=pos[j*3+k];group.pos.push(x);group.nrm.push(Math.max(-1,nrm[j*3+k]/127));lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)}group.uv.push(uv[j*2]/(div*columns),uv[j*2+1]/div)}group.idx.push(group.remap.get(j))}
   }for(const {remap,...g} of groups.values())result.push(g);
  }
  const span=Math.max(...hi.map((v,k)=>v-lo[k])),center=hi.map((v,k)=>(v+lo[k])/2);check(Number.isFinite(span)&&span>0,'degenerate geometry');for(const p of result)for(let i=0;i<p.pos.length;i++)p.pos[i]=(p.pos[i]-center[i%3])/span;
  return {model:{id,parts:result},meta:{uvColumns:columns,uvDivisor:div,triangles,parts:result.length,mixedPieceTriangles:mixed,unclassifiedTriangles:unclassified,normalization:{center,maxExtent:span}}}
 }
 // Capture one explicitly selected native raster layer, never the composite.
 // Active masks require an independently verified renderer and are rejected.
 function selectedRaster(surface){
  check(surface&&Array.isArray(surface.layers)&&Number.isInteger(surface.selected)&&surface.selected>=0&&surface.selected<surface.layers.length,'Select an existing raster layer');
  const l=surface.layers[surface.selected],c=l?.canvas;check(c&&Number.isInteger(c.width)&&c.width===c.height&&c.width>0&&c.width<=4096,'Unsupported source raster dimensions');
  check(l.visible===true&&Number.isFinite(l.opacity)&&l.opacity>0&&l.opacity<=100,'Selected source layer must be visible with positive opacity');
  check(!l.mask||l.bypass===true,'Active layer mask unsupported; use composed color or bypass the mask explicitly');
  return {canvas:c,meta:{name:String(l.name||'Layer').slice(0,96),opacity:l.opacity,maskBypassed:!!l.mask&&l.bypass===true,sourceSize:c.width,selectedIndex:surface.selected}}
 }
 // Structured transfer is deliberately bounded: at most three native layers
 // and three 4096 canvases (192 MiB of new raw native pixel storage).
 const blends=['source-over','multiply','screen','overlay','soft-light','difference'],toneLimits={h:[-180,180],s:[0,250],b:[0,200],c:[0,200]};
 function layerProperties(l){
  const blend=l.blend??'source-over';check(blends.includes(blend),'Unsupported blend mode');
  const tone={};if(l.tone!==undefined&&l.tone!==null){check(typeof l.tone==='object'&&!Array.isArray(l.tone),'Invalid tone properties');for(const [key,value] of Object.entries(l.tone)){check(Object.hasOwn(toneLimits,key)&&Number.isInteger(value)&&value>=toneLimits[key][0]&&value<=toneLimits[key][1],'Invalid tone parameter');tone[key]=value}}
  return {blend,tone}
 }
 const scalarKinds={Roughness:'roughness',Metallic:'metallic',AO:'ao',Height:'height'},mapKinds={...scalarKinds,Normal:'workshopNormal'};
 function materialProperties(mat,ids=false){
  if(mat==null)return null;
  check(typeof mat==='object'&&!Array.isArray(mat)&&typeof mat.enabled==='boolean'&&typeof mat.clip==='boolean'&&Array.isArray(mat.levels)&&mat.levels.length===5&&mat.levels.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&mat.maps&&typeof mat.maps==='object'&&!Array.isArray(mat.maps),'Invalid PBR properties');
  check(!mat.enabled||mat.clip,'PBR must be clipped to layer color for safe transfer');
  const maps={};
  for(const [key,v] of Object.entries(mat.maps)){
   check(Object.hasOwn(mapKinds,key),'Unsupported PBR map: '+key);
   if(ids)check(typeof v==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(v),'Invalid PBR channel ID');
   else check(v&&v.width===1024&&v.height===1024,'Invalid native PBR map dimensions');
   maps[key]=v
  }
  return {enabled:mat.enabled,clip:mat.clip,levels:[...mat.levels],maps}
 }
 function channelIds(manifest){
  check(Array.isArray(manifest)&&manifest.length>=1&&manifest.length<=3&&manifest.length+manifest.filter(x=>x.maskId).length<=3,'Structured manifest budget');
  const mats=manifest.map(x=>materialProperties(x.material,true));check(mats.reduce((n,v)=>n+Object.keys(v?.maps||{}).length,0)<=6,'PBR map budget');
  return manifest.flatMap((x,i)=>[x.id,...(x.maskId?[x.maskId]:[]),...Object.values(mats[i]?.maps||{})])
 }
 function scalarMapPayload(p,target,kind){
  check(p?.kind===kind&&p.data instanceof Uint8Array&&p.data.length===p.width*p.height*4,'Wrong PBR channel');
  for(let i=0;i<p.coverage.length;i++)if(p.coverage[i]){const j=i*4;check(p.data[j]===p.data[j+1]&&p.data[j]===p.data[j+2]&&p.data[j+3]===255,'Invalid scalar PBR output')}
  const result=layerPayload({...p,kind:'baseColor'},target,true);
  for(let i=0;i<result.pixels.length;i+=4)if(!result.pixels[i+3])result.pixels.fill(255,i,i+4);
  return result.pixels
 }
 // Native Normal application is deliberately more restricted than export.
 function nativeIdentityPlan(source,target,p){
  const s=source?.model,t=target?.model,c=source?.meta?.uvColumns;
  check(s&&t&&s.id===t.id&&[1,2].includes(c)&&c===target.meta?.uvColumns,'Native Normal requires the same asset and UV columns');
  check(Array.isArray(s.parts)&&Array.isArray(t.parts)&&s.parts.length===t.parts.length&&s.parts.length<=512,'Native Normal geometry mismatch');
  const by=new Map(s.parts.map(x=>[x.id,x]));
  for(const part of t.parts){const other=by.get(part.id);check(other&&part.role===other.role&&['pos','nrm','uv','idx'].every(k=>Array.isArray(part[k])&&Array.isArray(other[k])&&part[k].length===other[k].length&&part[k].every((v,i)=>v===other[k][i])),'Native Normal geometry mismatch')}
  check(p?.format==='workshop-reprojection'&&p.version===1&&p.sourceId===s.id&&p.targetId===t.id&&Array.isArray(p.pairs)&&p.pairs.length>0&&p.pairs.length<=512&&Array.isArray(p.exclusions)&&p.exclusions.length<=128,'Native Normal requires an explicit identity plan');
  const seen=new Set(),vector=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  for(const e of p.pairs){const q=e.settings;check(by.has(e.targetPart)&&e.sourcePart===e.targetPart&&(!e.sourceParts||vector(e.sourceParts,[e.sourcePart]))&&!seen.has(e.targetPart)&&e.confirmed===true&&typeof e.evidence==='string'&&e.evidence.trim().length>0&&e.evidence.length<=512&&(by.get(e.targetPart).role!=='unknown'||e.crossRoleConfirmed===true)&&!e.region&&q?.scale===1&&vector(q.translation,[0,0,0])&&vector(q.rotation,[0,0,0])&&vector(q.uvScale,[1,1])&&vector(q.uvOffset,[0,0]),'Native Normal requires an explicit identity plan');seen.add(e.targetPart)}
  for(const e of p.exclusions){const b=e.bounds;check(by.has(e.targetPart)&&Array.isArray(b)&&b.length===4&&b.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&b[0]<b[2]&&b[1]<b[3],'Invalid native exclusion')}
  return true
 }
 // Read-only diagnostics for an experimental cross-model bake. Never authorizes native writeback.
 function nativeNormalAudit(outputs,manifest,target,source,plan){
  const ids=channelIds(manifest),columns=target?.meta?.uvColumns;
  check([1,2].includes(columns)&&[1,2].includes(source?.meta?.uvColumns),'Invalid audit UV columns');
  check(Array.isArray(outputs)&&outputs.length===ids.length&&new Set(ids).size===ids.length&&new Set(outputs.map(o=>o?.id)).size===ids.length,'Invalid audit channel set');
  const byId=new Map(outputs.map(o=>[o.id,o])),first=byId.get(ids[0]),h=first?.height,w=first?.width;
  check(Number.isInteger(h)&&h>=1&&h<=1024&&w===h*columns,'Invalid audit dimensions');
  const n=w*h;
  for(const id of ids){const o=byId.get(id);check(o&&o.targetId===target.model.id&&o.width===w&&o.height===h&&o.data instanceof Uint8Array&&o.data.length===n*4&&o.coverage instanceof Uint8Array&&o.coverage.length===n&&o.coverage.every(v=>v===0||v===1),'Invalid audit buffers')}
  let identity=false,identityReason=null;try{identity=nativeIdentityPlan(source,target,plan)}catch(e){identityReason=e.message}
  const maps=[];
  for(const layer of manifest){const id=layer.material?.maps?.Normal;if(!id)continue;
   const o=byId.get(id),color=byId.get(layer.id),m=o.metadata;
   const metadataValid=o.kind==='workshopNormal'&&m?.convention==='workshop-cotangent-v1'&&m.experimental===true&&m.sourceColumns===source.meta.uvColumns&&m.targetColumns===columns;
   let accepted=0,missing=0,extra=0,invalid=0,sharedConflicts=0;
   for(let i=0;i<n;i++){const c=color.coverage[i],v=o.coverage[i],j=i*4;accepted+=v;missing+=c&&!v?1:0;extra+=v&&!c?1:0;if(v&&(o.data[j+3]!==255||o.data[j+2]<153))invalid++}
   if(columns===2)for(let y=0;y<h;y++)for(let x=0;x<h;x++){const a=y*w+x,b=a+h,va=o.coverage[a],vb=o.coverage[b];if(va!==vb||(va&&[0,1,2,3].some(k=>o.data[a*4+k]!==o.data[b*4+k])))sharedConflicts++}
   maps.push({id,metadataValid,accepted,missing,extra,invalid,sharedConflicts,hasHeight:!!layer.material.maps.Height,strength:layer.material.levels[3]})
  }
  return {identity,identityReason,maps,coefficientChecksPassed:maps.length>0&&maps.every(m=>m.metadataValid&&m.accepted>0&&!m.missing&&!m.extra&&!m.invalid&&!m.sharedConflicts),nativeCrossModelAuthorized:false,warning:'Read-only coefficient audit; no lighting equivalence, plan provenance or native writeback authorization.'}
 }
 function normalMapPayload(p,target,source){
  const c=target.meta.uvColumns;
  check(p?.kind==='workshopNormal'&&p.metadata?.convention==='workshop-cotangent-v1'&&p.metadata.experimental===true&&p.metadata.sourceColumns===source.meta.uvColumns&&p.metadata.targetColumns===c,'Invalid native Normal metadata');
  check(p.data instanceof Uint8Array&&p.data.length===p.width*p.height*4,'Invalid native Normal data');
  for(let i=0;i<p.coverage.length;i++)if(p.coverage[i]){const j=i*4;check(p.data[j+3]===255&&p.data[j+2]>=153,'Invalid native Normal coefficient')}
  const result=layerPayload({...p,kind:'baseColor'},target,true);
  for(let i=0;i<result.pixels.length;i+=4)if(!result.pixels[i+3])result.pixels.set([128,128,255,255],i);
  return result.pixels
 }
 function stackSources(surface,selectedOnly,rangeCount=null){
  check(surface&&Array.isArray(surface.layers)&&surface.layers.length&&Number.isInteger(surface.selected)&&surface.selected>=0&&surface.selected<surface.layers.length,'Select a raster surface');
  check(rangeCount===null||(!selectedOnly&&Number.isInteger(rangeCount)&&rangeCount>=1&&rangeCount<=3&&surface.selected+rangeCount<=surface.layers.length),'Selected layer range must contain 1–3 existing layers in stack order');
  const entries=selectedOnly?[surface.layers[surface.selected]]:rangeCount===null?surface.layers:surface.layers.slice(surface.selected,surface.selected+rangeCount);
  check(entries.length<=3&&entries.length+entries.filter(l=>l.mask).length<=3,'Structured transfer supports up to three layers and three native canvases');
  const captured=entries.map((l,i)=>{
   const c=l.canvas,m=l.mask;
   check(c&&Number.isInteger(c.width)&&c.width===c.height&&c.width>0&&c.width<=4096&&(!m||m.width===c.width&&m.height===c.height),'Invalid layer or mask dimensions');
   check(typeof l.visible==='boolean'&&Number.isFinite(l.opacity)&&l.opacity>=0&&l.opacity<=100,'Invalid layer properties');
   const properties=layerProperties(l),mat=materialProperties(l.mat),material=mat?{...mat,maps:Object.fromEntries(Object.keys(mat.maps).map(k=>[k,'pbr'+i+'-'+k]))}:null;
   return {canvas:c,mask:m||null,maps:mat?.maps||{},meta:{id:i?'layer'+i:'base',maskId:m?'mask'+i:null,name:String(l.name||'Layer').slice(0,96),opacity:l.opacity,visible:l.visible,inverted:!!l.inverted,bypass:!!l.bypass,...properties,...(material?{material}:{})}}
  });channelIds(captured.map(x=>x.meta));return captured
 }
 // Partition a native stack into contiguous explicit capture ranges. The
 // native canvas and map budgets remain unchanged; no silent layer omission.
 function planRanges(surface){
  check(surface&&Array.isArray(surface.layers)&&surface.layers.length>=1&&surface.layers.length<=8,'Select a raster surface');
  const batches=[];let start=0;
  while(start<surface.layers.length){
   let count=0,canvases=0,maps=0;
   for(let i=start;i<surface.layers.length;i++){
    // Validate even hidden/disabled layer properties using the actual capture gate.
    const entry=stackSources({...surface,selected:i},true)[0],c=1+(entry.mask?1:0),m=Object.keys(entry.maps).length;
    if(count&&(count+1>3||canvases+c>3||maps+m>6))break;
    count++;canvases+=c;maps+=m
   }
   check(count>0,'No admissible layer range');
   batches.push({start,count,canvases,maps,nativeBytes:canvases*4096*4096*4+maps*1024*1024*4});
   start+=count
  }
  return {layers:surface.layers.length,batches}
 }
 // One queue owns immutable-by-convention captured maps, not live canvases.
 // Only an explicit successful append consumes the current entry.
 function batchQueue(plan,snapshots){
  check(plan&&Number.isInteger(plan.layers)&&plan.layers>=1&&plan.layers<=8&&Array.isArray(plan.batches)&&Array.isArray(snapshots)&&snapshots.length===plan.batches.length&&snapshots.length>0,'Queue plan');
  let total=0,bytes=0;const items=snapshots.slice(),first=items[0];
  for(let i=0;i<items.length;i++){
   const p=plan.batches[i],v=items[i];check(p.start===total&&Number.isInteger(p.count)&&p.count>0&&v?.model===first.model&&v.meta.uvColumns===first.meta.uvColumns&&v.textureMode==='structured'&&v.layerManifest.length===p.count,'Queue range mismatch');
   const ids=channelIds(v.layerManifest),maps=[v.texture,...v.channels];check(ids.length===maps.length,'Queue channel mismatch');
   for(const m of maps){check(m.data instanceof Uint8Array&&Number.isInteger(m.width)&&Number.isInteger(m.height)&&m.width>=1&&m.height>=1&&m.width<=512&&m.height<=512&&m.data.length===m.width*m.height*4,'Queue map buffers');bytes+=m.data.byteLength}
   total+=p.count
  }
  check(total===plan.layers&&bytes<=32*1024*1024,'Queue capture budget');
  let cursor=0,applied=0,binding=null,cancelled=false;
  function current(){return !cancelled&&cursor<items.length?items[cursor]:null}
  function bind(b,free,totalFree){check(current()&&!binding&&b&&Number.isInteger(free)&&Number.isInteger(totalFree)&&free>=total&&totalFree>=total,'Queue target capacity or binding');binding=b}
  function verify(v,b){check(current()&&current()===v&&binding&&b===binding,'Queue batch or target changed');return true}
  function advance(v,b,next,count){
   verify(v,b);check(count===v.layerManifest.length&&next&&next.i===b.i&&next.asset===b.asset&&next.ticket===b.ticket,'Queue commit mismatch');
   items[cursor]=null;cursor++;applied+=count;binding=next;return current()
  }
  function cancel(){cancelled=true;items.fill(null);binding=null}
  return {current,bind,verify,advance,cancel,status:()=>({index:cursor,totalBatches:items.length,applied,layers:total,bytes,bound:!!binding,done:!cancelled&&cursor===items.length,cancelled})}
 }
 // Fold scalar concealment directly to the native square alpha map.
 // Replaces full-width RGBA intermediate while keeping exact shared-UV
 // comparison of accepted alpha (uncovered or alpha=0 is transparent).
 function maskPayload(p,target){
  const columns=target?.meta?.uvColumns;
  check(columns===1||columns===2,'Unsupported native UV columns');
  check(p?.kind==='mask'&&p.targetId===target.model.id,'Wrong mask channel');
  const {width:w,height:h,data,coverage}=p,n=w*h;
  check(Number.isInteger(h)&&h>=1&&h<=1024&&w===h*columns,'Native layer resolution must match UV columns, at most 1024 per column');
  check(data instanceof Uint8Array&&data.length===n*4&&coverage instanceof Uint8Array&&coverage.length===n,'Invalid layer buffers');
  for(let i=0;i<n;i++){const v=coverage[i],j=i*4;check(v===0||v===1,'Invalid coverage');if(v)check(data[j]===data[j+1]&&data[j]===data[j+2]&&data[j+3]===255,'Invalid scalar mask')}
  const pixels=new Uint8ClampedArray(h*h*4);let conflicts=0;
  for(let y=0;y<h;y++)for(let x=0;x<h;x++){const a=y*w+x,b=a+h,va=coverage[a]?data[a*4]:0,vb=columns===2&&coverage[b]?data[b*4]:0;if(columns===2&&va!==vb)conflicts++;else pixels[(y*h+x)*4+3]=va}
  check(conflicts===0,'Shared UV conflict: '+conflicts+' texels differ between columns; export PNG instead');return pixels
 }
 function batchPayload(outputs,manifest,target,source=null,plan=null){
  if(manifest?.some(x=>x.material?.maps?.Normal))nativeIdentityPlan(source,target,plan);
  const expected=channelIds(manifest);check(new Set(expected).size===expected.length&&Array.isArray(outputs)&&outputs.length===expected.length&&new Set(outputs.map(x=>x?.id)).size===outputs.length,'Structured channel count');
  const byId=new Map(outputs.map(x=>[x.id,x])),first=byId.get(expected[0]);check(first,'Missing layer channel');check([1,2].includes(target?.meta?.uvColumns)&&Number.isInteger(first.height)&&first.height>=1&&first.height<=1024&&first.width===first.height*target.meta.uvColumns,'Structured dimensions');
  for(const id of expected){const p=byId.get(id);check(p&&p.width===first.width&&p.height===first.height&&p.coverage instanceof Uint8Array&&first.coverage instanceof Uint8Array&&p.coverage.length===first.coverage.length&&p.coverage.every((v,i)=>v===first.coverage[i]),'Layer geometry coverage mismatch')}
  return manifest.map(x=>{
   const color=byId.get(x.id);check(color?.kind==='baseColor','Wrong layer color channel');
   const result=layerPayload(color,target);
   let mask=null;
   if(x.maskId){
    mask=maskPayload(byId.get(x.maskId),target);
   }
   const material=materialProperties(x.material,true),materialMaps={};if(material)for(const [key,id] of Object.entries(material.maps))materialMaps[key]=key==='Normal'?normalMapPayload(byId.get(id),target,source):scalarMapPayload(byId.get(id),target,scalarKinds[key]);
   return {...result,mask,materialMaps,meta:{...x,...layerProperties(x),...(material?{material}:{})}}
  })
 }
 function bundleObject(source,target){check(source?.model&&target?.model&&source.texture,'capture both models');const b={source:source.model,target:target.model,texture:source.texture,meta:{source:source.meta,target:target.meta,textureMode:source.textureMode||'original',...(source.textureMode==='layer'?{sourceLayer:source.layerMeta}:{}),...(source.textureMode==='structured'?{layerManifest:source.layerManifest}:{}),warnings:['Selected raster mode is flattened; structured mode retains validated layer and scalar material properties','Two-column native apply requires exact identical accepted RGBA overlays; otherwise export PNG','Independent bounds normalization; unknown roles; explicit review','Local game-derived data: do not redistribute']}};if(source.textureMode==='structured')b.channels=source.channels.map(c=>c.kind==='workshopNormal'?{...c,sourceColumns:source.meta.uvColumns,targetColumns:target.meta.uvColumns}:c);return b}
 function bundle(source,target){const b=bundleObject(source,target),t=b.texture;check(Number.isInteger(t.width)&&Number.isInteger(t.height)&&t.width>0&&t.height>0&&t.width<=512&&t.height<=512&&typeof t.base64==='string'&&t.base64.length===4*Math.ceil(t.width*t.height*4/3),'source texture');const json=JSON.stringify(b);check(json.length<=LIMIT,'bundle size');return json}
 // The stored snapshot remains owned by the parent. Transfer only fresh,
 // tightly sized copies of its binary maps; reopening never detaches it.
 function binaryBundle(source,target){
  const b=bundleObject(source,target),channels=b.channels||[];
  check(Array.isArray(channels)&&channels.length<=8,'binary channel count');
  let bytes=0,encoded=0;const buffers=[];
  const header=c=>{check(c&&Number.isInteger(c.width)&&Number.isInteger(c.height)&&c.width>=1&&c.height>=1&&c.width<=512&&c.height<=512&&c.data instanceof Uint8Array&&c.data.length===c.width*c.height*4,'binary texture dimensions');bytes+=c.data.byteLength;encoded+=4*Math.ceil(c.data.byteLength/3);const {data,...meta}=c;return meta};
  const texture=header(b.texture),maps=channels.map(header);
  const meta={...b,texture,...(b.channels?{channels:maps}:{})},json=JSON.stringify(meta);
  // Reserve the former Base64 payload size (including its field overhead)
  // so the new path does not relax the legacy 32 MiB admission.
  check(json.length+encoded+12*(1+maps.length)<=LIMIT,'bundle size');
  const copy=(c,h)=>{const data=c.data.slice();buffers.push(data.buffer);return {...h,data}};
  return {bundle:{...meta,texture:copy(b.texture,texture),...(b.channels?{channels:channels.map((c,i)=>copy(c,maps[i]))}:{})},buffers,bytes,legacyMapBytes:encoded}
 }
 // Native Paint stores one repeated square texture. Two columns can be
 // represented only when their complete accepted RGBA overlays are identical.
 // Coverage holes and padding are transparent; never infer missing pixels.
 function layerPayload(p,target,allowEmpty=false){
  const columns=target?.meta?.uvColumns;
  check(columns===1||columns===2,'Unsupported native UV columns');
  check(p?.targetId===target.model.id&&p.kind==='baseColor','Wrong target or channel');
  const {width:w,height:h,data,coverage}=p;check(Number.isInteger(h)&&h>=1&&h<=1024&&w===h*columns,'Native layer resolution must match UV columns, at most 1024 per column');
  const n=w*h;check(data instanceof Uint8Array&&data.length===n*4&&coverage instanceof Uint8Array&&coverage.length===n,'Invalid layer buffers');
  for(const v of coverage)check(v===0||v===1,'Invalid coverage');
  const pixels=new Uint8ClampedArray(h*h*4);let accepted=0,visible=0,conflicts=0;
  for(let y=0;y<h;y++)for(let x=0;x<h;x++){
   const a=y*w+x,b=a+h,j=(y*h+x)*4,va=coverage[a]===1&&data[a*4+3]!==0,vb=columns===2&&coverage[b]===1&&data[b*4+3]!==0;
   accepted+=coverage[a]+(columns===2?coverage[b]:0);
   if(columns===2&&(va!==vb||(va&&[0,1,2,3].some(k=>data[a*4+k]!==data[b*4+k])))){conflicts++;continue}
   if(va){visible++;pixels.set(data.subarray(a*4,a*4+4),j)}
  }
  check(conflicts===0,'Shared UV conflict: '+conflicts+' texels differ between columns; export PNG instead');
  check(allowEmpty||visible>0,'No visible accepted pixels');return {width:h,height:h,pixels,accepted,visible,columns,targetId:p.targetId}
 }
 return {model,bundle,binaryBundle,layerPayload,maskPayload,planRanges,batchQueue,selectedRaster,stackSources,batchPayload,layerProperties,materialProperties,channelIds,scalarKinds,mapKinds,nativeIdentityPlan,nativeNormalAudit}
}
const TransferSnapshot104=createTransferSnapshot104();
if(typeof module!=='undefined')module.exports=TransferSnapshot104;
