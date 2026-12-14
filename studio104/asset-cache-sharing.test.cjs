'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const A=new Function(fs.readFileSync(__dirname+'/asset-cache.js','utf8')+'\nreturn {createVerifiedReads104,estimateAssetFootprint104,createGeometryView104,createWeakSnapshotCache104,createDecodedPartCache104}')();
async function run(){
 let checks=0;
 const equal=(a,b,m)=>{assert.equal(a,b,m);checks++};
 const ok=(a,m)=>{assert.ok(a,m);checks++};
 const row=(id,hash,bytes)=>({id,hash,bytes});
 const file=(id,bytes)=>({name:id,size:bytes});
 const shape={
  id:'geo-shared',
  parts:[{pos:'p'.repeat(128),nrm:'n'.repeat(64),uv:'u'.repeat(32),idx:'i'.repeat(64),pid:'v'.repeat(16),camo:true}],
  pieces:[{z:0,c:[1,2,3],e:[4,5,6],ln:[1,2],tw:1},{z:1,c:[7,8,9],e:[2,3,4],ln:[0],tw:0}],
  edge:'edge.png'
 };
 const json=JSON.stringify(shape),bytes=Buffer.byteLength(json),hash='a'.repeat(64);
 let reads=0;
 const cache=A.createVerifiedReads104(async()=>{reads++;return JSON.parse(json)},undefined,{maxEntries:4,maxBytes:1024*1024,maxEstimatedBytes:1024*1024});
 const r=row(shape.id,hash,bytes),f=file(shape.id,bytes);
 const shared1=await cache.getShared(r,f),shared2=await cache.getShared(r,f);
 equal(reads,1,'one verified source parse');
 equal(shared1,shared2,'shared cache returns stable reference');
 ok(Object.isFrozen(shared1),'root frozen');
 ok(Object.isFrozen(shared1.parts),'parts array frozen');
 ok(Object.isFrozen(shared1.parts[0]),'part records frozen');
 ok(Object.isFrozen(shared1.pieces[0]),'shared piece record frozen');
 ok(Object.isFrozen(shared1.pieces[0].c),'nested piece vectors frozen');
 assert.throws(()=>{shared1.parts[0].pos='mutated'},TypeError);checks++;
 const viewA=A.createGeometryView104(shared1),viewB=A.createGeometryView104(shared2);
 equal(viewA.parts,viewB.parts,'large raw geometry parts are shared');
 equal(viewA.pieces[0].c,viewB.pieces[0].c,'immutable nested piece vectors are shared');
 ok(viewA.pieces[0]!==viewB.pieces[0],'mutable piece records are per-model');
 viewA.pieces[0].z=3;viewA.pieces[0].ln=[1];
 equal(viewB.pieces[0].z,0,'zone mutation does not leak to another model');
 equal(viewB.pieces[0].ln.join(','),'1,2','link mutation does not leak to another model');
 assert.throws(()=>{viewA.pieces[0].c[0]=99},TypeError);checks++;
 const ordinary=await cache.get(r,f);
 ok(ordinary!==shared1,'ordinary read returns a private copy');
 ok(!Object.isFrozen(ordinary),'ordinary read remains mutable');
 ordinary.parts[0].pos='private';equal(shared1.parts[0].pos,'p'.repeat(128),'private edit cannot mutate shared payload');
 const metrics=cache.stats();
 ok(metrics.estimatedBytes>0,'estimated retained footprint is recorded');
 ok(metrics.estimatedBytes<=metrics.maxEstimatedBytes,'estimated cache footprint under cap');
 ok(metrics.peakEstimatedBytes>=metrics.estimatedBytes,'estimated high-water is monotonic');
 equal(metrics.sharedHits,1,'shared hit accounted');
 equal(metrics.sourceBytes,bytes,'source bytes tracked separately');

 const weight=A.estimateAssetFootprint104({a:'abcd',b:[1,2,3],c:true});
 ok(weight>24,'graph estimator counts object, string, array and primitive overhead');
 const budget=A.createVerifiedReads104(async request=>({payload:request.id==='oversize'?'x'.repeat(600):'x'.repeat(200)}),undefined,{maxEntries:4,maxBytes:100000,maxEstimatedBytes:530});
 const first=row('first','b'.repeat(64),10),second=row('second','c'.repeat(64),10),oversize=row('oversize','d'.repeat(64),10);
 const smallFile=id=>file(id,10);
 await budget.getShared(first,smallFile('first'));
 const firstStats=budget.stats();ok(firstStats.estimatedBytes<=530,'first estimated item admitted');
 await budget.getShared(second,smallFile('second'));
 const secondStats=budget.stats();ok(secondStats.estimatedBytes<=530,'second item fits by evicting older entry');
 equal(secondStats.evictions,1,'estimated budget evicts least-recently-used item');
 await budget.getShared(oversize,smallFile('oversize'));
 equal(budget.stats().bypasses,1,'oversized estimated object bypasses cache');
 ok(budget.stats().estimatedBytes<=530,'oversized bypass does not violate estimated cap');
 const sharedSub={x:'v'.repeat(30)},graph={left:sharedSub,right:sharedSub};
 const once=A.estimateAssetFootprint104(graph);
 const twice=A.estimateAssetFootprint104({left:sharedSub,right:{x:'v'.repeat(30)}});
 ok(once<twice,'graph estimator counts repeated references once');

 // Imported records are frozen in place and shared by identity; replacement invalidates the old entry.
 const snapshots=A.createWeakSnapshotCache104();
 const imported={parts:[{uv:'uv-1'}],pieces:[{z:0}]};
 const snapA=snapshots.get(imported),snapA2=snapshots.get(imported);
 equal(snapA,imported,'import snapshot does not create a second deep copy');
 equal(snapA,snapA2,'same imported record reuses one frozen reference');
 ok(Object.isFrozen(imported)&&Object.isFrozen(imported.parts[0]),'import record is deeply frozen');
 assert.throws(()=>{imported.parts[0].uv='uv-2'},TypeError);checks++;
 ok(snapshots.invalidate(imported),'import replacement invalidates old snapshot');
 const replacement={parts:[{uv:'uv-2'}],pieces:[{z:0}]};
 const snapB=snapshots.get(replacement);
 equal(snapB,replacement,'replacement record is frozen in place');
 ok(snapB!==snapA,'replacement gets a new snapshot identity');
 equal(snapshots.get(replacement),snapB,'replacement snapshot is reused');
 const nextReplacement={parts:[{uv:'uv-3'}],pieces:[]};
 const snapC=snapshots.get(nextReplacement);
 ok(snapC!==snapB,'another replacement gets another identity');
 equal(snapshots.stats().created,3,'snapshot creations counted');
 equal(snapshots.stats().hits,2,'snapshot hits counted');
 equal(snapshots.stats().invalidations,1,'snapshot invalidations counted');

 // Static UV/index/piece arrays are shared; mutable position/normal arrays remain per model.
 let privateDecodeCount=0;
 const decodeCache=A.createDecodedPartCache104((descriptor,mutable)=>({
  uv:new Uint16Array([descriptor.uv==='uv-a'?1:2,2,3,4]),
  idx:new Uint16Array([0,1,2]),
  pid:new Uint8Array([0,0,0]),
  camo:true,scale:1,nTri:1
 }),descriptor=>{
  privateDecodeCount++;
  return {pos:new Float32Array(descriptor.positionValues),nrm:new Int8Array([1,2,3]),vertexCount:3};
 });
 const descriptor={uv:'uv-a',idx:'idx-a',pid:'pid-a',camo:true,scale:1,positionValues:[1,2,3]};
 const partA=decodeCache.get(descriptor),partB=decodeCache.get(descriptor);
 equal(decodeCache.stats().sharedDecodes,1,'static arrays decoded once for one source descriptor');
 equal(privateDecodeCount,2,'mutable arrays decoded for each model');
 equal(partA.uv,partB.uv,'UV typed array reused');
 equal(partA.idx,partB.idx,'index typed array reused');
 equal(partA.pid,partB.pid,'piece-ID typed array reused');
 ok(partA.pos!==partB.pos&&partA.nrm!==partB.nrm,'position and normal arrays remain private');
 partA.pos[0]=99;equal(partB.pos[0],1,'position edits do not leak across models');
 descriptor.uv='uv-b';
 const partC=decodeCache.get(descriptor);
 ok(partC.uv!==partB.uv,'changed static source gets a new cached UV array');
 equal(partC.uv[0],2,'replacement UV content decoded');
 equal(decodeCache.stats().sharedDecodes,2,'static re-decode counted after source change');
 equal(decodeCache.stats().sharedHits,1,'shared cache hit counted');
 equal(decodeCache.stats().views,3,'decoded geometry views counted');

 console.log('PASS '+checks+' immutable geometry sharing and estimated-budget assertions');
}
run().catch(error=>{console.error(error);process.exitCode=1});
