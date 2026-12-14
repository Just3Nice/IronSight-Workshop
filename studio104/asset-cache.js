function copyAsset104(v){return typeof structuredClone==='function'?structuredClone(v):JSON.parse(JSON.stringify(v))}
function abortError104(){const e=new Error('The operation was aborted.');e.name='AbortError';return e}

function freezeAsset104(value,seen=new WeakSet()){
 if(!value||typeof value!=='object'||seen.has(value))return value;
 if(ArrayBuffer.isView(value)||value instanceof ArrayBuffer)return value;
 seen.add(value);
 for(const key of Object.keys(value))freezeAsset104(value[key],seen);
 return Object.freeze(value);
}

function estimateAssetFootprint104(root){
 const seen=new WeakSet(),stack=[root];let bytes=0;
 while(stack.length){
  const value=stack.pop();
  if(value===null){bytes+=4;continue}
  const type=typeof value;
  if(type==='string'){bytes+=24+value.length*2;continue}
  if(type==='number'){bytes+=8;continue}
  if(type==='boolean'){bytes+=4;continue}
  if(type!=='object')continue;
  if(seen.has(value))continue;
  seen.add(value);
  if(ArrayBuffer.isView(value)){bytes+=64+value.byteLength;continue}
  if(value instanceof ArrayBuffer){bytes+=64+value.byteLength;continue}
  if(Array.isArray(value)){
   bytes+=24+value.length*8;
   for(let i=0;i<value.length;i++)stack.push(value[i]);
  }else{
   const keys=Object.keys(value);bytes+=48+keys.length*8;
   for(const key of keys){bytes+=16+key.length*2;stack.push(value[key])}
  }
 }
 return Number.isSafeInteger(bytes)?bytes:Number.MAX_SAFE_INTEGER;
}

function hasMutableBinaryAsset104(root){
 const seen=new WeakSet(),stack=[root];
 while(stack.length){
  const value=stack.pop();
  if(!value||typeof value!=='object')continue;
  if(value instanceof ArrayBuffer||ArrayBuffer.isView(value))return true;
  if(seen.has(value))continue;
  seen.add(value);
  for(const key of Object.keys(value))stack.push(value[key]);
 }
 return false;
}

function createImportedShapeSnapshot104({maxEntries=16,maxEstimatedBytes=32*1024**2}={}){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<0||!Number.isSafeInteger(maxEstimatedBytes)||maxEstimatedBytes<0)throw new RangeError('invalid imported geometry cache limits');
 const completed=new Map();let hits=0,misses=0,evictions=0,bypasses=0,estimatedBytes=0,peakEstimatedBytes=0,peakEntries=0;
 function dropOldest(){
  const first=completed.keys().next().value,e=completed.get(first);
  if(!e)return;
  estimatedBytes-=e.estimatedSize;completed.delete(first);evictions++;
 }
 function get(source){
  if(!source||typeof source!=='object'||!Array.isArray(source.parts)||!Array.isArray(source.pieces))throw Error('invalid imported geometry source');
  if(hasMutableBinaryAsset104(source))throw Error('imported geometry snapshot requires serialized immutable payloads');
  const old=completed.get(source);
  if(old){
   hits++;completed.delete(source);completed.set(source,old);return old.value;
  }
  misses++;
  const snapshot=freezeAsset104(copyAsset104({parts:source.parts,pieces:source.pieces,edge:source.edge}));
  // Count both the retained source identity and the additional frozen snapshot copy.
  const estimatedSize=estimateAssetFootprint104(source)+estimateAssetFootprint104(snapshot);
  if(maxEntries>0&&estimatedSize<=maxEstimatedBytes){
   while(completed.size&&(completed.size>=maxEntries||estimatedBytes+estimatedSize>maxEstimatedBytes))dropOldest();
   completed.set(source,{value:snapshot,estimatedSize});estimatedBytes+=estimatedSize;
   peakEstimatedBytes=Math.max(peakEstimatedBytes,estimatedBytes);peakEntries=Math.max(peakEntries,completed.size);
  }else bypasses++;
  return snapshot;
 }
 get.clear=()=>{completed.clear();estimatedBytes=0};
 get.stats=()=>({hits,misses,evictions,bypasses,entries:completed.size,estimatedBytes,peakEstimatedBytes,peakEntries,maxEntries,maxEstimatedBytes});
 return get;
}

function createGeometryView104(shape){
 if(!shape||!Array.isArray(shape.parts)||!Array.isArray(shape.pieces))throw Error('invalid shared geometry');
 // Serialized JSON descriptors and nested piece vectors are immutable/shared.
 // If a caller supplies binary views, copy them so separate models never alias mutable buffers.
 const binary=hasMutableBinaryAsset104(shape);
 return {
  parts:binary?copyAsset104(shape.parts):shape.parts,
  pieces:shape.pieces.map(piece=>binary?copyAsset104(piece):({...piece})),
  edge:binary?copyAsset104(shape.edge):shape.edge
 };
}

