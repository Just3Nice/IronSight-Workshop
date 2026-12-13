// Supplementary storage/export acceptance for Workshop 0.104.
// Does not replace Blob, File, URL, or IndexedDB; aborts one real IDB transaction.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

const root=path.resolve('..');
const source=path.join(root,'Workshop_104.html');
const tempHtml=path.join(root,'.qa-storage-'+process.pid+'.html');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ws104-storage-'));
const browserName=process.env.WORKSHOP_BROWSER||'chrome';
const LIMIT=64*1024*1024;
const results=[];
const downloads=[];
const errors=[],pageErrors=[];
let context,page;

const sha256=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function record(name,status,detail=''){
 results.push({name,status,detail});
 console.log(status+' '+name+(detail?' · '+detail:''));
}
async function check(name,fn){
 try{record(name,'PASS',await fn()||'')}
 catch(e){record(name,'FAIL',e?.stack||e?.message||String(e))}
}
const click=async selector=>{
 const el=page.locator(selector).first();
 await el.waitFor({state:'visible',timeout:20000});
 await el.evaluate(node=>node.click());
};
async function idle(){
 await page.waitForFunction(()=>!!document.querySelector('#desk104')&&
  !document.querySelector('#desk104').inert&&
  !document.querySelector('#projects').inert&&
  !document.querySelector('main').inert,null,{timeout:60000});
}
async function checkpoint(){
 return page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('workshop-projects',1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   let tx;
   try{tx=db.transaction('drafts','readonly')}
   catch(e){db.close();reject(e);return}
   const get=tx.objectStore('drafts').get('workspace104');
   get.onsuccess=()=>resolve(get.result||null);
   get.onerror=()=>{db.close();reject(get.error)};
   tx.oncomplete=()=>db.close();
   tx.onabort=()=>{db.close();reject(tx.error||Error('checkpoint read aborted'))};
  };
 })).then(value=>JSON.stringify(value));
}
async function layerState(){
 return page.evaluate(()=>{
  const s=storageQA.currentSurface();
  const pixel=c=>c?Array.from(c.getContext('2d').getImageData(9,10,1,1).data):null;
  return {
   selected:s.selected,
   layers:s.layers.map(l=>({
    name:l.name,visible:l.visible,opacity:l.opacity,
    pixels:pixel(l.canvas),mask:pixel(l.mask),
    inverted:!!l.inverted,bypass:!!l.bypass
   }))
  };
 });
}

