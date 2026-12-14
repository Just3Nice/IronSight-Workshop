'use strict';
const fs=require('node:fs');
async function lruSuite(A){
 let n=0;const eq=(a,b,m)=>{if(a!==b)throw Error(m+': '+a+' !== '+b);n++};
 const fixture=(id,size=3,version='a')=>[{id,bytes:size,hash:version.repeat(64)},{size,name:id}];
 const read=async(r,f)=>({id:r.id,name:f.name,parts:[{v:1}]});
 const a=fixture('a'),b=fixture('b'),c=fixture('c'),d=fixture('d',5),big=fixture('big',7);
 const cache=A.createVerifiedReads104(read,undefined,{maxEntries:2,maxBytes:6});
 await cache.get(...a);await cache.get(...b);await cache.get(...a);await cache.get(...c);
 eq(cache.stats().reads,3,'read three sources');eq(cache.stats().evictions,1,'one eviction');
 await cache.get(...a);eq(cache.stats().reads,3,'A retained after touch');await cache.get(...b);eq(cache.stats().reads,4,'B evicted');
 eq(cache.stats().peakEntries,2,'entry peak');eq(cache.stats().peakSourceBytes,6,'source peak');
 await cache.get(...d);eq(cache.stats().entries,1,'evict repeatedly by byte budget');eq(cache.stats().sourceBytes,5,'byte accounting');
 await cache.get(...big);eq(cache.stats().entries,1,'oversized no pollution');eq(cache.stats().bypasses,1,'oversized bypass');await cache.get(...d);eq(cache.stats().hits,3,'existing entry retained');
 cache.clear();eq(cache.stats().entries,0,'clear entries');eq(cache.stats().sourceBytes,0,'clear bytes');eq(cache.stats().peakSourceBytes,6,'historical high water');
 const zero=A.createVerifiedReads104(read,undefined,{maxEntries:0,maxBytes:6});await zero.get(...a);await zero.get(...a);eq(zero.stats().reads,2,'disabled entries');eq(zero.stats().bypasses,2,'disabled cache counts');
 const zb=A.createVerifiedReads104(read,undefined,{maxEntries:2,maxBytes:0});await zb.get(...a);eq(zb.stats().entries,0,'disabled bytes');
 for(const opts of [{maxEntries:-1},{maxEntries:1.5},{maxBytes:NaN},{maxBytes:Infinity}]){let threw=false;try{A.createVerifiedReads104(read,undefined,opts)}catch(e){threw=e instanceof RangeError}eq(threw,true,'invalid budget')}
 let release;const pending=A.createVerifiedReads104(()=>new Promise(resolve=>release=resolve),undefined,{maxEntries:2,maxBytes:6});const p=pending.get(...a);await Promise.resolve();pending.clear();release({parts:[]});let rejected=false;try{await p}catch{rejected=true}eq(rejected,true,'clear rejects late completion');eq(pending.stats().entries,0,'late completion not retained');
 const v=A.createVerifiedReads104(read,undefined,{maxEntries:2,maxBytes:6});await v.get(...a);await v.get(...b);await v.get({...a[0],hash:'b'.repeat(64)},a[1]);eq(v.stats().invalidations,1,'hash change invalidation');await v.get(...c);const before=v.stats().reads;await v.get({...a[0],hash:'b'.repeat(64)},a[1]);eq(v.stats().reads,before,'new version promoted');return n
}
const A=new Function(fs.readFileSync(__dirname+'/asset-cache.js','utf8')+'\nreturn {createVerifiedReads104}')();
lruSuite(A).then(n=>console.log('PASS '+n+' LRU assertions')).catch(e=>{console.error(e);process.exitCode=1});