function createIdentityToken104(namespace='source'){
 const objects=new WeakMap();let next=0;
 return value=>{
  if(value===null)return namespace+':null';
  const type=typeof value;
  if(type==='object'||type==='function'){
   let id=objects.get(value);if(!id){id=++next;objects.set(value,id)}
   return namespace+':object:'+id;
  }
  return namespace+':'+type+':'+String(value);
 };
}

function createLimiter104(maxActive=4){
 if(!Number.isSafeInteger(maxActive)||maxActive<1)throw new RangeError('invalid concurrency limit');
 let active=0,peakActive=0,completed=0,cancelled=0;const queue=[];
 function pump(){
  while(active<maxActive&&queue.length){
   const job=queue.shift();
   if(job.signal?.aborted){job.signal.removeEventListener('abort',job.onAbort);cancelled++;job.reject(abortError104());continue}
   job.started=true;active++;peakActive=Math.max(peakActive,active);
   Promise.resolve().then(()=>job.task(job.signal)).then(job.resolve,job.reject).finally(()=>{
    active--;completed++;job.signal?.removeEventListener('abort',job.onAbort);pump();
   });
  }
 }
 function run(task,{signal}={}){
  if(typeof task!=='function')return Promise.reject(new TypeError('task must be a function'));
  if(signal?.aborted)return Promise.reject(abortError104());
  return new Promise((resolve,reject)=>{
   const job={task,signal,resolve,reject,started:false,onAbort:null};
   job.onAbort=()=>{
    if(job.started)return;
    const i=queue.indexOf(job);if(i<0)return;
    queue.splice(i,1);cancelled++;signal?.removeEventListener('abort',job.onAbort);reject(abortError104());pump();
   };
   signal?.addEventListener('abort',job.onAbort,{once:true});queue.push(job);pump();
  });
 }
 return {run,stats:()=>({limit:maxActive,active,queued:queue.length,peakActive,completed,cancelled})};
}

function subscribe104(entry,signal,deliver){
 if(signal?.aborted)return Promise.reject(abortError104());
 entry.waiters++;
 return new Promise((resolve,reject)=>{
  let settled=false;
  const release=()=>{
   if(settled)return false;
   settled=true;entry.waiters--;signal?.removeEventListener('abort',onAbort);return true;
  };
  const onAbort=()=>{
   if(!release())return;
   if(entry.waiters===0)entry.onUnused?.();
   reject(abortError104());
  };
  signal?.addEventListener('abort',onAbort,{once:true});
  entry.promise.then(value=>{
   if(!release())return;
   try{resolve(deliver(value))}catch(error){reject(error)}
  },error=>{if(release())reject(error)});
 });
}