(async()=>{
 const raw=fs.readFileSync(source,'utf8');
 const marker='installWorkspace100();install101();initCaps();';
 assert(raw.includes(marker),'expected Workshop 0.104 initialization marker not found');
 const instrumented=raw.replace(marker,marker+
  'window.storageQA={startPaint,stopPaint,strokeStart,strokeEnd,paint,currentSurface,'+
  'captureProject,markProject,get dirty(){return projectDirty},get status(){return projectStatus.textContent},errorLabel(){return t("error")},'+
  'get design(){return design}};window.__storageStatusTrail=[];'+
  'new MutationObserver(()=>window.__storageStatusTrail.push(projectStatus.textContent)).observe(projectStatus,{childList:true,characterData:true,subtree:true});');
 assert(instrumented!==raw,'could not add read-only QA hooks');
 fs.writeFileSync(tempHtml,instrumented);

 context=await chromium.launchPersistentContext(profile,{
  channel:browserName,acceptDownloads:true,
  viewport:{width:1440,height:1000},
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
 });
 page=await context.newPage();
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>{const message=e.stack||e.message;errors.push(message);pageErrors.push(message)});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
 page.on('requestfailed',r=>errors.push(r.url().split('/').pop()));
 page.on('download',d=>downloads.push(d.suggestedFilename()));
 page.on('dialog',d=>d.accept());
 await page.goto(pathToFileURL(tempHtml).href);
 await page.waitForSelector('#projects:not([inert])');
 await page.waitForSelector('#desk104');
 await page.waitForFunction(()=>!!window.storageQA);
 await idle();
 console.log('BROWSER '+browserName);
 console.log('USER_AGENT '+await page.evaluate(()=>navigator.userAgent));
 console.log('BASE_SHA '+(process.env.QA_BASE_SHA||'3756b9abd03ca6e49be34a173b9ff215bc3a0b86'));

 // Create one persisted checkpoint before injecting the failure.
 await click('#desk104 [data-act="save"]');
 await page.waitForFunction(()=>document.querySelector('#desk104 [data-act="restore"]')?.hidden===false,
  null,{timeout:30000});
 const originalCheckpoint=await checkpoint();
 assert(originalCheckpoint&&originalCheckpoint!=='null','initial workspace checkpoint was not created');

 // Create one completed ink edit on a genuine 4096x4096 canvas.
 await page.evaluate(()=>storageQA.startPaint());
 await page.evaluate(()=>{
  storageQA.strokeStart();
  const ctx=storageQA.paint.c.getContext('2d');
  ctx.fillStyle='rgb(123,45,67)';
  ctx.fillRect(8,9,5,5);
  storageQA.paint.box=[8,9,13,14];
  storageQA.strokeEnd();
 });
 await page.evaluate(()=>storageQA.stopPaint());
 await page.waitForFunction(()=>storageQA.dirty===true,null,{timeout:15000});
 const dirtySnapshot=await layerState();
 assert.equal(dirtySnapshot.layers.length>=1,true);
 const baselineDownloads=downloads.length;
 const baselinePageErrors=pageErrors.length;

 await check('native IndexedDB abort preserves old checkpoint, dirty flag and download count',async()=>{
  await page.evaluate(()=>{
   window.__qaAbortNext=false;
   window.__qaAbortTriggered=false;
   window.__qaOriginalPut=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){
    const tx=this.transaction;
    const intercept=tx?.db?.name==='workshop-projects'&&this.name==='drafts'&&
     tx.mode==='readwrite'&&args[1]==='workspace104'&&window.__qaAbortNext;
    const request=Reflect.apply(window.__qaOriginalPut,this,args);
    if(intercept){
     window.__qaAbortNext=false;
     try{tx.abort();window.__qaAbortTriggered=true}
     catch(error){window.__qaAbortFailure=String(error)}
    }
    return request;
   };
   window.__qaAbortNext=true;
  });
  await click('#desk104 [data-act="save"]');
  await page.waitForFunction(()=>window.__qaAbortTriggered===true||!!window.__qaAbortFailure,
   null,{timeout:20000});
  await idle();
  const statusTrail=await page.evaluate(()=>window.__storageStatusTrail.slice());
  const errorLabel=await page.evaluate(()=>storageQA.errorLabel());
  assert(statusTrail.some(value=>value.startsWith(errorLabel+' · ')&&!/TypeError|undefined|null/i.test(value)),
   'IndexedDB abort did not produce a normalized user-facing error message: '+JSON.stringify(statusTrail));
  assert.equal(pageErrors.length,baselinePageErrors,
   'IndexedDB abort produced an uncaught browser pageerror: '+pageErrors.slice(baselinePageErrors).join('\n'));
  await page.evaluate(()=>{
   if(window.__qaOriginalPut)IDBObjectStore.prototype.put=window.__qaOriginalPut;
  });
  assert.equal(await page.evaluate(()=>window.__qaAbortTriggered),true,
   'the expected real IndexedDB write transaction was not aborted');
  const afterCheckpoint=await checkpoint();
  assert.equal(afterCheckpoint,originalCheckpoint,'aborted transaction changed the prior saved checkpoint');
  assert.equal(await page.evaluate(()=>storageQA.dirty),true,'dirty state was cleared after failed save');
  assert.equal(downloads.length,baselineDownloads,'failed IndexedDB save started a download');
  return 'real transaction abort; previous workspace104 checkpoint byte-for-byte unchanged; dirty=true; no download';
 });

 await check('native Blob export/import at exactly 64 MiB and blocking at 64 MiB + 1',async()=>{
  const before=await layerState();
  const fixture=await page.evaluate(limit=>{
   storageQA.design.__qaBoundaryPayload='';
   const serialized=()=>JSON.stringify(storageQA.captureProject());
   const base=new Blob([serialized()]).size;
   if(base>=limit)throw Error('base project exceeds the 64 MiB export limit');
   const padding=limit-base;
   storageQA.design.__qaBoundaryPayload='x'.repeat(padding);
   return {size:new Blob([serialized()]).size,padding};
  },LIMIT);
  assert.equal(fixture.size,LIMIT,'native Blob fixture is not exactly 64 MiB');

  const priorDownloads=downloads.length;
  const downloadPromise=page.waitForEvent('download',{timeout:120000});
  await click('#saveProject');
  const download=await downloadPromise;
  assert(download.suggestedFilename().endsWith('.workshop'),'download did not produce a .workshop file');
  const savedFile=path.join(os.tmpdir(),'ws104-native-64MiB-'+process.pid+'.workshop');
  await download.saveAs(savedFile);
  assert.equal(fs.statSync(savedFile).size,LIMIT,'downloaded file size differs from 64 MiB');
  assert.equal(downloads.length,priorDownloads+1);
  const savedHash=sha256(savedFile);

  await page.locator('#projectFile').setInputFiles(savedFile);
  await page.waitForFunction(length=>storageQA.design.__qaBoundaryPayload?.length===length,
   fixture.padding,{timeout:120000});
  await idle();
  assert.deepEqual(await layerState(),before,'import changed the persisted ink layer/mask pixels or structure');
  assert.equal(await page.evaluate(()=>storageQA.dirty),false,'successful native import did not clear dirty state');

  const oneByteOver=await page.evaluate(()=>{
   storageQA.design.__qaBoundaryPayload+='x';
   storageQA.markProject();
   return new Blob([JSON.stringify(storageQA.captureProject())]).size;
  });
  assert.equal(oneByteOver,LIMIT+1,'oversize fixture is not exactly one byte above the limit');
  const downloadCount=downloads.length;
  await click('#saveProject');
  await page.waitForFunction(()=>/64\s*(MiB|МиБ)/i.test(storageQA.status),null,{timeout:20000});
  assert.equal(downloads.length,downloadCount,'oversized export initiated a new download');
  assert.equal(await page.evaluate(()=>storageQA.dirty),true,'oversized export cleared dirty state');
  assert.equal(fs.statSync(savedFile).size,LIMIT,'the previous successful file was overwritten');
  assert.equal(sha256(savedFile),savedHash,'the previous successful file content was changed');
  fs.unlinkSync(savedFile);
  return 'actual .workshop download and re-import at 67,108,864 bytes; +1 blocked; dirty retained; prior file hash intact';
 });

 record('physical GPU','NOT RUN','CI uses SwiftShader; hardware GPU is not exposed to this runner');
 record('user-owned .workshop files near the limit','NOT RUN','No user project fixtures were available; the exact-size file is a generated native-format QA fixture, not a user project');
 record('private PCF/catalog assets','NOT RUN','No private user assets were accessed');

 const summary={
  browser:browserName,
  userAgent:await page.evaluate(()=>navigator.userAgent),
  baseSha:process.env.QA_BASE_SHA||'3756b9abd03ca6e49be34a173b9ff215bc3a0b86',
  results,browserErrors:errors,downloads
 };
 fs.writeFileSync('storage-failure-results-'+browserName+'.json',JSON.stringify(summary,null,2)+'\n');
 console.log('STORAGE_QA_RESULTS '+JSON.stringify(summary));
 if(results.some(x=>x.status==='FAIL')||errors.length)process.exitCode=1;
})().catch(error=>{
 console.error(error?.stack||error?.message||error);
 process.exitCode=1;
}).finally(async()=>{
 try{await page?.evaluate(()=>{if(window.__qaOriginalPut)IDBObjectStore.prototype.put=window.__qaOriginalPut})}catch{}
 try{await context?.close()}catch{}
 try{if(fs.existsSync(tempHtml))fs.unlinkSync(tempHtml)}catch{}
 try{fs.rmSync(profile,{recursive:true,force:true})}catch{}
});
