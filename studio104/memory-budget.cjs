// QA-only memory budget probe for Workshop 0.104.
// It creates full-resolution deterministic texture content in 1/3/5/10 tabs,
// then measures serialized project data, inactive runtime rasters, V8 heap and renderer RSS.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

const source=path.resolve('../Workshop_104.html');
const temp=path.resolve('../.memory-budget-'+process.pid+'.html');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ws104-memory-'));
const BASE_SHA=process.env.GITHUB_SHA||'3756b9abd03ca6e49be34a173b9ff215bc3a0b86';
const CHECKPOINTS=[1,3,5,10];
const SIZES=[2048,4096];
const MAX_RSS_GROWTH_MIB=500;
const MAX_HEAP_GROWTH_MIB=256;
const results=[];

function addResult(size,tabs,metrics){
  results.push({size,tabs,...metrics});
  console.log('MEMORY_BUDGET '+JSON.stringify({size,tabs,...metrics}));
}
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
  assert(values.length,'No renderer RSS measurements were available');
  return values.reduce((sum,n)=>sum+n,0);
}
async function runSize(size){
  const browser=await chromium.launch({
    channel:'chrome',
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  });
  try{
    const root=await browser.newBrowserCDPSession();
    const raw=fs.readFileSync(source,'utf8');
    const init='installWorkspace100();install101();initCaps();';
    const retained='function retained(){';
    assert(raw.includes(init),'Workshop initialization marker not found');
    assert(raw.includes(retained),'Document retained() marker not found');
    let instrumented=raw.replace(
      init,
      init+'window.memoryQA104={startPaint,stopPaint,activeInk,markProject,projectImages,get desk(){return desk104}};'
    );
    instrumented=instrumented.replace(
      retained,
      'window.__memoryDocs104=docs;window.__memoryCurrent104=()=>current;'+retained
    );
    instrumented=instrumented.replace('const GT = 4096;','const GT = '+size+';');
    assert(instrumented!==raw,'Could not instrument temporary test page');
    fs.writeFileSync(temp,instrumented);

    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack||error.message));
    page.on('crash',()=>errors.push('renderer crash'));
    page.on('console',message=>{
      if(message.type()==='error')errors.push(message.text().slice(0,300));
    });
    await page.goto(pathToFileURL(temp).href);
    await page.waitForSelector('#projects:not([inert])');
    await page.waitForSelector('#desk104:not([inert])');
    await page.waitForFunction(()=>!!window.memoryQA104&&!!window.__memoryDocs104);

    const cdp=await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    const snapshots=[];
    for(let n=1;n<=10;n++){
      if(n>1){
        await page.locator('#desk104 [data-act="copy"]').click();
        await page.waitForSelector('#desk104:not([inert])');
        assert.equal(await page.locator('#desk104 [role="tab"]').count(),n);
      }
      const canvasWidth=await page.evaluate(async({n,size})=>{
        await memoryQA104.startPaint();
        const canvas=memoryQA104.activeInk().canvas;
        if(canvas.width!==size||canvas.height!==size)
          throw Error('Unexpected active texture size '+canvas.width+'x'+canvas.height);
        // A deterministic, non-solid 256x256 tile creates representative texture data
        // while remaining reproducible and inexpensive to construct.
        const tile=document.createElement('canvas');
        tile.width=256;tile.height=256;
        const tileContext=tile.getContext('2d',{willReadFrequently:true});
        const image=tileContext.createImageData(tile.width,tile.height);
        let seed=(n*2654435761)>>>0;
        for(let i=0;i<image.data.length;i+=4){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const value=(seed>>>24)&255;
          image.data[i]=value;
          image.data[i+1]=(value+n*17)&255;
          image.data[i+2]=(value*3+n*11)&255;
          image.data[i+3]=255;
        }
        tileContext.putImageData(image,0,0);
        const context=canvas.getContext('2d');
        context.globalCompositeOperation='copy';
        context.fillStyle=context.createPattern(tile,'repeat');
        context.fillRect(0,0,size,size);
        context.globalCompositeOperation='source-over';
        memoryQA104.projectImages.delete(canvas);memoryQA104.stopPaint();
        memoryQA104.markProject();
        return canvas.width;
      },{n,size});
      assert.equal(canvasWidth,size);
      
      if(!CHECKPOINTS.includes(n))continue;
      await cdp.send('HeapProfiler.collectGarbage');
      const processInfo=await root.send('SystemInfo.getProcessInfo');
      const rendererRss=readRendererRss(processInfo.processInfo);
      const heap=await cdp.send('Runtime.getHeapUsage');
      const pageStats=await page.evaluate(()=>{
        const docs=window.__memoryDocs104;
        const current=window.__memoryCurrent104();
        const inactive=docs.filter(doc=>doc!==current);
        const seen=new Set();
        const stats={dataUriCount:0,dataUriChars:0,longStringCount:0,longStringChars:0};
        const scan=value=>{
          if(typeof value==='string'){
            if(value.length>1000){
              stats.longStringCount++;
              stats.longStringChars+=value.length;
            }
            if(/^data:image\//i.test(value)){
              stats.dataUriCount++;
              stats.dataUriChars+=value.length;
            }
            return;
          }
          if(!value||typeof value!=='object'||seen.has(value))return;
          seen.add(value);
          if(value instanceof Map){
            for(const [key,item] of value){scan(key);scan(item)}
          }else if(Array.isArray(value)){
            for(const item of value)scan(item);
          }else if(!ArrayBuffer.isView(value)){
            for(const item of Object.values(value))scan(item);
          }
        };
        for(const doc of inactive){
          scan(doc.data);
          scan(doc.photo);
        }
        const retained=memoryQA104.desk.retained();
        return {
          tabCount:docs.length,
          inactiveCount:inactive.length,
          inactiveDocumentsSerialized:inactive.every(doc=>!!doc.data),
          inactivePictureRuntimeEntries:inactive.reduce((sum,doc)=>sum+(doc.pics?.size||0),0),
          ...stats,
          retainedRasters:retained.rasters,
          retainedRasterBytes:retained.bytes,
          activeCanvasBytes:memoryQA104.activeInk().canvas.width*
            memoryQA104.activeInk().canvas.height*4
        };
      });
      assert.equal(pageStats.tabCount,n,'Unexpected tab count');
      assert.equal(pageStats.inactiveCount,n-1,'Unexpected inactive tab count');
      assert(pageStats.inactiveDocumentsSerialized,'An inactive tab has no serialized project');
      assert.equal(pageStats.inactivePictureRuntimeEntries,0,'Unexpected picture runtime entries in this no-picture fixture');
      assert.equal(pageStats.retainedRasters,0,
        'Inactive documents retain decoded Canvas/Image/ImageData objects: '+JSON.stringify(pageStats));
      assert.equal(pageStats.retainedRasterBytes,0,
        'Inactive documents retain decoded raster bytes: '+JSON.stringify(pageStats));
      assert(n===1?pageStats.longStringChars===0:pageStats.longStringChars>0,
        'Texture-bearing project serialization was not observed in inactive documents');

      const metrics={
        rendererRssBytes:rendererRss,
        rendererRssMiB:+(rendererRss/1048576).toFixed(1),
        jsHeapUsedBytes:heap.usedSize,
        jsHeapUsedMiB:+(heap.usedSize/1048576).toFixed(1),
        serializedLongStringBytes:pageStats.longStringChars*2,
        dataUriCount:pageStats.dataUriCount,
        dataUriCharacters:pageStats.dataUriChars,
        inactiveRuntimeRasters:pageStats.retainedRasters,
        inactiveRuntimeRasterBytes:pageStats.retainedRasterBytes,
        activeCanvasBytes:pageStats.activeCanvasBytes
      };
      addResult(size,n,metrics);
      snapshots.push({tabs:n,...metrics});
      assert.deepEqual(errors,[],'Browser errors during texture/tab stress: '+errors.join('\n'));
    }
    const first=snapshots[0],last=snapshots[snapshots.length-1];
    const rssGrowth=last.rendererRssBytes-first.rendererRssBytes;
    const heapGrowth=last.jsHeapUsedBytes-first.jsHeapUsedBytes;
    const summary={
      size,
      rssGrowthBytes:rssGrowth,
      rssGrowthMiB:+(rssGrowth/1048576).toFixed(1),
      heapGrowthBytes:heapGrowth,
      heapGrowthMiB:+(heapGrowth/1048576).toFixed(1),
      maxRssGrowthMiB:MAX_RSS_GROWTH_MIB,
      maxHeapGrowthMiB:MAX_HEAP_GROWTH_MIB,
      withinBudget:rssGrowth<=MAX_RSS_GROWTH_MIB*1048576&&
        heapGrowth<=MAX_HEAP_GROWTH_MIB*1048576
    };
    results.push({type:'budget',...summary});
    console.log('MEMORY_BUDGET_SUMMARY '+JSON.stringify(summary));
    assert(summary.withinBudget,
      'Memory growth exceeded budget for '+size+'px textures: '+JSON.stringify(summary));
  }finally{
    await browser.close();
    try{fs.rmSync(temp,{force:true})}catch{}
  }
}
(async()=>{
  for(const size of SIZES)await runSize(size);
})().then(()=>{
  const output={
    baseSha:BASE_SHA,
    browser:'Chrome headless / SwiftShader',
    checkpoints:CHECKPOINTS,
    sizes:SIZES,
    results,
    status:'PASS'
  };
  fs.writeFileSync('memory-budget-results.json',JSON.stringify(output,null,2)+'\n');
  console.log('MEMORY_BUDGET_FINAL '+JSON.stringify(output));
}).catch(error=>{
  const output={
    baseSha:BASE_SHA,
    browser:'Chrome headless / SwiftShader',
    checkpoints:CHECKPOINTS,
    sizes:SIZES,
    results,
    status:'FAIL',
    error:error.stack||error.message||String(error)
  };
  try{fs.writeFileSync('memory-budget-results.json',JSON.stringify(output,null,2)+'\n')}catch{}
  console.error(error.stack||error.message||error);
  process.exitCode=1;
});
