'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const A=new Function(fs.readFileSync(__dirname+'/asset-cache.js','utf8')+'\nreturn {createVerifiedReads104,estimateAssetFootprint104,createGeometryView104,createImportedShapeSnapshot104}')();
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

 const snapshotShape={parts:[{pos:'raw geometry',uv:'uv payload'}],pieces:[{c:[1,2,3],e:[4,5,6],z:0,ln:[1]}],edge:'edge.png',d:'large texture payload'};
 const snapshot=A.createImportedShapeSnapshot104();
 const snapshot1=snapshot(snapshotShape),snapshot2=snapshot(snapshotShape);
 equal(snapshot1,snapshot2,'same imported object reuses one immutable geometry snapshot');
 ok(Object.isFrozen(snapshot1)&&Object.isFrozen(snapshot1.parts[0])&&Object.isFrozen(snapshot1.pieces[0]),'imported snapshot is deeply frozen');
 ok(!Object.isFrozen(snapshotShape)&&!Object.isFrozen(snapshotShape.parts[0]),'source imported model remains untouched');
 ok(!Object.hasOwn(snapshot1,'d'),'snapshot excludes unrelated texture payload');
 snapshotShape.parts[0].pos='changed after snapshot';
 equal(snapshot(snapshotShape).parts[0].pos,'raw geometry','same identity remains a stable source snapshot');
 const replacement=snapshot({...snapshotShape,parts:[{pos:'replacement'}],pieces:[{c:[0,0,0],e:[1,1,1]}]});
 ok(replacement!==snapshot1,'replacement imported object receives a new snapshot');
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

 // The importedModels snapshot store has its own entry and estimated-byte cap.
 const importedCache=A.createImportedShapeSnapshot104({maxEntries:2,maxEstimatedBytes:100000});
 const sourceA={parts:[{pos:'a'.repeat(40)}],pieces:[{c:[1,2,3],z:0}],edge:'a.png',d:'texture A'};
 const sourceB={parts:[{pos:'b'.repeat(40)}],pieces:[{c:[4,5,6],z:0}],edge:'b.png',d:'texture B'};
 const sourceC={parts:[{pos:'c'.repeat(40)}],pieces:[{c:[7,8,9],z:0}],edge:'c.png',d:'texture C'};
 const snapA=importedCache(sourceA);importedCache(sourceB);equal(importedCache(sourceA),snapA,'snapshot hit is identity stable');
 importedCache(sourceC);
 equal(importedCache.stats().entries,2,'imported snapshots respect entry cap');
 equal(importedCache.stats().evictions,1,'least-recently-used imported snapshot evicted');
 equal(importedCache(sourceA),snapA,'recently touched A remains retained');
 const beforeB=importedCache.stats().misses;importedCache(sourceB);
 equal(importedCache.stats().misses,beforeB+1,'evicted source is rebuilt on demand');
 ok(importedCache.stats().estimatedBytes<=100000,'imported snapshot graph estimate remains under cap');
 ok(importedCache.stats().peakEstimatedBytes>=importedCache.stats().estimatedBytes,'imported snapshot high-water recorded');
 ok(!Object.hasOwn(snapA,'d'),'snapshot excludes unrelated texture payload');
 const importedPeak=importedCache.stats().peakEstimatedBytes;
 importedCache.clear();
 equal(importedCache.stats().entries,0,'explicit imported snapshot clear drops entries');
 equal(importedCache.stats().estimatedBytes,0,'explicit imported snapshot clear releases estimated budget');
 equal(importedCache.stats().peakEstimatedBytes,importedPeak,'clear preserves historical high-water');

 const tight=A.createImportedShapeSnapshot104({maxEntries:2,maxEstimatedBytes:100});
 const largeSource={parts:[{pos:'q'.repeat(500)}],pieces:[{c:[1,2,3]}]};
 const bypass1=tight(largeSource),bypass2=tight(largeSource);
 ok(bypass1!==bypass2,'oversized imported geometry is returned but not retained');
 equal(tight.stats().bypasses,2,'oversized snapshot bypass counter increments');
 equal(tight.stats().entries,0,'oversized snapshots do not pollute the cache');

 const typed={parts:[{pos:new Float32Array([0,1,2])}],pieces:[{c:new Float32Array([1,2,3])}]};
 assert.throws(()=>A.createImportedShapeSnapshot104()(typed),/serialized immutable/);checks++;
 const typedViewA=A.createGeometryView104(typed),typedViewB=A.createGeometryView104(typed);
 ok(typedViewA.parts!==typedViewB.parts,'mutable binary part graph is copied for each model');
 ok(typedViewA.parts[0].pos!==typedViewB.parts[0].pos,'typed-array buffers are never shared between model views');
 typedViewA.parts[0].pos[0]=77;
 equal(typedViewB.parts[0].pos[0],0,'typed-array edits cannot leak to another model');
 console.log('PASS '+checks+' immutable geometry sharing and estimated-budget assertions');
}
run().catch(error=>{console.error(error);process.exitCode=1});
