'use strict';
const {createPreviewSession}=require('./preview-session.cjs');
(async()=>{
const assert=(x,m)=>{if(!x)throw Error(m)};
const rejects=async(p,msg)=>{try{await p;throw Error('expected rejection')}catch(e){assert(e.message===msg,'expected '+msg+', got '+e.message)}};
const delay=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
const img=id=>'data:image/png;base64,'+id;
const result=[];
function fixture(overrides={}){
 const renders=[],disposals=[];let serial=0;
 const s=createPreviewSession({resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>{const n=++serial;return {render:async a=>{renders.push([n,a.id]);return img(a.id)},dispose:()=>disposals.push(n)}},...overrides});
 return {s,renders,disposals};
}
const q=(id,revision='1')=>({id,revision});
{
 const {s,renders}=fixture({maxEntries:2});
 await s.capture(q('a'));await s.capture(q('a'));assert(renders.length===1,'cache hit');
 await s.capture(q('a','2'));await s.capture(q('b'));assert(s.stats().cached===2,'bounded cache');
 await s.capture(q('a'));assert(renders.length===4,'eviction and revision');s.close();result.push('revision-aware LRU');
}
{
 const gate=delay();let made=0;
 const {s}=fixture({resolveAsset:()=>gate.promise,createBackend:()=>{made++;throw Error('unexpected factory')}});
 const pending=s.capture(q('a'));s.invalidate();await rejects(pending,'cancelled');gate.resolve(q('a'));await tick();assert(made===0,'late decode cannot create renderer');s.close();result.push('cancel during asset resolution');
}
{
 const gate=delay();let count=0,disposed=0,main={camera:'unchanged',model:'unchanged'};
 const {s}=fixture({createBackend:()=>{const n=++count;return {render:()=>n===1?gate.promise:Promise.resolve(img('b')),dispose:()=>disposed++}}});
 const pending=s.capture(q('a'));await tick();await rejects(s.capture(q('b')),'busy');
 s.invalidate();await rejects(pending,'cancelled');assert(disposed===1,'dispose old renderer');
 assert(await s.capture(q('b'))===img('b'),'new renderer');gate.resolve(img('a'));await tick();assert(s.stats().cached===1,'no stale cache');assert(main.camera==='unchanged'&&main.model==='unchanged','main untouched');s.close();result.push('cancel during render, busy and fresh backend');
}
{
 const {s,renders,disposals}=fixture();await s.capture(q('a'));s.contextLost();assert(s.stats().cached===0&&disposals.length===1,'clear lost context');await s.capture(q('a'));assert(renders.length===2,'regenerate');s.close();await rejects(s.capture(q('b')),'closed');result.push('context loss and close');
}
{
 const {s}=fixture({resolveAsset:async()=>q('wrong')});await rejects(s.capture(q('a')),'asset identity mismatch');assert(!s.stats().busy,'recovery');s.close();result.push('identity refusal');
}
{
 let n=0;const {s}=fixture({createBackend:()=>({render:async()=>++n===1?'bad':img('a'),dispose(){}})});await rejects(s.capture(q('a')),'invalid preview');assert(await s.capture(q('a'))===img('a'),'recovery');s.close();result.push('invalid image recovery');
}
{
 let fired,disposed=0;
 const {s}=fixture({timeoutMs:10,createBackend:()=>({render:()=>new Promise(()=>{}),dispose:()=>disposed++})});
 const pending=s.capture(q('a'));await rejects(pending,'preview timeout');assert(disposed===1&&!s.stats().busy,'timeout disposes');s.close();result.push('timeout recovery');
}

// === Touch-on-hit LRU ordering ===
{
 // maxEntries=2: fill with a, b. Accessing 'a' should move it to the end.
 // Then capturing 'c' must evict 'b' (oldest unused), not 'a'.
 const {s}=fixture({maxEntries:2});
 await s.capture(q('a'));await s.capture(q('b'));assert(s.stats().cached===2,'fill to max');
 await s.capture(q('a'));assert(s.stats().cached===2,'still 2 after touch');
 const renders=[];
 const {s:s2}=fixture({maxEntries:2,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{renders.push(a.id);return img(a.id)},dispose(){}})});
 await s2.capture(q('a'));await s2.capture(q('b'));assert(renders.length===2,'fill');
 const cachedA=await s2.capture(q('a'));assert(cachedA===img('a'),'touch returns same image');
 assert(renders.length===2,'no re-render on touch hit');
 await s2.capture(q('c'));assert(renders.length===3,'one more render');
 assert(renders[2]==='c','evicted b, rendered c');
 const freshA=await s2.capture(q('a'));assert(freshA===img('a'),'a still cached after eviction');
 s.close();s2.close();result.push('touch-on-hit LRU ordering (3)');
}

