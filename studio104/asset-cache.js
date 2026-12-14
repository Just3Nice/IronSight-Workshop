function copyAsset104(v){return typeof structuredClone==='function'?structuredClone(v):JSON.parse(JSON.stringify(v))}

function createVerifiedReads104(read,copy=copyAsset104,{maxEntries=16,maxBytes=16*1024**2}={}){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<0||!Number.isSafeInteger(maxBytes)||maxBytes<0)throw new RangeError('invalid cache limits');
 const pending=new Map(),completed=new Map();let bytes=0,peakBytes=0,peakEntries=0;
 const stats={reads:0,joins:0,hits:0,invalidations:0,evictions:0,bypasses:0};
 const matches=(e,row,file)=>e&&e.file===file&&e.hash===row.hash&&e.size===row.bytes;
 function drop(id){const e=completed.get(id);if(e){bytes-=e.size;completed.delete(id)}}
 function invalidate(id){drop(id);pending.delete(id);stats.invalidations++}
 async function get(row,file){
  if(!row||typeof row.id!=='string'||!/^[a-f0-9]{64}$/i.test(row.hash)||!Number.isSafeInteger(row.bytes)||row.bytes<=0||!file||file.size!==row.bytes)throw Error('hash');
  const id=row.id,old=completed.get(id),active=pending.get(id);
  if(matches(old,row,file)){stats.hits++;completed.delete(id);completed.set(id,old);return copy(old.value)}
  if(matches(active,row,file)){stats.joins++;return copy(await active.promise)}
  if(old||active)invalidate(id);
  const snapshot={...row},entry={file,hash:snapshot.hash,size:snapshot.bytes,promise:null};
  pending.set(id,entry);stats.reads++;
  entry.promise=Promise.resolve().then(()=>read(snapshot,file)).then(value=>{
   if(pending.get(id)!==entry||row.id!==id||row.hash!==entry.hash||row.bytes!==entry.size)throw Error('stale resource');
   if(entry.size<=maxBytes&&maxEntries>0){
    while(completed.size&&(completed.size>=maxEntries||bytes+entry.size>maxBytes)){drop(completed.keys().next().value);stats.evictions++}
    completed.set(id,{file,hash:entry.hash,size:entry.size,value});bytes+=entry.size;
    peakBytes=Math.max(peakBytes,bytes);peakEntries=Math.max(peakEntries,completed.size);
   }else stats.bypasses++;
   return value;
  }).finally(()=>{if(pending.get(id)===entry)pending.delete(id)});
  return copy(await entry.promise)
 }
 return {get,invalidate,clear(){completed.clear();pending.clear();bytes=0},stats:()=>({...stats,entries:completed.size,pending:pending.size,sourceBytes:bytes,peakSourceBytes:peakBytes,peakEntries})}
}

function createPending104(copy=copyAsset104){
 const pending=new Map();
 return {get(key,read){let p=pending.get(key);if(!p){p=Promise.resolve().then(read).finally(()=>{if(pending.get(key)===p)pending.delete(key)});pending.set(key,p)}return p.then(v=>v==null?v:copy(v))},size:()=>pending.size}
}

function createGunLoader104({slots,source,read,shape,valid,commit}){
 const jobs=new WeakMap();
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 return function load(i){
  const g=slots()[i];if(!g||!g.lazy)return Promise.resolve(true);
  const key=source(g.id),old=jobs.get(g);
  if(old&&same(old.key,key)&&old.index===i)return old.promise;
  const entry={key,index:i,promise:null};jobs.set(g,entry);
  const current=()=>jobs.get(g)===entry&&slots()[i]===g&&g.lazy&&same(key,source(g.id));
  entry.promise=Promise.resolve().then(async()=>{
   let data=await read(g.id,key);
   if(!current())throw Error('stale resource');
   if(data&&typeof data.geo==='string'&&/^geo-[a-z0-9]{1,30}$/.test(data.geo)){
    const dep=data.geo,depKey=source(dep),geometry=await shape(dep,depKey);
    if(!current()||!same(depKey,source(dep)))throw Error('stale resource');
    if(!geometry||!Array.isArray(geometry.parts))throw Error('skin shape');
    data={...data,parts:geometry.parts,pieces:geometry.pieces,edge:geometry.edge}
   }
   if(!current())throw Error('stale resource');
   if(!valid(g,data))throw Error('gun data');
   commit(g,data);return true;
  }).finally(()=>{if(jobs.get(g)===entry)jobs.delete(g)});
  return entry.promise
 }
}