function createVerifiedReads104(read,copy=copyAsset104,{maxEntries=16,maxBytes=16*1024**2,maxEstimatedBytes=64*1024**2,gate=null,maxConcurrent=4}={}){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<0||
    !Number.isSafeInteger(maxBytes)||maxBytes<0||
    !Number.isSafeInteger(maxEstimatedBytes)||maxEstimatedBytes<0)throw new RangeError('invalid cache limits');
 const scheduler=gate||createLimiter104(maxConcurrent);
 const pending=new Map(),completed=new Map();
 let bytes=0,estimatedBytes=0,peakBytes=0,peakEstimatedBytes=0,peakEntries=0;
 const stats={reads:0,joins:0,hits:0,sharedHits:0,sharedJoins:0,sharedReads:0,invalidations:0,evictions:0,bypasses:0};
 const matches=(e,row,file)=>e&&e.file===file&&e.hash===row.hash&&e.size===row.bytes;
 function drop(id){
  const e=completed.get(id);
  if(e){bytes-=e.size;estimatedBytes-=e.estimatedSize;completed.delete(id)}
 }
 function invalidate(id){
  const e=pending.get(id);
  if(e){pending.delete(id);e.controller.abort()}
  drop(id);stats.invalidations++;
 }
 async function getValue(row,file,{signal}={},shared=false){
  if(signal?.aborted)throw abortError104();
  if(!row||typeof row.id!=='string'||!/^[a-f0-9]{64}$/i.test(row.hash)||
     !Number.isSafeInteger(row.bytes)||row.bytes<=0||!file||file.size!==row.bytes)throw Error('hash');
  const deliver=shared?(value=>value):copy;
  const id=row.id,old=completed.get(id),active=pending.get(id);
  if(matches(old,row,file)){
   if(shared)stats.sharedHits++;else stats.hits++;
   completed.delete(id);completed.set(id,old);
   return deliver(old.value);
  }
  if(matches(active,row,file)){
   if(shared)stats.sharedJoins++;else stats.joins++;
   return subscribe104(active,signal,deliver);
  }
  if(old||active)invalidate(id);
  const snapshot={...row},controller=new AbortController();
  const entry={file,hash:snapshot.hash,size:snapshot.bytes,estimatedSize:0,controller,waiters:0,promise:null,onUnused:null};
  pending.set(id,entry);
  entry.onUnused=()=>{if(pending.get(id)===entry){pending.delete(id);controller.abort()}};
  stats.reads++;if(shared)stats.sharedReads++;
  entry.promise=scheduler.run(s=>read(snapshot,file,s),{signal:controller.signal}).then(value=>{
   if(controller.signal.aborted)throw abortError104();
   if(pending.get(id)!==entry||row.id!==id||row.hash!==entry.hash||row.bytes!==entry.size)throw Error('stale resource');
   value=freezeAsset104(value);
   entry.estimatedSize=estimateAssetFootprint104(value);
   if(entry.size<=maxBytes&&entry.estimatedSize<=maxEstimatedBytes&&maxEntries>0){
    while(completed.size&&(completed.size>=maxEntries||bytes+entry.size>maxBytes||estimatedBytes+entry.estimatedSize>maxEstimatedBytes)){
     drop(completed.keys().next().value);stats.evictions++;
    }
    completed.set(id,{file,hash:entry.hash,size:entry.size,estimatedSize:entry.estimatedSize,value});
    bytes+=entry.size;estimatedBytes+=entry.estimatedSize;
    peakBytes=Math.max(peakBytes,bytes);peakEstimatedBytes=Math.max(peakEstimatedBytes,estimatedBytes);
    peakEntries=Math.max(peakEntries,completed.size);
   }else stats.bypasses++;
   return value;
  }).finally(()=>{if(pending.get(id)===entry)pending.delete(id)});
  entry.promise.catch(()=>{});
  return subscribe104(entry,signal,deliver);
 }
 return {
  get:(row,file,options)=>getValue(row,file,options,false),
  getShared:(row,file,options)=>getValue(row,file,options,true),
  invalidate,
  clear(){for(const [id,e] of pending){pending.delete(id);e.controller.abort()}completed.clear();bytes=0;estimatedBytes=0},
  stats:()=>({...stats,entries:completed.size,pending:pending.size,sourceBytes:bytes,estimatedBytes,peakSourceBytes:peakBytes,peakEstimatedBytes,peakEntries,maxEntries,maxSourceBytes:maxBytes,maxEstimatedBytes,concurrency:scheduler.stats()})
 };
}

function createPending104(copy=copyAsset104,gate=null){
 const pending=new Map();
 return {
  get(key,read,{signal}={}){
   if(signal?.aborted)return Promise.reject(abortError104());
   let entry=pending.get(key);
   if(!entry){
    const controller=new AbortController();entry={controller,waiters:0,promise:null,onUnused:null};pending.set(key,entry);
    entry.onUnused=()=>{if(pending.get(key)===entry){pending.delete(key);controller.abort()}};
    const execute=s=>read(s);
    entry.promise=(gate?gate.run(execute,{signal:controller.signal}):Promise.resolve().then(()=>execute(controller.signal))).then(value=>{
     if(controller.signal.aborted)throw abortError104();return value;
    }).finally(()=>{if(pending.get(key)===entry)pending.delete(key)});
    entry.promise.catch(()=>{});
   }
   return subscribe104(entry,signal,v=>v==null?v:copy(v));
  },
  size:()=>pending.size
 };
}

function createGunLoader104({slots,source,read,shape,valid,commit}){
 const jobs=new Map();
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 return function load(i){
  const g=slots()[i],old=jobs.get(i);
  if(!g||!g.lazy){if(old){old.controller.abort();jobs.delete(i)}return Promise.resolve(true)}
  const key=source(g.id);
  if(old&&old.slot===g&&same(old.key,key))return old.promise;
  if(old)old.controller.abort();
  const controller=new AbortController(),entry={slot:g,key,index:i,controller,promise:null};jobs.set(i,entry);
  const current=()=>jobs.get(i)===entry&&!controller.signal.aborted&&slots()[i]===g&&g.lazy&&same(key,source(g.id));
  const options={signal:controller.signal};
  entry.promise=Promise.resolve().then(async()=>{
   let data=await read(g.id,key,options);
   if(!current())throw abortError104();
   if(data&&typeof data.geo==='string'&&/^geo-[a-z0-9]{1,30}$/.test(data.geo)){
    const dep=data.geo,depKey=source(dep),geometry=await shape(dep,depKey,options);
    if(!current()||!same(depKey,source(dep)))throw abortError104();
    if(!geometry||!Array.isArray(geometry.parts))throw Error('skin shape');
    data={...data,parts:geometry.parts,pieces:geometry.pieces,edge:geometry.edge};
   }
   if(!current())throw abortError104();
   if(!valid(g,data))throw Error('gun data');
   commit(g,data);return true;
  }).finally(()=>{if(jobs.get(i)===entry)jobs.delete(i)});
  return entry.promise;
 };
}
