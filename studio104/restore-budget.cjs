// QA-only real IndexedDB lazy-restore and peak-memory probe.
// Creates 10 texture-bearing project tabs, saves them to native IndexedDB,
// opens a fresh page in the same browser context, restores the set, and verifies
// that only the selected tab is materialized. Every remaining tab is opened once
// to prove on-demand materialization and release of the previous active rasters.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');

const ROOT=path.resolve('..');
const SOURCE=path.join(ROOT,'Workshop_104.html');
const TEMP=path.join(ROOT,'.restore-budget-'+process.pid+'.html');
const BASE_BRANCH_SHA='8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d';
const SIZES=[2048,4096];
const TAB_COUNT=10;
const SAMPLE_X=29,SAMPLE_Y=31;
const MAX_RSS_PEAK_GROWTH_MIB=512;
const MAX_HEAP_PEAK_GROWTH_MIB=256;
const results=[];
const MIME={
 '.html':'text/html; charset=utf-8',
 '.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8',
 '.json':'application/json; charset=utf-8',
 '.png':'image/png',
 '.svg':'image/svg+xml'
};

function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
function startStaticServer(){
 return new Promise((resolve,reject)=>{
  const server=http.createServer((req,res)=>{
   let pathname;
   try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)}
   catch{res.writeHead(400).end();return}
   if(pathname==='/')pathname='/Workshop_104.html';
   const file=pathname==='/Workshop_104.html'?TEMP:path.resolve(ROOT,'.'+pathname);
   const rel=path.relative(ROOT,file);
   if(rel.startsWith('..')||path.isAbsolute(rel)){res.writeHead(403).end();return}
   fs.stat(file,(error,stat)=>{
    if(error||!stat.isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
    fs.createReadStream(file).pipe(res);
   });
  });
  server.once('error',reject);
  server.listen(0,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port+'/Workshop_104.html'}));
 });
}
function rendererRss(processInfo){
 const values=[];
 for(const proc of processInfo.filter(item=>item.type==='renderer')){
  try{
   const status=fs.readFileSync('/proc/'+proc.id+'/status','utf8');
   const match=status.match(/VmRSS:\s+(\d+)/);
   if(match)values.push(Number(match[1])*1024);
  }catch(error){if(error.code!=='ENOENT')throw error}
 }
 assert(values.length,'No Chromium renderer RSS values were available');
 return values.reduce((sum,value)=>sum+value,0);
}
async function measure(rootCdp,pageCdp){
 const info=await rootCdp.send('SystemInfo.getProcessInfo');
 const heap=await pageCdp.send('Runtime.getHeapUsage');
 return {rssBytes:rendererRss(info.processInfo),heapBytes:heap.usedSize};
}
function updatePeak(peak,sample){
 peak.rssBytes=Math.max(peak.rssBytes,sample.rssBytes);
 peak.heapBytes=Math.max(peak.heapBytes,sample.heapBytes);
}
function expectedPixel(seed0,x,y){
 let seed=seed0>>>0;
 const index=y*256+x;
 for(let i=0;i<=index;i++)seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const value=(seed>>>24)&255;
 return [value,(value+seed0*17)&255,(value*3+seed0*11)&255,255];
}
async function instrumentedPage(size){
 const raw=fs.readFileSync(SOURCE,'utf8');
 const init='installWorkspace100();install101();initCaps();';
 const retained=' function retained(){';
 assert(raw.includes(init),'Workshop initialization anchor missing');
 assert(raw.includes(retained),'Document retained() anchor missing');
 assert.equal((raw.match(/const GT = 4096;/g)||[]).length,1,'Texture-size anchor is not unique');
 let html=raw.replace(
  init,
  init+'window.restoreQA104={startPaint,stopPaint,activeInk,markProject,projectImages,get desk(){return desk104},setTitle(value){window.__restoreSetTitle104(value)}};'
 );
 html=html.replace(
  retained,
  'window.__restoreDocs104=docs;window.__restoreCurrent104=()=>current;window.__restoreSetTitle104=value=>{current.title=value};'+retained
 );
 html=html.replace('const GT = 4096;','const GT = '+size+';');
 assert.notEqual(html,raw,'Test page instrumentation did not apply');
 fs.writeFileSync(TEMP,html);
}
async function writeTexture(page,n,size){
 return page.evaluate(async({n,size,x,y})=>{
  await window.restoreQA104.startPaint();
  const layer=window.restoreQA104.activeInk();
  if(!layer?.canvas||layer.canvas.width!==size||layer.canvas.height!==size)
   throw Error('Active texture canvas does not match expected dimensions');
  const tile=document.createElement('canvas');
  tile.width=256;tile.height=256;
  const tx=tile.getContext('2d',{willReadFrequently:true});
  const image=tx.createImageData(256,256);
  let seed=(n*2654435761)>>>0;
  for(let i=0;i<image.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const value=(seed>>>24)&255;
   image.data[i]=value;
   image.data[i+1]=(value+n*17)&255;
   image.data[i+2]=(value*3+n*11)&255;
   image.data[i+3]=255;
  }
  tx.putImageData(image,0,0);
  const ctx=layer.canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.globalCompositeOperation='copy';
  ctx.fillStyle=ctx.createPattern(tile,'repeat');
  ctx.fillRect(0,0,size,size);
  ctx.globalCompositeOperation='source-over';
  window.restoreQA104.projectImages.delete(layer.canvas);
  window.restoreQA104.stopPaint();
  window.restoreQA104.setTitle('qa-restore-'+n);
  return [...layer.canvas.getContext('2d',{willReadFrequently:true}).getImageData(x,y,1,1).data];
 },{n,size,x:SAMPLE_X,y:SAMPLE_Y});
}
async function stateSnapshot(page){
 return page.evaluate(()=>{
  const docs=window.__restoreDocs104;
  const current=window.__restoreCurrent104();
  const saved=docs.filter(doc=>/^qa-restore-\d+$/.test(doc.title));
  const serialized=saved.filter(doc=>!!doc.data);
  const materialized=saved.filter(doc=>doc.data===null);
  const payloads=serialized.map(doc=>{
   const record=doc.data?.surfaces?.find(surface=>surface.gun===doc.data.active);
   return record?.layers?.[0]?.pixels||null;
  });
  const retained=window.restoreQA104.desk.retained();
  return {
   documentCount:docs.length,
   savedTabCount:saved.length,
   currentTitle:current?.title||'',
   currentIsSaved:saved.includes(current),
   materializedSavedTabs:materialized.length,
   serializedSavedTabs:serialized.length,
   serializedTextureCount:payloads.filter(value=>typeof value==='string'&&value.startsWith('data:image/png;base64,')).length,
   uniqueSerializedTextures:new Set(payloads.filter(Boolean)).size,
   missingSerializedTextures:payloads.filter(value=>typeof value!=='string'||!value.startsWith('data:image/png;base64,')).length,
   inactivePictures:docs.filter(doc=>doc!==current).reduce((sum,doc)=>sum+(doc.pics?.size||0),0),
   inactiveRasters:retained.rasters,
   inactiveRasterBytes:retained.bytes,
   activeCanvasBytes:window.restoreQA104.activeInk().canvas.width*window.restoreQA104.activeInk().canvas.height*4
  };
 });
}
async function openSavedTab(page,title){
 const id=await page.evaluate(title=>{
  const doc=window.__restoreDocs104.find(item=>item.title===title);
  if(!doc)throw Error('Saved tab not found: '+title);
  return doc.id;
 },title);
 await page.locator('#desk104 [data-doc="'+id+'"]').click();
 await page.waitForFunction(title=>
  window.__restoreCurrent104()?.title===title&&
  !document.querySelector('#desk104').inert,title);
}
async function runSize(size,serverUrl){
 const browser=await chromium.launch({
  channel:'chrome',
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
 });
 let context;
 let sampling=false,sampleLoop=null;
 try{
  await instrumentedPage(size);
  context=await browser.newContext({viewport:{width:1440,height:1000}});
  let page=await context.newPage();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.stack||error.message));
  page.on('crash',()=>errors.push('renderer crash'));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,400))});
  page.on('requestfailed',request=>errors.push('requestfailed '+request.url()+' '+request.failure()?.errorText));
  await page.goto(serverUrl);
  await page.waitForSelector('#projects:not([inert])');
  await page.waitForSelector('#desk104:not([inert])');
  await page.waitForFunction(()=>!!window.restoreQA104&&!!window.__restoreDocs104);

  const expected=new Map();
  for(let n=1;n<=TAB_COUNT;n++){
   if(n>1){
    await page.locator('#desk104 [data-act="copy"]').click();
    await page.waitForFunction(count=>document.querySelectorAll('#desk104 [role="tab"]').length===count&&
      !document.querySelector('#desk104').inert,n);
   }
   const pixel=await writeTexture(page,n,size);
   expected.set('qa-restore-'+n,pixel);
  }
  assert.equal(await page.locator('#desk104 [role="tab"]').count(),TAB_COUNT);
  assert.deepEqual(await page.evaluate(()=>window.__restoreDocs104.map(doc=>doc.title)),
   Array.from({length:TAB_COUNT},(_,i)=>'qa-restore-'+(i+1)));
  await page.locator('#desk104 [data-act="save"]').click();
  await page.waitForFunction(()=>!document.querySelector('#desk104 [data-act="restore"]').hidden);

  // Force a true page reload in the same BrowserContext. The native IndexedDB
  // checkpoint must survive destruction and recreation of the page JS context.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('#desk104:not([inert])');
  await page.waitForFunction(()=>!document.querySelector('#desk104 [data-act="restore"]').hidden);

  const rootCdp=await browser.newBrowserCDPSession();
  const pageCdp=await context.newCDPSession(page);
  await pageCdp.send('Runtime.enable');
  await pageCdp.send('HeapProfiler.enable');
  await pageCdp.send('HeapProfiler.collectGarbage');
  const baseline=await measure(rootCdp,pageCdp);
  const peak={rssBytes:baseline.rssBytes,heapBytes:baseline.heapBytes};
  const samples=[];
  sampling=true;
  sampleLoop=(async()=>{
   while(sampling){
    try{
     const sample=await measure(rootCdp,pageCdp);
     samples.push(sample);updatePeak(peak,sample);
    }catch(error){errors.push('memory sample: '+(error.message||String(error)))}
    await delay(70);
   }
   try{
    const sample=await measure(rootCdp,pageCdp);
    samples.push(sample);updatePeak(peak,sample);
   }catch(error){errors.push('final memory sample: '+(error.message||String(error)))}
  })();

  await page.locator('#desk104 [data-act="restore"]').click();
  await page.waitForFunction(()=>!document.querySelector('#desk104').inert&&
   document.querySelectorAll('#desk104 [role="tab"]').length===TAB_COUNT+1&&
   window.__restoreDocs104.filter(doc=>/^qa-restore-\d+$/.test(doc.title)).length===TAB_COUNT,
   null,{timeout:180000});
  sampling=false;
  await sampleLoop;
  await pageCdp.send('HeapProfiler.collectGarbage');
  const afterRestore=await measure(rootCdp,pageCdp);
  updatePeak(peak,afterRestore);
  let snapshot=await stateSnapshot(page);
  assert.equal(snapshot.documentCount,TAB_COUNT+1,'Restore should append ten saved tabs to the fresh default tab');
  assert.equal(snapshot.savedTabCount,TAB_COUNT);
  assert.equal(snapshot.currentTitle,'qa-restore-10','Restore did not activate the saved active tab');
  assert.equal(snapshot.materializedSavedTabs,1,'Restore eagerly materialized more than the selected saved tab');
  assert.equal(snapshot.serializedSavedTabs,TAB_COUNT-1);
  assert.equal(snapshot.serializedTextureCount,TAB_COUNT-1,'Inactive tabs do not retain serialized texture payloads');
  assert.equal(snapshot.uniqueSerializedTextures,TAB_COUNT-1,'Inactive tab textures are not independent');
  assert.equal(snapshot.missingSerializedTextures,0,'A restored tab has no serialized texture');
  assert.equal(snapshot.inactivePictures,0);
  assert.equal(snapshot.inactiveRasters,0,'Decoded rasters are retained by inactive tabs after Restore');
  assert.equal(snapshot.inactiveRasterBytes,0,'Inactive raster bytes remain after Restore');
  assert.equal(snapshot.activeCanvasBytes,size*size*4);

  // Walk every saved document. Exactly one saved document must be materialized
  // at a time; the previous active document must become serialized on switch.
  const activationResults=[];
  for(let n=1;n<=TAB_COUNT;n++){
   const title='qa-restore-'+n;
   await openSavedTab(page,title);
   const actual=await page.evaluate(({x,y})=>
    [...window.restoreQA104.activeInk().canvas.getContext('2d',{willReadFrequently:true}).getImageData(x,y,1,1).data],
    {x:SAMPLE_X,y:SAMPLE_Y});
   assert.deepEqual(actual,expected.get(title),'Texture pixels changed while lazily opening '+title);
   await pageCdp.send('HeapProfiler.collectGarbage');
   const mem=await measure(rootCdp,pageCdp);
   updatePeak(peak,mem);
   snapshot=await stateSnapshot(page);
   assert.equal(snapshot.materializedSavedTabs,1,'More than one saved document is materialized after opening '+title);
   assert.equal(snapshot.serializedSavedTabs,TAB_COUNT-1);
   assert.equal(snapshot.serializedTextureCount,TAB_COUNT-1);
   assert.equal(snapshot.missingSerializedTextures,0);
   assert.equal(snapshot.inactiveRasters,0,'Inactive rasters retained after switching to '+title);
   assert.equal(snapshot.inactiveRasterBytes,0);
   assert.equal(snapshot.activeCanvasBytes,size*size*4);
   activationResults.push({title,rssMiB:+(mem.rssBytes/1048576).toFixed(1),heapMiB:+(mem.heapBytes/1048576).toFixed(1),activePixel:actual.join(',')});
   assert.deepEqual(errors,[],'Browser errors during lazy restore: '+errors.join('\n'));
  }
  const rssGrowth=peak.rssBytes-baseline.rssBytes;
  const heapGrowth=peak.heapBytes-baseline.heapBytes;
  const summary={
   size,tabs:TAB_COUNT,
   baselineRssMiB:+(baseline.rssBytes/1048576).toFixed(1),
   peakRssMiB:+(peak.rssBytes/1048576).toFixed(1),
   peakRssGrowthMiB:+(rssGrowth/1048576).toFixed(1),
   baselineHeapMiB:+(baseline.heapBytes/1048576).toFixed(1),
   peakHeapMiB:+(peak.heapBytes/1048576).toFixed(1),
   peakHeapGrowthMiB:+(heapGrowth/1048576).toFixed(1),
   maxRssPeakGrowthMiB:MAX_RSS_PEAK_GROWTH_MIB,
   maxHeapPeakGrowthMiB:MAX_HEAP_PEAK_GROWTH_MIB,
   sampleCount:samples.length,
   postRestore:snapshot,
   activations:activationResults,
   withinBudget:rssGrowth<=MAX_RSS_PEAK_GROWTH_MIB*1048576&&heapGrowth<=MAX_HEAP_PEAK_GROWTH_MIB*1048576
  };
  results.push(summary);
  console.log('RESTORE_MEMORY_SUMMARY '+JSON.stringify(summary));
  assert(summary.withinBudget,'Lazy restore peak memory exceeded the QA budget: '+JSON.stringify(summary));
  assert.deepEqual(errors,[],'Browser errors during restore scenario: '+errors.join('\n'));
  await page.close();
 }finally{
  sampling=false;
  if(sampleLoop)await sampleLoop.catch(()=>{});
  if(context)await context.close();
  await browser.close();
 }
}
(async()=>{
 const server=await startStaticServer();
 try{
  if(process.env.QA_BASE_SHA&&process.env.QA_BASE_SHA!==BASE_BRANCH_SHA)
   throw new Error('Unexpected PR base SHA: '+process.env.QA_BASE_SHA+'; expected '+BASE_BRANCH_SHA);
  for(const size of SIZES)await runSize(size,server.url);
  const output={
   baseBranchSha:BASE_BRANCH_SHA,
   ciSha:process.env.GITHUB_SHA||'local',
   ciHeadSha:process.env.QA_HEAD_SHA||'',
   ciBaseSha:process.env.QA_BASE_SHA||'',
   browser:'Chrome headless / SwiftShader',
   mode:'native IndexedDB; page.reload() within the same BrowserContext',
   tabs:TAB_COUNT,
   sizes:SIZES,
   results,
   status:'PASS'
  };
  fs.writeFileSync('restore-budget-results.json',JSON.stringify(output,null,2)+'\n');
  console.log('RESTORE_MEMORY_FINAL '+JSON.stringify(output));
 }catch(error){
  const output={
   baseBranchSha:BASE_BRANCH_SHA,
   ciSha:process.env.GITHUB_SHA||'local',
   ciHeadSha:process.env.QA_HEAD_SHA||'',
   ciBaseSha:process.env.QA_BASE_SHA||'',
   browser:'Chrome headless / SwiftShader',
   mode:'native IndexedDB; page.reload() within the same BrowserContext',
   tabs:TAB_COUNT,sizes:SIZES,results,status:'FAIL',
   error:error.stack||error.message||String(error)
  };
  try{fs.writeFileSync('restore-budget-results.json',JSON.stringify(output,null,2)+'\n')}catch{}
  console.error(error.stack||error.message||String(error));
  process.exitCode=1;
 }finally{
  try{fs.rmSync(TEMP,{force:true})}catch{}
  await new Promise((resolve,reject)=>server.server.close(error=>error?reject(error):resolve()));
 }
})();
