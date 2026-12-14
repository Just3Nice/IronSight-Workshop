// Verify lazy project restoration and sample peak renderer memory during restore.
// QA-only instrumentation is injected into a disposable copy of Workshop_104.html.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

const source=path.resolve('../Workshop_104.html');
const temp=path.resolve('../.lazy-restore-'+process.pid+'.html');
const BASE_SHA=process.env.GITHUB_SHA||'8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d';
const SIZES=[2048,4096];
const TAB_COUNTS=[3,5,10];
const MIB=1024*1024;
const results=[];

function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
function readRendererRss(processInfo){
  let total=0,count=0;
  for(const proc of processInfo.filter(x=>x.type==='renderer')){
    try{
      const status=fs.readFileSync('/proc/'+proc.id+'/status','utf8');
      const match=status.match(/VmRSS:\s+(\d+)/);
      if(match){total+=Number(match[1])*1024;count++}
    }catch(error){if(error.code!=='ENOENT')throw error}
  }
  assert(count,'No renderer RSS measurements were available');
  return total;
}
async function sampleMemory(root,cdp){
  const info=await root.send('SystemInfo.getProcessInfo');
  const heap=await cdp.send('Runtime.getHeapUsage');
  return {
    time:Date.now(),
    rendererRssBytes:readRendererRss(info.processInfo),
    jsHeapUsedBytes:heap.usedSize
  };
}
async function readSavedPack(page){
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('workshop-projects',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('drafts','readonly');
      const get=tx.objectStore('drafts').get('workspace104');
      get.onsuccess=()=>resolve(get.result);
      get.onerror=()=>reject(get.error);
      tx.oncomplete=()=>db.close();
    };
  }));
}
function instrument(raw,size){
  const init='installWorkspace100();install101();initCaps();';
  const prepare='async function prepareProject(data) {';
  const projectCanvas='async function projectCanvas(src, size) {';
  const expose='  importData:(data,title)=>run(()=>activate(make(data,title),true),true)};';
  assert(raw.includes(init),'Workshop initialization marker not found');
  assert(raw.includes(prepare),'prepareProject marker not found');
  assert(raw.includes(projectCanvas),'projectCanvas marker not found');
  assert(raw.includes(expose),'tabs.js probe marker not found');
  let html=raw.replace(init,init+'window.__lazyPrepareCalls104=0;window.__lazyProjectCanvasCalls104=0;');
  html=html.replace(prepare,prepare+
    '\n  window.__lazyPrepareCalls104++;'+
    '\n  (window.__lazyPrepareLog104??=[]).push(data?.active||"unknown");');
  html=html.replace(projectCanvas,projectCanvas+
    '\n  window.__lazyProjectCanvasCalls104++;'+
    '\n  (window.__lazyProjectCanvasLog104??=[]).push(size);');
  html=html.replace(expose,expose+
    '\n  window.__lazyRestoreProbe104={'+
    'get docs(){return docs},get current(){return current},get desk(){return desk104},'+
    'get restore(){return restore},startPaint,stopPaint,activeInk,markProject,projectImages};');
  html=html.replace('const GT = 4096;','const GT = '+size+';');
  return html;
}
async function createSavedSet(page,size,count){
  for(let index=1;index<=count;index++){
    if(index>1){
      await page.locator('#desk104 [data-act="copy"]').click();
      await page.waitForFunction(n=>window.__lazyRestoreProbe104.docs.length===n,index);
      await page.waitForFunction(()=>!document.querySelector('#desk104').inert);
    }
    await page.evaluate(async({index,size})=>{
      const probe=window.__lazyRestoreProbe104;
      await probe.startPaint();
      const canvas=probe.activeInk().canvas;
      if(canvas.width!==size||canvas.height!==size)
        throw new Error('Unexpected canvas '+canvas.width+'x'+canvas.height);
      const tile=document.createElement('canvas');
      tile.width=256;tile.height=256;
      const ctx=tile.getContext('2d',{willReadFrequently:true});
      const image=ctx.createImageData(256,256);
      let seed=(index*2654435761)>>>0;
      for(let i=0;i<image.data.length;i+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const v=(seed>>>24)&255;
        image.data[i]=v;
        image.data[i+1]=(v+index*19)&255;
        image.data[i+2]=(v*5+index*7)&255;
        image.data[i+3]=255;
      }
      ctx.putImageData(image,0,0);
      const target=canvas.getContext('2d');
      target.globalCompositeOperation='copy';
      target.fillStyle=target.createPattern(tile,'repeat');
      target.fillRect(0,0,size,size);
      target.globalCompositeOperation='source-over';
      probe.projectImages.delete(canvas);
      probe.stopPaint();
      probe.markProject();
    },{index,size});
  }
  await page.locator('#desk104 [data-act="save"]').click();
  await page.waitForSelector('#desk104 [data-act="restore"]:visible',{timeout:90000});
  const pack=await readSavedPack(page);
  assert(pack&&Array.isArray(pack.records),'Saved tab pack is missing');
  assert.equal(pack.records.length,count,'Saved record count mismatch');
  const records=pack.records.map((record,index)=>{
    const surfaces=record.data?.surfaces;
    assert(Array.isArray(surfaces)&&surfaces.length>0,'Record '+index+' has no saved surface');
    const pixels=surfaces.flatMap(surface=>surface.layers||[]).map(layer=>layer.pixels);
    assert(pixels.length>0&&pixels.every(value=>typeof value==='string'&&value.startsWith('data:image/png;base64,')),
      'Record '+index+' has no serialized PNG layer');
    return {pngCount:pixels.length,pngChars:pixels.reduce((sum,value)=>sum+value.length,0)};
  });
  return {
    active:pack.active,
    records:pack.records.length,
    serializedPngCount:records.reduce((sum,x)=>sum+x.pngCount,0),
    serializedPngCharacters:records.reduce((sum,x)=>sum+x.pngChars,0)
  };
}
async function runCase(browser,root,raw,size,count){
  fs.writeFileSync(temp,instrument(raw,size));
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  let page;
  try{
    page=await context.newPage();
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack||error.message));
    page.on('crash',()=>errors.push('renderer crash'));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,300))});
    await page.goto(pathToFileURL(temp).href);
    await page.waitForSelector('#projects:not([inert])');
    await page.waitForSelector('#desk104:not([inert])');
    await page.waitForFunction(()=>!!window.__lazyRestoreProbe104);
    const saved=await createSavedSet(page,size,count);
    assert.equal(await page.locator('#desk104 [role="tab"]').count(),count);

    // Reload into a clean single-project session. The saved set remains in IndexedDB.
    await page.reload();
    await page.waitForSelector('#projects:not([inert])');
    await page.waitForSelector('#desk104:not([inert])');
    await page.waitForSelector('#desk104 [data-act="restore"]:visible',{timeout:90000});
    await page.evaluate(()=>{
      window.__lazyPrepareCalls104=0;
      window.__lazyProjectCanvasCalls104=0;
      window.__lazyPrepareLog104=[];
      window.__lazyProjectCanvasLog104=[];
    });
    const cdp=await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    const baseline=await sampleMemory(root,cdp);
    const samples=[baseline];
    let sampling=true,samplerError=null;
    const sampler=(async()=>{
      while(sampling){
        try{samples.push(await sampleMemory(root,cdp))}
        catch(error){samplerError=error;sampling=false;break}
        await delay(35);
      }
    })();
    await page.locator('#desk104 [data-act="restore"]').click();
    await page.waitForFunction(count=>{
      const probe=window.__lazyRestoreProbe104;
      return probe&&probe.docs.length===count+1&&
        !document.querySelector('#desk104').inert&&
        !document.querySelector('#projects').inert;
    },count,{timeout:180000});
    await delay(100);
    samples.push(await sampleMemory(root,cdp));
    sampling=false;
    await sampler;
    if(samplerError)throw samplerError;
    assert.deepEqual(errors,[],'Browser errors during lazy restore: '+errors.join('\n'));

    await page.evaluate(count=>{window.__expectedLazyCount104=count},count);
    const state=await page.evaluate(()=>{
      const probe=window.__lazyRestoreProbe104;
      const incoming=probe.docs.slice(-window.__expectedLazyCount104);
      const current=probe.current;
      const inactive=incoming.filter(doc=>doc!==current);
      return {
        docs:probe.docs.length,
        incoming:incoming.length,
        currentDataCleared:current.data===null,
        activeCanvas:{width:probe.activeInk().canvas.width,height:probe.activeInk().canvas.height},
        inactiveHasData:inactive.every(doc=>!!doc.data),
        inactiveHasPng:inactive.every(doc=>(doc.data?.surfaces||[]).some(surface=>
          (surface.layers||[]).some(layer=>typeof layer.pixels==='string'&&layer.pixels.startsWith('data:image/png;base64,')))),
        inactiveSerializedChars:inactive.reduce((sum,doc)=>sum+(doc.data?.surfaces||[]).flatMap(s=>s.layers||[])
          .reduce((n,layer)=>n+(typeof layer.pixels==='string'?layer.pixels.length:0),0),0),
        retained:probe.desk.retained(),
        prepareCalls:window.__lazyPrepareCalls104,
        prepareLog:window.__lazyPrepareLog104,
        projectCanvasCalls:window.__lazyProjectCanvasCalls104,
        projectCanvasLog:window.__lazyProjectCanvasLog104
      };
    });
    assert.equal(state.docs,count+1,'Unexpected restored tab count');
    assert.equal(state.incoming,count,'Incoming tab count mismatch');
    assert(state.currentDataCleared,'Active project was not materialized');
    assert.deepEqual(state.activeCanvas,{width:size,height:size});
    assert(state.inactiveHasData&&state.inactiveHasPng,'Inactive projects lost serialized PNG data');
    assert.equal(state.retained.rasters,0,'Inactive restore retained decoded rasters');
    assert.equal(state.retained.bytes,0,'Inactive restore retained decoded raster bytes');
    assert.equal(state.prepareCalls,1,'Restore prepared more than one project: '+JSON.stringify(state.prepareLog));
    assert.equal(state.projectCanvasCalls,1,'Restore decoded more than one project surface: '+JSON.stringify(state.projectCanvasLog));

    const peakRss=Math.max(...samples.map(item=>item.rendererRssBytes));
    const peakHeap=Math.max(...samples.map(item=>item.jsHeapUsedBytes));
    const peakRssDelta=Math.max(0,peakRss-baseline.rendererRssBytes);
    const peakHeapDelta=Math.max(0,peakHeap-baseline.jsHeapUsedBytes);
    const maxRssDeltaMiB=size===2048?300:500;
    const maxHeapDeltaMiB=size===2048?192:256;
    const result={
      size,tabs:count,saved,
      baselineRssMiB:+(baseline.rendererRssBytes/MIB).toFixed(1),
      peakRssMiB:+(peakRss/MIB).toFixed(1),
      peakRssDeltaMiB:+(peakRssDelta/MIB).toFixed(1),
      baselineHeapMiB:+(baseline.jsHeapUsedBytes/MIB).toFixed(1),
      peakHeapMiB:+(peakHeap/MIB).toFixed(1),
      peakHeapDeltaMiB:+(peakHeapDelta/MIB).toFixed(1),
      samples:samples.length,
      prepareCalls:state.prepareCalls,
      projectCanvasCalls:state.projectCanvasCalls,
      restoredInactiveTabs:count-1,
      inactiveSerializedChars:state.inactiveSerializedChars,
      inactiveRuntimeRasters:state.retained.rasters,
      inactiveRuntimeRasterBytes:state.retained.bytes,
      activeCanvasBytes:size*size*4,
      maxRssDeltaMiB,maxHeapDeltaMiB,
      withinBudget:peakRssDelta<=maxRssDeltaMiB*MIB&&peakHeapDelta<=maxHeapDeltaMiB*MIB
    };
    results.push(result);
    console.log('LAZY_RESTORE '+JSON.stringify(result));
    assert(result.withinBudget,'Peak memory exceeded lazy restore budget: '+JSON.stringify(result));

    // Switching to two inactive restored tabs should materialize only the selected document.
    const targets=await page.evaluate(()=>{
      const probe=window.__lazyRestoreProbe104;
      return probe.docs.slice(-window.__expectedLazyCount104)
        .filter(doc=>doc!==probe.current).slice(0,2).map(doc=>doc.id);
    });
    assert(targets.length>=2,'Need at least two inactive tabs for lazy activation coverage');
    for(const id of targets){
      await page.evaluate(()=>{
        window.__lazyPrepareCalls104=0;
        window.__lazyProjectCanvasCalls104=0;
        window.__lazyPrepareLog104=[];
        window.__lazyProjectCanvasLog104=[];
      });
      await page.locator('#desk104 [role="tab"][data-doc="'+id+'"]').click();
      await page.waitForFunction(id=>{
        const probe=window.__lazyRestoreProbe104;
        return probe.current.id===id&&!document.querySelector('#desk104').inert;
      },id,{timeout:120000});
      const switched=await page.evaluate(()=>{
        const probe=window.__lazyRestoreProbe104;
        const current=probe.current;
        const inactive=probe.docs.filter(doc=>doc!==current);
        return {
          currentDataCleared:current.data===null,
          currentCanvas:{width:probe.activeInk().canvas.width,height:probe.activeInk().canvas.height},
          prepareCalls:window.__lazyPrepareCalls104,
          projectCanvasCalls:window.__lazyProjectCanvasCalls104,
          retained:probe.desk.retained(),
          inactiveSerialized:inactive.every(doc=>!!doc.data)
        };
      });
      assert(switched.currentDataCleared,'Activated tab still carries serialized data');
      assert.deepEqual(switched.currentCanvas,{width:size,height:size});
      assert.equal(switched.prepareCalls,1,'Switch eagerly prepared multiple projects');
      assert.equal(switched.projectCanvasCalls,1,'Switch decoded more than target surfaces');
      assert.equal(switched.retained.rasters,0,'Inactive tabs retained decoded rasters after switch');
      assert.equal(switched.retained.bytes,0,'Inactive tabs retained raster bytes after switch');
      assert(switched.inactiveSerialized,'A non-current tab lost its serialized project');
    }
    assert.deepEqual(errors,[],'Browser errors after lazy tab switches: '+errors.join('\n'));
  }finally{
    await context.close();
  }
}
(async()=>{
  const raw=fs.readFileSync(source,'utf8');
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const root=await browser.newBrowserCDPSession();
    for(const size of SIZES){
      for(const count of TAB_COUNTS){
        console.log('START_LAZY_RESTORE '+JSON.stringify({size,tabs:count}));
        await runCase(browser,root,raw,size,count);
      }
    }
  }finally{
    await browser.close();
    try{fs.rmSync(temp,{force:true})}catch{}
  }
})().then(()=>{
  const output={
    testedSha:BASE_SHA,
    browser:'Chrome headless / SwiftShader',
    sizes:SIZES,
    tabCounts:TAB_COUNTS,
    results,
    status:'PASS'
  };
  fs.writeFileSync('lazy-restore-results.json',JSON.stringify(output,null,2)+'\n');
  console.log('LAZY_RESTORE_FINAL '+JSON.stringify(output));
}).catch(error=>{
  const output={
    testedSha:BASE_SHA,
    browser:'Chrome headless / SwiftShader',
    sizes:SIZES,
    tabCounts:TAB_COUNTS,
    results,
    status:'FAIL',
    error:error.stack||error.message||String(error)
  };
  try{fs.writeFileSync('lazy-restore-results.json',JSON.stringify(output,null,2)+'\n')}catch{}
  console.error(error.stack||error.message||error);
  process.exitCode=1;
});
