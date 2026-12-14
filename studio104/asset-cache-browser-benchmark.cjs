'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const {performance}=require('node:perf_hooks');
const root=path.resolve(__dirname,'..'),archive=path.resolve(process.argv[2]||'');
const channel=process.env.WORKSHOP_BROWSER||'chrome';
const report={schema:3,sha:process.env.GITHUB_SHA||null,headSha:process.env.WORKSHOP_HEAD_SHA||null,channel,environment:'headless SwiftShader; same pinned local archive',status:'FAIL',runs:[]};
const ids=['acr','v-acr-33133','v-ak47-33058','custom-qbz95-ice-final'];
const output=path.join(__dirname,'cache-benchmark-'+channel+'.json');
function instrument(name){
 const file=path.join(root,name),s=fs.readFileSync(file,'utf8'),anchor='async function read94(row,file){';
 assert.equal(s.split(anchor).length,2,'one read94 anchor');
 // The injected probe is available only in temporary test HTML, not the distributed build.
 const hook = `
window.__cacheBench104 = {
 async read(id) {
  const row=rows94.find(r=>r.id===id),file=files94.get(id);
  if(!row||!file)throw Error('missing fixture '+id);
  const t=performance.now(),value=await read94(row,file);
  if(!value)throw Error('empty fixture '+id);
  return {id,ms:performance.now()-t,bytes:row.bytes};
 },
 clear(){if(typeof verifiedReads104!=='undefined')verifiedReads104.clear()},
 stats(){
  if(typeof verifiedReads104==='undefined')return null;
  const cache=verifiedReads104.stats();
  const imported=typeof importedShapeSnapshot104==='undefined'?null:importedShapeSnapshot104.stats();
  return {...cache,importedGeometry:imported,
   combinedEstimatedBytes:cache.estimatedBytes+(imported?.estimatedBytes||0),
   maxCombinedEstimatedBytes:cache.maxEstimatedBytes+(imported?.maxEstimatedBytes||0)};
 },
 async exerciseImportedGeometry(){
  if(typeof importedModels==='undefined'||!Array.isArray(WS?.guns)||typeof decodeGeometry!=='function')return {supported:false};
  const suffix=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  const geoId='geo-qa-'+suffix,ids=['qa-share-a-'+suffix,'qa-share-b-'+suffix];
  const names=['QA shared A '+suffix,'QA shared B '+suffix];
  const toB64=value=>{
   const bytes=new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
   let raw='';for(let i=0;i<bytes.length;i++)raw+=String.fromCharCode(bytes[i]);
   return btoa(raw);
  };
  const shape={
   parts:[{pos:toB64(new Float32Array([0,0,0,1,0,0,0,1,0])),
    nrm:toB64(new Int8Array([0,0,127,0,0,127,0,0,127])),
    uv:toB64(new Uint16Array([0,0,65535,0,0,65535])),
    idx:toB64(new Uint16Array([0,1,2])),pid:toB64(new Uint8Array([0,0,0])),
    camo:true,main:true,scale:1}],
   pieces:[{z:0,c:[0,0,0],e:[1,1,1],ln:[1],tw:1},{z:1,c:[1,0,0],e:[1,1,1],ln:[0],tw:0}],
   edge:null
  };
  const before=typeof importedShapeSnapshot104==='undefined'?null:importedShapeSnapshot104.stats();
  const start=WS.guns.length;
  importedModels.set(geoId,shape);
  for(let i=0;i<2;i++){
   importedModels.set(ids[i],{id:ids[i],name:names[i],geo:geoId});
   WS.guns.push({id:ids[i],name:names[i],sourceName:names[i],lazy:true});
  }
  try{
   const modern=typeof loadGun104==='function';
   const loader=modern?loadGun104:loadGun;
   await Promise.all([loader(start),loader(start+1)]);
   const left=WS.guns[start],right=WS.guns[start+1];
   const leftDecoded=decodeGeometry(left),rightDecoded=decodeGeometry(right);
   const result={
    supported:true,modernLoader:modern,
    sameRawParts:left.parts===right.parts,
    distinctMutablePieceRecords:left.pieces[0]!==right.pieces[0],
    sharedImmutablePieceVectors:left.pieces[0].c===right.pieces[0].c,
    immutablePieceVectors:Object.isFrozen(left.pieces[0].c)&&Object.isFrozen(right.pieces[0].c),
    decodedPositionBuffersIndependent:leftDecoded.parts[0].pos!==rightDecoded.parts[0].pos,
    decodedNormalBuffersIndependent:leftDecoded.parts[0].nrm!==rightDecoded.parts[0].nrm,
    snapshotStats:typeof importedShapeSnapshot104==='undefined'?null:importedShapeSnapshot104.stats()
   };
   const oldRight=rightDecoded.parts[0].pos[0];leftDecoded.parts[0].pos[0]=123;
   result.decodedMutationIsolated=rightDecoded.parts[0].pos[0]===oldRight;
   if(modern){
    left.pieces[0].z=9;left.pieces[0].ln=[0];
    result.modelPieceEditsIsolated=right.pieces[0].z!==9&&right.pieces[0].ln.length===1&&right.pieces[0].ln[0]===0;
    const after=result.snapshotStats;
    result.snapshotDelta=before&&after?{hits:after.hits-before.hits,misses:after.misses-before.misses,estimatedBytes:after.estimatedBytes,entries:after.entries}:null;
   }else result.modelPieceEditsIsolated=null;
   return result;
  }finally{
   WS.guns.splice(start,2);importedModels.delete(ids[0]);importedModels.delete(ids[1]);importedModels.delete(geoId);
   if(typeof gunLoads!=='undefined'){gunLoads.delete(start);gunLoads.delete(start+1)}
  }
 },
 async stress(rounds=3,batchSize=4){
  const byId=new Map(rows94.map(row=>[row.id,row])),ids=rows94.filter(row=>files94.has(row.id)).map(row=>row.id),results=[];
  for(let round=0;round<rounds;round++){
   if(typeof verifiedReads104!=='undefined')verifiedReads104.clear();
   let done=0,shared=0;const start=performance.now();
   for(let offset=0;offset<ids.length;offset+=batchSize){
    const batch=ids.slice(offset,offset+batchSize);
    await Promise.all(batch.map(async id=>{
     const row=byId.get(id),file=files94.get(id);
     let model;
     if(typeof readCatalog104==='function')model=await readCatalog104(id,catalogSource104(id));
     else model=await read94(row,file);
     if(!model)throw Error('missing stress model '+id);
     if(typeof model.geo==='string'){
      const geoId=model.geo;let shape;
      if(typeof readSharedShape104==='function')shape=await readSharedShape104(geoId,catalogSource104(geoId));
      else if(importedModels.has(geoId))shape=importedModels.get(geoId);
      else{
       const geoRow=byId.get(geoId),geoFile=files94.get(geoId);
       if(geoRow&&geoFile)shape=await read94(geoRow,geoFile);
       else if(LB)shape=await LB.call('gun',{gun:geoId});
       else{const response=await fetch('guns/'+encodeURIComponent(geoId)+'.json');shape=response.ok?await response.json():null}
      }
      if(!shape||!Array.isArray(shape.parts)||!shape.parts.length)throw Error('invalid stress geometry '+geoId);
      shared++;
     }
     done++;
    }));
   }
   const cache=window.__cacheBench104.stats();
   if(cache&&(cache.entries>cache.maxEntries||cache.sourceBytes>cache.maxSourceBytes||
      cache.estimatedBytes>cache.maxEstimatedBytes||cache.combinedEstimatedBytes>cache.maxCombinedEstimatedBytes||
      cache.pending!==0||cache.concurrency.active!==0||cache.concurrency.queued!==0||
      cache.concurrency.peakActive>cache.concurrency.limit))throw Error('resource cache budget invariant failed');
   results.push({round,count:done,sharedGeometryLoads:shared,elapsedMs:performance.now()-start,cache});
  }
  return results;
 }
};
`;

 const temp=path.join(root,'.cache-bench-'+channel+'-'+process.pid+'-'+name);fs.writeFileSync(temp,s.replace(anchor,hook+anchor));return temp
}
function delta(a,b){if(!a||!b)return null;const keys=['reads','hits','joins','evictions','invalidations','bypasses'];return Object.fromEntries(keys.map(k=>[k,b[k]-a[k]]))}
function summary(a){const t=a.map(x=>x.ms).sort((a,b)=>a-b);return {count:t.length,medianMs:t.length%2?t[(t.length-1)/2]:(t[t.length/2-1]+t[t.length/2])/2,minMs:t[0],maxMs:t.at(-1)}}
async function heap(session){
 const result={beforeGcBytes:null,afterGcBytes:null,beforeGcTotalBytes:null,afterGcTotalBytes:null,gcSupported:false,gcError:null};
 try{
  const before=await session.send('Runtime.getHeapUsage');
  result.beforeGcBytes=before.usedSize;result.beforeGcTotalBytes=before.totalSize;
  await session.send('HeapProfiler.collectGarbage');
  await session.send('HeapProfiler.collectGarbage');
  const after=await session.send('Runtime.getHeapUsage');
  result.afterGcBytes=after.usedSize;result.afterGcTotalBytes=after.totalSize;result.gcSupported=true;
 }catch(error){
  result.gcError=String(error?.message||error);
  try{const after=await session.send('Runtime.getHeapUsage');result.afterGcBytes=after.usedSize;result.afterGcTotalBytes=after.totalSize}catch{}
 }
 return result;
}
async function startHeapSampler(session,intervalMs=75){
 let peakUsedBytes=0,samples=0,errors=0,inFlight=false;
 const sample=async()=>{
  if(inFlight)return;
  inFlight=true;
  try{const value=await session.send('Runtime.getHeapUsage');samples++;peakUsedBytes=Math.max(peakUsedBytes,value.usedSize)}
  catch{errors++}
  finally{inFlight=false}
 };
 await sample();
 const timer=setInterval(()=>{void sample()},intervalMs);
 return {stop:async()=>{
  clearInterval(timer);
  while(inFlight)await new Promise(resolve=>setTimeout(resolve,5));
  return {intervalMs,samples,errors,peakObservedUsedBytes:peakUsedBytes};
 }};
}
async function startProcessRssSampler(browserSession,intervalMs=100){
 let supported=false,peakTotalBytes=0,samples=0,errors=0,inFlight=false,last=null,peakByType={};
 async function sample(){
  if(inFlight||!browserSession)return;
  inFlight=true;
  try{
   const result=await browserSession.send('SystemInfo.getProcessInfo');
   const byType={},pids=[];let total=0;
   for(const item of result.processInfo||[]){
    const pid=Number(item.id);if(!Number.isInteger(pid)||pid<=0)continue;
    pids.push(pid);
    try{
     const status=fs.readFileSync('/proc/'+pid+'/status','utf8');
     const match=/^VmRSS:\s+(\d+)\s+kB/m.exec(status);if(!match)continue;
     const bytes=Number(match[1])*1024;total+=bytes;byType[item.type]=(byType[item.type]||0)+bytes;
    }catch{}
   }
   supported=true;samples++;last={totalBytes:total,byType,processCount:pids.length};
   if(total>peakTotalBytes)peakTotalBytes=total;
   for(const [type,value] of Object.entries(byType))peakByType[type]=Math.max(peakByType[type]||0,value);
  }catch(error){errors++;last={error:String(error?.message||error)}}
  finally{inFlight=false}
 }
 await sample();
 const timer=supported?setInterval(()=>{void sample()},intervalMs):null;
 return {stop:async()=>{
  if(timer)clearInterval(timer);
  while(inFlight)await new Promise(resolve=>setTimeout(resolve,5));
  return {supported,intervalMs,samples,errors,last,peakTotalBytes,peakByType};
 }};
}
async function run(browser,label,name,browserSession){
 const temp=instrument(name),ctx=await browser.newContext({viewport:{width:1366,height:850}}),page=await ctx.newPage();
 const record={label,errors:[],status:'FAIL'};report.runs.push(record);
 let heapSampler=null,rssSampler=null;
 try{
  page.on('pageerror',e=>record.errors.push(e.message));
  const session=await ctx.newCDPSession(page);
  heapSampler=await startHeapSampler(session);
  rssSampler=await startProcessRssSampler(browserSession);
  let t=performance.now();await page.goto(pathToFileURL(temp).href);await page.waitForSelector('#projects:not([inert])');record.editorReadyMs=performance.now()-t;
  await page.click('#catalog94');t=performance.now();await page.locator('#archive103').setInputFiles(archive);
  await page.waitForFunction(()=>!document.querySelector('#zip103').disabled,null,{timeout:180000});
  record.importMs=performance.now()-t;record.count=await page.locator('.list94 button:enabled').count();assert.equal(record.count,369);
  record.heapAfterImport=await heap(session);
  // First user preview after import, then switch and revisit. Background thumbnails may also access the cache.
  async function preview(id){
   const canvas=page.locator('#lib94 canvas');const start=performance.now();
   await page.locator('.list94 [data-id="'+id+'"]').click();
   await page.waitForFunction(id=>document.querySelector('#lib94 canvas').dataset.ready===id,id,{timeout:30000});
   const pixels=await canvas.evaluate(c=>{const gl=c.getContext('webgl'),d=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,d);let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n});
   assert(pixels>100,'preview pixels');return {id,ms:performance.now()-start,pixels}
  }
  // Choose a different card first, so a preselected ACR cannot fake a fresh ready event.
  record.preview=[await preview(ids[1]),await preview(ids[0]),await preview(ids[1])];
  await page.click('#exit94'); // stop dialog preview queue; any outstanding reads may still settle
  // Controlled verified-read benchmark, using the same actual File objects.
  // Reset the candidate cache per cold read; warm follows immediately, without UI work.
  record.reads=await page.evaluate(async ids=>{
   const p=window.__cacheBench104,results=[];
   for(let round=0;round<3;round++)for(const id of ids){
    p.clear();const before=p.stats();const cold=await p.read(id);const middle=p.stats();const warm=await p.read(id);const after=p.stats();
    results.push({round,id,cold,warm,before,middle,after});
   }return results
  },ids);
  record.cold=summary(record.reads.map(x=>x.cold));record.warm=summary(record.reads.map(x=>x.warm));
  if(label==='lru')for(const x of record.reads){
   const cold=delta(x.before,x.middle),warm=delta(x.middle,x.after);
   assert(cold.reads>=1,'cold read observed');assert(warm.hits>=1,'warm hit observed');assert.equal(x.after.sourceBytes<=16*1024**2,true);assert(x.after.entries<=16)
  }
  record.sharedFixture=await page.evaluate(()=>window.__cacheBench104.exerciseImportedGeometry());
  assert(record.sharedFixture.supported,'synthetic imported geometry fixture supported');
  assert(record.sharedFixture.decodedPositionBuffersIndependent&&record.sharedFixture.decodedNormalBuffersIndependent&&record.sharedFixture.decodedMutationIsolated,'decoded per-model typed arrays remain isolated');
  if(label==='lru'){
   assert(record.sharedFixture.modernLoader,'candidate uses the new lazy loader');
   assert(record.sharedFixture.sameRawParts&&record.sharedFixture.distinctMutablePieceRecords&&record.sharedFixture.sharedImmutablePieceVectors&&record.sharedFixture.immutablePieceVectors&&record.sharedFixture.modelPieceEditsIsolated,'candidate shares only immutable geometry structures');
   assert(record.sharedFixture.snapshotDelta?.misses===1&&record.sharedFixture.snapshotDelta?.hits===1,'imported snapshot has one miss and one reuse hit');
  }
  record.stress=[];record.heapAfterStressRounds=[];
  for(let round=0;round<3;round++){
   const result=await page.evaluate(()=>window.__cacheBench104.stress(1,4));
   record.stress.push(...result);
   const roundCache=result[0]?.cache;
   if(label==='lru'){
    assert(roundCache?.importedGeometry?.entries<=roundCache.importedGeometry.maxEntries,'imported snapshot entry cap');
    assert(roundCache?.importedGeometry?.estimatedBytes<=roundCache.importedGeometry.maxEstimatedBytes,'imported snapshot estimated cap');
    assert(roundCache?.combinedEstimatedBytes<=roundCache.maxCombinedEstimatedBytes,'combined cache estimate cap');
   }
   record.heapAfterStressRounds.push(await heap(session));
  }
  record.heapAfterStress=record.heapAfterStressRounds.at(-1)||await heap(session);
  record.heapAfterReads=await heap(session);record.heapSampler=await heapSampler.stop();heapSampler=null;record.cache=await page.evaluate(()=>window.__cacheBench104.stats());
  record.processRss=await rssSampler.stop();rssSampler=null;
  assert.deepEqual(record.errors,[]);record.status='PASS'
 }finally{if(heapSampler){try{record.heapSampler=await heapSampler.stop()}catch(error){record.heapSamplerStopError=String(error?.message||error)}}if(rssSampler){try{record.processRss=await rssSampler.stop()}catch(error){record.processRssStopError=String(error?.message||error)}}await ctx.close();fs.rmSync(temp,{force:true})}
}
(async()=>{
 assert(['chrome','msedge'].includes(channel));assert(fs.statSync(archive).isFile());
 const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const browserSession=typeof browser.newBrowserCDPSession==='function'?await browser.newBrowserCDPSession().catch(()=>null):null;
 try{
  report.browserVersion=browser.version();
  await run(browser,'baseline','Workshop_104.html',browserSession);
  await run(browser,'lru','Workshop_104_cache_candidate.html',browserSession);
  report.status='PASS'
 }finally{await browserSession?.detach().catch(()=>{});await browser.close()}
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.runs.map(x=>({label:x.label,status:x.status,count:x.count,cold:x.cold,warm:x.warm,importMs:x.importMs,preview:x.preview,sharedFixture:x.sharedFixture,stress:x.stress,heapAfterImport:x.heapAfterImport,heapAfterReads:x.heapAfterReads,heapAfterStress:x.heapAfterStress,heapAfterStressRounds:x.heapAfterStressRounds,heapSampler:x.heapSampler,processRss:x.processRss,cache:x.cache}))))});
