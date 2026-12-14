'use strict';
const fs=require('node:fs');
async function suite(A){
 let n=0;const eq=(a,b,m)=>{if(a!==b)throw Error(m+': '+a+' !== '+b);n++};const reject=async(p,m)=>{let yes=false;try{await p}catch{yes=true}eq(yes,true,m)};
 const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
 const row=(id,hash='a',bytes=3)=>({id,hash:hash.repeat(64),bytes}),file=(name,size=3)=>({name,size}),a=row('a'),f=file('a');
 let reads=0;const c=A.createVerifiedReads104(async(r,f)=>{reads++;return {id:r.id,parts:[{x:f.name}]}},undefined,{maxEntries:2,maxBytes:6});
 const [x,y]=await Promise.all([c.get(a,f),c.get(a,f)]);eq(reads,1,'concurrent hash once');x.parts[0].x='edited';eq(y.parts[0].x,'a','no alias');eq((await c.get(a,f)).parts[0].x,'a','warm cache immutable');eq(reads,1,'warm cache no reread');
 const f2=file('a2');await c.get(a,f2);eq(reads,2,'new file reverified same expected hash');const b=row('a','b');await c.get(b,f2);eq(reads,3,'new hash invalidates same file');eq(c.stats().entries,1,'one version retained');
 await reject(c.get(a,file('wrong',4)),'size mismatch');eq(reads,3,'reject before read');
 await c.get(row('b'),file('b'));await c.get(row('c'),file('c'));eq(c.stats().entries,2,'entry cap');eq(c.stats().sourceBytes,6,'byte cap');eq(c.stats().evictions,1,'bounded eviction');c.invalidate('b');eq(c.stats().entries,1,'explicit invalidation');c.clear();eq(c.stats().sourceBytes,0,'clear');
 const d=defer();let turn=0;const race=A.createVerifiedReads104(async()=>++turn===1?d.promise:{value:'new'});const stale=race.get(a,f);const newer=race.get(b,f);eq((await newer).value,'new','new version wins');d.resolve({value:'old'});await reject(stale,'late hash rejected');eq((await race.get(b,f)).value,'new','late result cannot replace new');
 const fail=A.createVerifiedReads104(async()=>{if(++turn===3)throw Error('hash');return {ok:true}});await reject(fail.get(a,f),'failed request rejected');eq(fail.stats().pending,0,'failed request removed');eq((await fail.get(a,f)).ok,true,'retry after failure');
 const p=A.createPending104();let remote=0;const [r1,r2]=await Promise.all([p.get('geo-1',async()=>{remote++;return {parts:[1]}}),p.get('geo-1',async()=>{remote++;return {parts:[2]}})]);eq(remote,1,'shared geo once');r1.parts.push(2);eq(r2.parts.length,1,'remote independent');eq(p.size(),0,'no persistent unverified cache');await p.get('geo-1',async()=>{remote++;return null});eq(remote,2,'remote retries after settle');
 const slots=[{id:'a',name:'A',lazy:true}],versions=new Map([['a',1]]);let loads=0,commits=0,gates=[];
 const load=A.createGunLoader104({slots:()=>slots,source:id=>[id,versions.get(id)],read:async(id)=>{loads++;const gate=defer();gates.push(gate);return gate.promise},shape:async()=>({parts:[1],pieces:[1]}),valid:(g,d)=>d?.name===g.name,commit:(g,d)=>{commits++;Object.assign(g,d,{lazy:false})}});
 const p1=load(0),p2=load(0);eq(p1,p2,'same slot single job');await Promise.resolve();eq(loads,1,'one load');const original=slots[0];slots[0]={id:'a',name:'A',lazy:true};const p3=load(0);await Promise.resolve();eq(loads,2,'replaced slot independent');gates[0].resolve({name:'A'});await reject(p1,'old slot rejected');eq(original.lazy,true,'old slot unchanged');gates[1].resolve({name:'A'});eq(await p3,true,'new slot commits');eq(commits,1,'one commit');
 slots[0]={id:'a',name:'A',lazy:true};const p4=load(0);await Promise.resolve();versions.set('a',2);const p5=load(0);await Promise.resolve();gates[2].resolve({name:'A'});await reject(p4,'changed source stale');gates[3].resolve({name:'A'});eq(await p5,true,'new source commits');eq(commits,2,'no stale commit');
 slots[0]={id:'a',name:'A',lazy:true};const p6=load(0);await Promise.resolve();gates[4].reject(Error('network'));await reject(p6,'network rejected');const p7=load(0);await Promise.resolve();gates[5].resolve({name:'A'});eq(await p7,true,'network retry');eq(commits,3,'retry commits');
 return n
}
const src=fs.readFileSync(__dirname+'/asset-cache.js','utf8');
const api=new Function(src+'\nreturn {createVerifiedReads104,createPending104,createGunLoader104}')();
async function nativeChecks(){
 const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
 const html=fs.readFileSync(__dirname+'/../Workshop_104_cache_candidate.html','utf8');
 const start=html.indexOf('async function read94Uncached104(row,file){'),end=html.indexOf('// Extract only catalog entries',start);
 assert(start>=0&&end>start);
 const nativeReader=new Function(html.slice(start,end)+'\nreturn read94Uncached104')();
 const contents='window.addModel({"name":"Test","parts":[{"n":1}],"pieces":[{}]});';
 const good=new File([contents],'test.js'),bad=new File([contents.replace('Test','Fake')],'test.js');
 const row={id:'test',hash:createHash('sha256').update(contents).digest('hex'),bytes:good.size};
 const cache=api.createVerifiedReads104(nativeReader);
 const [a,b]=await Promise.all([cache.get(row,good),cache.get(row,good)]);
 assert.equal(cache.stats().reads,1);assert.equal(cache.stats().joins,1);
 a.parts[0].n=7;assert.equal(b.parts[0].n,1);
 assert.equal((await cache.get(row,good)).name,'Test');assert.equal(cache.stats().hits,1);
 await assert.rejects(cache.get(row,bad),/hash/);
 assert.equal(cache.stats().entries,0);assert.equal(cache.stats().pending,0);
 assert.equal((await cache.get(row,good)).name,'Test');assert.equal(cache.stats().reads,3);
 console.log('PASS native SHA-256, File replacement, shared read and mutation isolation');
}
suite(api).then(async n=>{console.log('PASS '+n+' cache/loader assertions');if(process.argv.includes('--native'))await nativeChecks()}).catch(e=>{console.error(e);process.exitCode=1});
