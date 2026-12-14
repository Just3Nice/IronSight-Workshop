'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const {performance}=require('node:perf_hooks');
const root=path.resolve(__dirname,'..'),archive=path.resolve(process.argv[2]||'');
const channel=process.env.WORKSHOP_BROWSER||'chrome';
const report={schema:2,sha:process.env.GITHUB_SHA||null,headSha:process.env.WORKSHOP_HEAD_SHA||null,channel,environment:'headless SwiftShader; same pinned local archive',status:'FAIL',runs:[]};
const ids=['acr','v-acr-33133','v-ak47-33058','custom-qbz95-ice-final'];
const output=path.join(__dirname,'cache-benchmark-'+channel+'.json');
function instrument(name){
 const file=path.join(root,name),s=fs.readFileSync(file,'utf8'),anchor='async function read94(row,file){';
 assert.equal(s.split(anchor).length,2,'one read94 anchor');
 // The injected probe is available only in temporary test HTML, not the distributed build.
 const hook="window.__cacheBench104={async read(id){const row=rows94.find(r=>r.id===id),file=files94.get(id);if(!row||!file)throw Error('missing fixture '+id);const t=performance.now();const v=await read94(row,file);if(!v)throw Error('empty fixture '+id);return {id,ms:performance.now()-t,bytes:row.bytes}},clear(){if(typeof verifiedReads104!=='undefined')verifiedReads104.clear()},stats(){return typeof verifiedReads104==='undefined'?null:verifiedReads104.stats()}};\n";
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
async function run(browser,label,name){
 const temp=instrument(name),ctx=await browser.newContext({viewport:{width:1366,height:850}}),page=await ctx.newPage();
 const record={label,errors:[],status:'FAIL'};report.runs.push(record);
 let heapSampler=null;
 try{
  page.on('pageerror',e=>record.errors.push(e.message));
  const session=await ctx.newCDPSession(page);
  heapSampler=await startHeapSampler(session);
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
  record.heapAfterReads=await heap(session);record.heapSampler=await heapSampler.stop();heapSampler=null;record.cache=await page.evaluate(()=>window.__cacheBench104.stats());
  assert.deepEqual(record.errors,[]);record.status='PASS'
 }finally{if(heapSampler){try{record.heapSampler=await heapSampler.stop()}catch(error){record.heapSamplerStopError=String(error?.message||error)}}await ctx.close();fs.rmSync(temp,{force:true})}
}
(async()=>{
 assert(['chrome','msedge'].includes(channel));assert(fs.statSync(archive).isFile());
 const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  report.browserVersion=browser.version();
  await run(browser,'baseline','Workshop_104.html');
  await run(browser,'lru','Workshop_104_cache_candidate.html');
  report.status='PASS'
 }finally{await browser.close()}
})().catch(e=>{report.status='FAIL';report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.runs.map(x=>({label:x.label,status:x.status,count:x.count,cold:x.cold,warm:x.warm,importMs:x.importMs,preview:x.preview,heapAfterImport:x.heapAfterImport,heapAfterReads:x.heapAfterReads,heapSampler:x.heapSampler,cache:x.cache}))))});