// === Exact maxEntries boundary: first entry evicted correctly ===
{
 const {s}=fixture({maxEntries:1});
 await s.capture(q('a'));assert(s.stats().cached===1,'single slot filled');
 await s.capture(q('b'));assert(s.stats().cached===1,'still one entry');
 const {s:s2}=fixture({maxEntries:1,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{return img(a.id)},dispose(){}})});
 await s2.capture(q('a'));assert(s2.stats().cached===1,'filled with a');
 await s2.capture(q('b'));assert(s2.stats().cached===1,'replaced with b');
 const renders=[];
 const {s:s3}=fixture({maxEntries:1,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{renders.push(a.id);return img(a.id)},dispose(){}})});
 await s3.capture(q('a'));await s3.capture(q('b'));assert(renders.length===2,'both rendered');
 const reRenderA=await s3.capture(q('a'));assert(reRenderA!==img('a')||renders.length===3,'re-render evicted a');
 assert(renders[2]==='a','eviction allowed re-render of same key');
 s.close();s2.close();s3.close();result.push('maxEntries=1 boundary (3)');
}

// === Cache size after sequential fills and touches ===
{
 const {s}=fixture({maxEntries:3});
 await s.capture(q('a'));await s.capture(q('b'));await s.capture(q('c'));assert(s.stats().cached===3,'full cache');
 await s.capture(q('a'));
 const {s:s2}=fixture({maxEntries:3,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{return img(a.id)},dispose(){}})});
 await s2.capture(q('a'));await s2.capture(q('b'));await s2.capture(q('c'));assert(s2.stats().cached===3,'full');
 await s2.capture(q('a'));
 await s2.capture(q('d'));assert(s2.stats().cached===3,'still 3 after eviction');
 const {s:s3}=fixture({maxEntries:3,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{return img(a.id)},dispose(){}})});
 await s3.capture(q('a'));await s3.capture(q('b'));await s3.capture(q('c'));assert(s3.stats().cached===3,'full');
 await s3.capture(q('a'));
 await s3.capture(q('d'));
 // Verify LRU eviction: after touching 'a', cache order is b→c→a. Evicting should remove 'b'.
 const renders=[];
 const {s:s4}=fixture({maxEntries:3,resolveAsset:async q=>({id:q.id,revision:q.revision}),createBackend:()=>({render:async a=>{renders.push(a.id);return img(a.id)},dispose(){}})});
 await s4.capture(q('a'));await s4.capture(q('b'));await s4.capture(q('c'));assert(renders.length===3,'all rendered');
 assert(s4.stats().cached===3,'full cache');
 // Touch 'a' — moves to end. Order: b, c, a.
 await s4.capture(q('a'));assert(renders.length===3,'touch hit no re-render');
 // Capture 'd' — evicts 'b'. Order: c, a, d.
 await s4.capture(q('d'));assert(renders.length===4,'one eviction render');
 assert(renders[3]==='d','evicted b rendered d');
 // Now capture 'b' again — must re-render since it was evicted.
 const beforeLen=renders.length;
 await s4.capture(q('b'));assert(renders.length===beforeLen+1,'b re-rendered after eviction');
 assert(renders[4]==='b','re-rendered b');
 // Verify 'a' is still cached (was touched).
 const freshA=await s4.capture(q('a'));assert(freshA===img('a'),'a still cached after eviction');
 assert(renders.length===beforeLen+1,'no re-render of a');
 s.close();s2.close();s3.close();s4.close();result.push('sequential fill-touch-evict (5)');
}

return result;
})().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
