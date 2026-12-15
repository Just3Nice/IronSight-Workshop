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
return result;
})().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
