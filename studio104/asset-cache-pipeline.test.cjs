'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const A=new Function(fs.readFileSync(__dirname+'/asset-cache.js','utf8')+'\nreturn {createIdentityToken104,createLimiter104,createPending104,createGunLoader104}')();
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function run(){
 let checks=0;
 const ok=(condition,message)=>{assert.ok(condition,message);checks++};
 const equal=(a,b,message)=>{assert.equal(a,b,message);checks++};
 const aborts=async(p,message)=>{await assert.rejects(p,e=>e?.name==='AbortError',message);checks++};

 const token=A.createIdentityToken104('bridge'),bridgeA={},bridgeB={};
 equal(token(bridgeA),token(bridgeA),'same bridge object keeps stable token');
 ok(token(bridgeA)!==token(bridgeB),'replacement bridge receives different token');
 ok(token(bridgeA)!==token(null),'bridge differs from HTTP source');

 const remote=A.createPending104();
 const slowA=defer();let readsA=0,readsB=0;
 const pA=remote.get(JSON.stringify([token(bridgeA),'shared-model']),()=>{readsA++;return slowA.promise});
 const pB=remote.get(JSON.stringify([token(bridgeB),'shared-model']),async()=>{readsB++;return {origin:'bridge-B'}});
 equal((await pB).origin,'bridge-B','bridge B never joins bridge A');
 slowA.resolve({origin:'bridge-A'});
 equal((await pA).origin,'bridge-A','bridge A consumer gets only A');
 equal(readsA,1,'one A request');equal(readsB,1,'one B request');equal(remote.size(),0,'pending requests released');

 const shared=defer();let sharedReads=0;const sameKey=JSON.stringify([token(bridgeA),'shared-geometry']);
 const cancelOne=new AbortController();
 const one=remote.get(sameKey,()=>{sharedReads++;return shared.promise},{signal:cancelOne.signal});
 const two=remote.get(sameKey,()=>{sharedReads++;return shared.promise});
 await tick();equal(sharedReads,1,'same source remains single-flight');
 cancelOne.abort();await aborts(one,'cancelled subscriber rejects');
 shared.resolve({parts:[1]});equal((await two).parts.length,1,'remaining subscriber receives shared result');
 equal(remote.size(),0,'settled request is cleaned up');

 const gate=A.createLimiter104(1),hold=defer();const blocking=gate.run(()=>hold.promise);await tick();
 const queuedRemote=A.createPending104(undefined,gate);const abortAll=new AbortController();let queuedReads=0;
 const queued=queuedRemote.get('queued-key',()=>{queuedReads++;return {ok:true}},{signal:abortAll.signal});
 await tick();equal(gate.stats().queued,1,'one remote request queued');
 abortAll.abort();await aborts(queued,'last subscriber cancels');equal(queuedRemote.size(),0,'abandoned single-flight entry removed');
 equal(gate.stats().queued,0,'cancelled queued request removed from limiter');
 const retry=queuedRemote.get('queued-key',()=>{queuedReads++;return {ok:true}});
 hold.resolve('release');await blocking;equal((await retry).ok,true,'same key can retry after cancellation');
 equal(queuedReads,1,'cancelled queued reader never executed');

 const scheduler=A.createLimiter104(2),work=Array.from({length:6},defer);let active=0,peak=0;
 const jobs=work.map((d,i)=>scheduler.run(async()=>{active++;peak=Math.max(peak,active);await d.promise;active--;return i}));
 await tick();equal(active,2,'only two jobs start');equal(scheduler.stats().queued,4,'four jobs wait');
 for(const d of work)d.resolve();const results=await Promise.all(jobs);
 equal(results.join(','),'0,1,2,3,4,5','jobs keep FIFO order');equal(peak,2,'observed active jobs respect limit');
 equal(scheduler.stats().peakActive,2,'high-water count is recorded');equal(scheduler.stats().active,0,'all permits returned');

 const serial=A.createLimiter104(1),block=defer();const blocker=serial.run(()=>block.promise);await tick();
 const controller=new AbortController();let invoked=false;
 const notStarted=serial.run(()=>{invoked=true;return true},{signal:controller.signal});await tick();
 equal(serial.stats().queued,1,'one task waiting before abort');controller.abort();await aborts(notStarted,'queued task abort');
 equal(serial.stats().queued,0,'cancelled task removed');equal(invoked,false,'cancelled task did not start');
 block.resolve('done');await blocker;

 const serial2=A.createLimiter104(1),holdOld=defer();const activeJob=serial2.run(()=>holdOld.promise);await tick();
 let slots=[{id:'old',name:'old',lazy:true}],committed=[];
 const load=A.createGunLoader104({
  slots:()=>slots,source:id=>[id,1],
  read:(id,key,options)=>serial2.run(()=>Promise.resolve({name:id}),options),
  shape:async()=>({parts:[1],pieces:[1]}),valid:(g,data)=>data?.name===g.name,
  commit:(g,data)=>{committed.push(data.name);Object.assign(g,data,{lazy:false})}
 });
 const oldLoad=load(0);await tick();equal(serial2.stats().queued,1,'old slot waits for capacity');
 slots[0]={id:'new',name:'new',lazy:true};const newLoad=load(0);
 await aborts(oldLoad,'replaced slot aborts old operation');await tick();equal(serial2.stats().queued,1,'only replacement remains queued');
 holdOld.resolve('release');await activeJob;equal(await newLoad,true,'replacement slot loads');
 equal(committed.join(','),'new','stale slot never commits');equal(slots[0].lazy,false,'new slot materialized');

 const runtime=fs.readFileSync(__dirname+'/asset-cache-runtime.js','utf8');
 ok(runtime.includes('createLimiter104(4)'),'runtime defines global load limit');
 ok(runtime.includes('createVerifiedReads104(read94Uncached104,copyAsset104,{gate:resourceLoadGate104})'),'local reads share global gate');
 ok(runtime.includes('createPending104(copyAsset104,resourceLoadGate104)'),'remote reads share global gate');
 ok(runtime.includes('bridgeIdentity104(bridge)'),'remote key uses exact bridge identity');
 ok(runtime.includes('{signal:requestSignal}'),'HTTP fetch accepts cancellation signal');
 console.log('PASS '+checks+' source-identity/concurrency/cancellation assertions');
}
run().catch(error=>{console.error(error);process.exitCode=1});
