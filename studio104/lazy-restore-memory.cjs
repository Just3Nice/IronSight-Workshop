// Independent QA: measure real IndexedDB checkpoint restore and lazy materialization.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

const BASE_HEAD_SHA='8ffa30ee02c13ea6f7f3293f4de3d83fdbfc151d';
const SOURCE=path.resolve('../Workshop_104.html');
const TEMP_HTML=path.resolve('../.lazy-restore-'+process.pid+'.html');
const PROFILE_ROOT=fs.mkdtempSync(path.join(os.tmpdir(),'ws104-lazy-restore-'));
const SIZES=[2048,4096];
const TAB_COUNTS=[3,5,10];
const MAX_RESTORE_RSS_GROWTH_MIB=500;
const MAX_RESTORE_HEAP_GROWTH_MIB=256;
const results=[];

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function readRendererRss(processInfo){
  const values=[];
  for(const proc of processInfo.filter(x=>x.type==='renderer')){
    try{
      const status=fs.readFileSync('/proc/'+proc.id+'/status','utf8');
      const match=status.match(/VmRSS:\s+(\d+)/);
      if(match)values.push(Number(match[1])*1024);
    }catch(error){
      if(error.code!=='ENOENT')throw error;
    }
  }
  assert(values.length,'No Chrome renderer RSS measurement available');
  return values.reduce((sum,n)=>sum+n,0);
}
async function metrics(browserSession,pageSession){
  const info=await browserSession.send('SystemInfo.getProcessInfo');
  const heap=await pageSession.send('Runtime.getHeapUsage');
  return {rendererRssBytes:readRendererRss(info.processInfo),jsHeapUsedBytes:heap.usedSize};
}
function instrument(source,size){
  const init='installWorkspace100();install101();initCaps();';
  const prepare='async function prepareProject(data) {';
  const validate='function validateProjectLimits104(data) {';
  const canvas='async function projectCanvas(src, size) {';
  const restore=' async function restore(){';
  const restoreEnd='  await activate(chosen);docs.push(...incoming)\n }\n const handlers={';
  const tabsHook=" $('#language60').addEventListener('change',()=>{refresh();if(paint.on)renderInk()});refresh();";
  for(const marker of [init,prepare,validate,canvas,restore,restoreEnd,tabsHook]){
    assert(source.includes(marker),'Instrumentation marker missing: '+marker.slice(0,80));
  }
  let output=source.replace('const GT = 4096;','const GT = '+size+';');
  output=output.replace(init,init+'window.__qaPaint104={startPaint,stopPaint,activeInk,markProject,projectImages};');
  output=output.replace(prepare,prepare+'\n  window.__qaPrepareCalls104=(window.__qaPrepareCalls104||0)+1;');
  output=output.replace(validate,validate+'\n  window.__qaValidateCalls104=(window.__qaValidateCalls104||0)+1;');
  output=output.replace(canvas,canvas+'\n  window.__qaProjectCanvasCalls104=(window.__qaProjectCanvasCalls104||0)+1;');
  output=output.replace(restore,
    ' async function restore(){\n  window.__qaRestoreStarted104=performance.now();window.__qaRestoreDone104=false;\n  try{');
  output=output.replace(restoreEnd,
    '  await activate(chosen);docs.push(...incoming)\n  }finally{\n   window.__qaRestoreDone104=true;\n   window.__qaRestoreElapsed104=performance.now()-window.__qaRestoreStarted104;\n  }\n }\n const handlers={');
  output=output.replace(tabsHook,
    " window.__qaWorkspace104={get docs(){return docs},get current(){return current},retained,save,restore,refresh};\n"+tabsHook);
  assert.notEqual(output,source,'No instrumentation was applied');
  return output;
}
async function launchProfile(profile){
  const context=await chromium.launchPersistentContext(profile,{
    channel:'chrome',
    headless:true,
    viewport:{width:1440,height:1000},
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  });
  const page=context.pages()[0]||await context.newPage();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.stack||error.message));
  page.on('crash',()=>errors.push('renderer crash'));
  page.on('console',message=>{
    if(message.type()==='error')errors.push(message.text().slice(0,300));
  });
  await page.goto(pathToFileURL(TEMP_HTML).href);
  await page.waitForSelector('#projects:not([inert])');
  await page.waitForSelector('#desk104:not([inert])');
  await page.waitForFunction(()=>!!window.__qaPaint104&&!!window.__qaWorkspace104);
  return {context,page,errors};
}
async function prepareCheckpoint(size,count,profile){
  const {context,page,errors}=await launchProfile(profile);
  const expected={};
  try{
    await page.waitForSelector('#glLoading',{state:'hidden'});
    for(let n=1;n<=count;n++){
      if(n>1){
        await page.locator('#desk104 [data-act="copy"]').click();
        await page.waitForFunction(expected=>document.querySelectorAll('#desk104 [role="tab"]').length===expected,n);
      }
      const pixel=await page.evaluate(async({n,size})=>{
        await window.__qaPaint104.startPaint();
        const canvas=window.__qaPaint104.activeInk().canvas;
        if(canvas.width!==size||canvas.height!==size)
          throw Error('Surface is not '+size+'x'+size+': '+canvas.width+'x'+canvas.height);
        const tile=document.createElement('canvas');tile.width=256;tile.height=256;
        const ctx=tile.getContext('2d',{willReadFrequently:true});
        const image=ctx.createImageData(256,256);
        let seed=(n*2654435761)>>>0;
        for(let i=0;i<image.data.length;i+=4){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const v=(seed>>>24)&255;
          image.data[i]=v;
          image.data[i+1]=(v+n*17)&255;
          image.data[i+2]=(v*3+n*11)&255;
          image.data[i+3]=255;
        }
        ctx.putImageData(image,0,0);
        const expected=Array.from(ctx.getImageData(2,2,1,1).data);
        const target=canvas.getContext('2d');
        target.globalCompositeOperation='copy';
        target.fillStyle=target.createPattern(tile,'repeat');
        target.fillRect(0,0,size,size);
        target.globalCompositeOperation='source-over';
        window.__qaPaint104.projectImages.delete(canvas);
        window.__qaPaint104.stopPaint();
        window.__qaPaint104.markProject();
        const current=window.__qaWorkspace104.current;
        current.title='QA-'+n;
        window.__qaWorkspace104.refresh();
        return expected;
      },{n,size});
      expected['QA-'+n]=pixel;
    }
    assert.equal(await page.locator('#desk104 [role="tab"]').count(),count);
    await page.evaluate(async()=>{await window.__qaWorkspace104.save()});
    const saved=await page.evaluate(()=>({
      count:window.__qaWorkspace104.docs.length,
      titles:window.__qaWorkspace104.docs.map(d=>d.title),
      active:window.__qaWorkspace104.current.title
    }));
    assert.equal(saved.count,count);
    assert.equal(saved.active,'QA-'+count);
    assert.deepEqual(errors,[]);
    return expected;
  }finally{
    await context.close();
  }
}
async function restoreCheckpoint(size,count,profile,expected){
  const {context,page,errors}=await launchProfile(profile);
  const browserSession=await context.browser().newBrowserCDPSession();
  const pageSession=await context.newCDPSession(page);
  try{
    await page.waitForSelector('#glLoading',{state:'hidden'});
    await page.waitForFunction(()=>{
      const button=document.querySelector('#desk104 [data-act="restore"]');
      return !!button&&!button.hidden;
    });
    await pageSession.send('HeapProfiler.enable');
    await pageSession.send('HeapProfiler.collectGarbage');
    await page.evaluate(()=>{
      window.__qaPrepareCalls104=0;
      window.__qaValidateCalls104=0;
      window.__qaProjectCanvasCalls104=0;
      window.__qaRestoreStarted104=null;
      window.__qaRestoreDone104=false;
    });
    const before=await metrics(browserSession,pageSession);
    await page.locator('#desk104 [data-act="restore"]').click();
    await page.waitForFunction(()=>window.__qaRestoreStarted104!==null,{timeout:30000});
    let peak={...before},samples=0,done=false;
    const deadline=Date.now()+180000;
    while(Date.now()<deadline){
      const sample=await metrics(browserSession,pageSession);
      peak.rendererRssBytes=Math.max(peak.rendererRssBytes,sample.rendererRssBytes);
      peak.jsHeapUsedBytes=Math.max(peak.jsHeapUsedBytes,sample.jsHeapUsedBytes);
      samples++;
      done=await page.evaluate(()=>window.__qaRestoreDone104===true);
      if(done)break;
      await sleep(60);
    }
    assert(done,'Restore operation did not finish within 180 seconds');
    await page.waitForSelector('#desk104:not([inert])');
    await page.waitForFunction(expected=>document.querySelectorAll('#desk104 [role="tab"]').length===expected,count+1);
    await pageSession.send('HeapProfiler.collectGarbage');
    const after=await metrics(browserSession,pageSession);
    const state=await page.evaluate(()=>{
      const ws=window.__qaWorkspace104,docs=ws.docs,current=ws.current;
      const inactive=docs.filter(d=>d!==current);
      const retained=ws.retained();
      const seen=new Set();
      let dataUriChars=0,dataUriCount=0;
      const scan=value=>{
        if(typeof value==='string'){
          if(/^data:image\//i.test(value)){dataUriCount++;dataUriChars+=value.length}
          return;
        }
        if(!value||typeof value!=='object'||seen.has(value))return;
        seen.add(value);
        if(value instanceof Map){for(const [k,v] of value){scan(k);scan(v)}}
        else if(Array.isArray(value)){for(const v of value)scan(v)}
        else if(!ArrayBuffer.isView(value)){for(const v of Object.values(value))scan(v)}
      };
      for(const d of inactive)scan(d.data);
      const active=window.__qaPaint104.activeInk();
      const pixel=active.canvas.getContext('2d').getImageData(2,2,1,1).data;
      return {
        documentCount:docs.length,
        inactiveCount:inactive.length,
        inactiveSerializedCount:inactive.filter(d=>!!d.data).length,
        inactiveRuntimeMapEntries:inactive.reduce((s,d)=>s+(d.pics?.size||0),0),
        inactiveRasterObjects:retained.rasters,
        inactiveRasterBytes:retained.bytes,
        dataUriCount,dataUriChars,
        currentTitle:current.title,
        currentDataReleased:current.data===null,
        activeCanvasWidth:active.canvas.width,
        activeCanvasHeight:active.canvas.height,
        activeCanvasBytes:active.canvas.width*active.canvas.height*4,
        activePixel:Array.from(pixel),
        prepareCalls:window.__qaPrepareCalls104,
        validateCalls:window.__qaValidateCalls104,
        projectCanvasCalls:window.__qaProjectCanvasCalls104,
        restoreElapsedMs:window.__qaRestoreElapsed104
      };
    });
    assert.equal(state.documentCount,count+1);
    assert.equal(state.inactiveCount,count);
    assert.equal(state.inactiveSerializedCount,count,
      'A restored inactive tab was eagerly materialized or lost its serialized data');
    assert.equal(state.inactiveRuntimeMapEntries,0);
    assert.equal(state.inactiveRasterObjects,0);
    assert.equal(state.inactiveRasterBytes,0);
    assert.equal(state.currentTitle,'QA-'+count);
    assert(state.currentDataReleased);
    assert.equal(state.activeCanvasWidth,size);
    assert.equal(state.activeCanvasHeight,size);
    assert.deepEqual(state.activePixel,expected['QA-'+count]);
    assert.equal(state.prepareCalls,1,
      'Restore should materialize only the active saved project');
    assert.equal(state.validateCalls,count+1,
      'Restore should manifest-validate each saved record plus the active prepare');
    assert(state.projectCanvasCalls>0,'The active project surface did not decode');
    assert.deepEqual(errors,[]);

    const rssGrowth=peak.rendererRssBytes-before.rendererRssBytes;
    const heapGrowth=peak.jsHeapUsedBytes-before.jsHeapUsedBytes;
    const result={
      size,tabs:count,
      baselineRendererRssMiB:+(before.rendererRssBytes/1048576).toFixed(1),
      peakRendererRssMiB:+(peak.rendererRssBytes/1048576).toFixed(1),
      postGcRendererRssMiB:+(after.rendererRssBytes/1048576).toFixed(1),
      peakRestoreRssGrowthMiB:+(rssGrowth/1048576).toFixed(1),
      baselineJsHeapMiB:+(before.jsHeapUsedBytes/1048576).toFixed(1),
      peakJsHeapMiB:+(peak.jsHeapUsedBytes/1048576).toFixed(1),
      postGcJsHeapMiB:+(after.jsHeapUsedBytes/1048576).toFixed(1),
      peakRestoreHeapGrowthMiB:+(heapGrowth/1048576).toFixed(1),
      rssBudgetMiB:MAX_RESTORE_RSS_GROWTH_MIB,
      heapBudgetMiB:MAX_RESTORE_HEAP_GROWTH_MIB,
      withinBudget:rssGrowth<=MAX_RESTORE_RSS_GROWTH_MIB*1048576&&
        heapGrowth<=MAX_RESTORE_HEAP_GROWTH_MIB*1048576,
      rssSamples:samples,
      ...state
    };
    assert(result.withinBudget,'Restore peak memory exceeded CI budget: '+JSON.stringify(result));

    // Switching to a serialized inactive document must materialize exactly one more project.
    const target=await page.evaluate(()=>{
      const ws=window.__qaWorkspace104;
      const d=ws.docs.find(x=>x.title==='QA-1');
      if(!d||d===ws.current||!d.data)throw Error('First saved document is not serialized and inactive');
      return {id:d.id,title:d.title};
    });
    await page.locator('#desk104 [data-doc="'+target.id+'"]').click();
    await page.waitForFunction(()=>window.__qaWorkspace104.current.title==='QA-1');
    const switched=await page.evaluate(()=>{
      const ws=window.__qaWorkspace104,docs=ws.docs,current=ws.current;
      const inactive=docs.filter(d=>d!==current);
      const retained=ws.retained();
      return {
        title:current.title,
        dataReleased:current.data===null,
        prepareCalls:window.__qaPrepareCalls104,
        inactiveSerializedCount:inactive.filter(d=>!!d.data).length,
        inactiveRasterObjects:retained.rasters,
        inactiveRasterBytes:retained.bytes,
        pixel:Array.from(window.__qaPaint104.activeInk().canvas.getContext('2d').getImageData(2,2,1,1).data)
      };
    });
    assert.equal(switched.title,'QA-1');
    assert(switched.dataReleased);
    assert.equal(switched.prepareCalls,2,
      'Opening one inactive tab should materialize only that tab');
    assert.equal(switched.inactiveSerializedCount,count);
    assert.equal(switched.inactiveRasterObjects,0);
    assert.equal(switched.inactiveRasterBytes,0);
    assert.deepEqual(switched.pixel,expected['QA-1']);
    assert.deepEqual(errors,[]);
    return {...result,afterSwitchPrepareCalls:switched.prepareCalls,
      afterSwitchInactiveSerializedCount:switched.inactiveSerializedCount};
  }finally{
    await pageSession.detach().catch(()=>{});
    await browserSession.detach().catch(()=>{});
    await context.close();
  }
}
(async()=>{
  const raw=fs.readFileSync(SOURCE,'utf8');
  for(const size of SIZES){
    for(const count of TAB_COUNTS){
      const profile=fs.mkdtempSync(path.join(PROFILE_ROOT,String(size)+'-'+String(count)+'-'));
      fs.writeFileSync(TEMP_HTML,instrument(raw,size));
      const expected=await prepareCheckpoint(size,count,profile);
      const measured=await restoreCheckpoint(size,count,profile,expected);
      results.push(measured);
      console.log('LAZY_RESTORE_RESULT '+JSON.stringify(measured));
      fs.rmSync(profile,{recursive:true,force:true});
    }
  }
  const output={
    baseHeadSha:BASE_HEAD_SHA,
    testedSha:process.env.GITHUB_SHA||'local',
    browser:'Chrome persistent context / SwiftShader',
    sizes:SIZES,
    tabCounts:TAB_COUNTS,
    scenarios:results,
    status:'PASS'
  };
  fs.writeFileSync('lazy-restore-results.json',JSON.stringify(output,null,2)+'\n');
  console.log('LAZY_RESTORE_FINAL '+JSON.stringify(output));
})().catch(error=>{
  const output={
    baseHeadSha:BASE_HEAD_SHA,
    testedSha:process.env.GITHUB_SHA||'local',
    browser:'Chrome persistent context / SwiftShader',
    sizes:SIZES,
    tabCounts:TAB_COUNTS,
    scenarios:results,
    status:'FAIL',
    error:error.stack||error.message||String(error)
  };
  try{fs.writeFileSync('lazy-restore-results.json',JSON.stringify(output,null,2)+'\n')}catch{}
  console.error(error.stack||error.message||error);
  process.exitCode=1;
}).finally(()=>{
  try{fs.rmSync(TEMP_HTML,{force:true})}catch{}
  try{fs.rmSync(PROFILE_ROOT,{recursive:true,force:true})}catch{}
});
