// Observational native Chromium/Edge memory profile, not a hardware VRAM measurement.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8');
const marker='installWorkspace100();install101();initCaps();';
const canvas='const mk = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };';
const decoder='async function decodeProjectImage(src, size) {';
for(const x of [marker,canvas,decoder])assert.equal(source.split(x).length,2,x);
const file=path.resolve('../.project-import-memory-qa.html');
const instrument=
 'window.memQA104={tracked:[],decodes:0,track(c){this.tracked.push({ref:new WeakRef(c),w:c.width,h:c.height})},' +
 'get live(){return this.tracked.filter(x=>!!x.ref.deref()).reduce((a,x)=>({count:a.count+1,rgbaBytes:a.rgbaBytes+x.w*x.h*4}),{count:0,rgbaBytes:0})},'+
 'captureProject,openProject,prepareProject,get desk104(){return desk104},validateProjectLimits104,get dirty(){return projectDirty},set dirty(v){projectDirty=v},state,viewer,get surfaces(){return surfaces}};';
fs.writeFileSync(file,source.replace(canvas,canvas.replace('return c;','window.memQA104?.track(c);return c;')).replace(decoder,decoder+'if(window.memQA104)window.memQA104.decodes++;').replace(marker,marker+instrument));
const result={browser:process.env.WORKSHOP_BROWSER||'chrome',samples:[],phases:[],pageErrors:[]};
const mib=n=>Math.round(n/1024/1024*100)/100;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const browser=await chromium.launch({channel:result.browser,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const root=await browser.newBrowserCDPSession();let timer=null,busy=false,phase='startup',pending=null;
 try{
  const page=await browser.newPage();page.on('pageerror',e=>result.pageErrors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('#projects:not([inert])',{timeout:60000});
  await page.waitForFunction(()=>window.memQA104&&memQA104.viewer.online103,null,{timeout:60000});
  const cdp=await page.context().newCDPSession(page);await cdp.send('HeapProfiler.enable');
  async function sample(){
   if(busy)return;busy=true;
   try{
    const {processInfo}=await root.send('SystemInfo.getProcessInfo');
    const processes=[];for(const p of processInfo){
     try{const raw=fs.readFileSync('/proc/'+p.id+'/smaps_rollup','utf8');
      const rss=Number(raw.match(/^Rss:\s+(\d+) kB/m)?.[1]||0)*1024,pss=Number(raw.match(/^Pss:\s+(\d+) kB/m)?.[1]||0)*1024;
      processes.push({type:p.type,pid:p.id,rss,pss});
     }catch{}
    }
    const total=k=>processes.reduce((n,p)=>n+p[k],0);
    const heap=await cdp.send('Runtime.getHeapUsage');
    result.samples.push({phase,elapsed:Date.now()-start,pssMiB:mib(total('pss')),rssMiB:mib(total('rss')),heapMiB:mib(heap.usedSize),processes:processes.length});
   }finally{busy=false}
  }
  const start=Date.now();
  const sampleSafe=()=>{if(busy)return;pending=sample().catch(e=>{result.samplingErrors??=[];result.samplingErrors.push(String(e))})};
  timer=setInterval(sampleSafe,200);
  const settle=async()=>{await cdp.send('HeapProfiler.collectGarbage');await wait(250);await cdp.send('HeapProfiler.collectGarbage');await wait(250);if(pending)await pending;await sample()};
  const record=async(name)=>{
   phase=name;await settle();const objects=await page.evaluate(()=>({tracked:memQA104.tracked.length,live:memQA104.live,decodes:memQA104.decodes,surfaces:memQA104.surfaces.size}));
   const sample=result.samples.at(-1);result.phases.push({name,...objects,...sample});console.log('MEMORY_PHASE '+JSON.stringify(result.phases.at(-1)));
  };
  await page.evaluate(()=>{
   const q=memQA104,base=q.captureProject(),c=document.createElement('canvas');c.width=c.height=4096;
   const x=c.getContext('2d');x.fillStyle='#aa3527';x.fillRect(0,0,4096,4096);x.fillStyle='#2285be';x.fillRect(512,512,1536,1536);
   const png=c.toDataURL('image/png');x.clearRect(0,0,4096,4096);x.fillStyle='#ffffff';x.fillRect(0,0,2048,4096);const mask=c.toDataURL('image/png');c.width=c.height=1;
   const layer=(name,pixels=png,m=null)=>({name,visible:true,opacity:100,pixels,mask:m,blend:'source-over',inverted:false,bypass:false,placement:null});
   const project={...JSON.parse(JSON.stringify(base)),surfaces:[{gun:base.active,selected:0,base:null,layers:[layer('Memory QA 1',png,mask),layer('Memory QA 2')]}]};
   q.validateProjectLimits104(project);q.fixture=JSON.stringify(project);
   const broken=JSON.parse(q.fixture);
   // Keep a valid IHDR but no IDAT. Header preflight accepts it, real decoder must reject.
   broken.surfaces[0].layers[1].pixels='data:image/png;base64,'+btoa(atob(png.split(',')[1]).slice(0,33));
   q.validateProjectLimits104(broken);q.broken=JSON.stringify(broken);
   q.digest=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
   q.baseline=q.digest();q.tracked.length=0;q.decodes=0;
  });
  await record('baseline');
  for(let i=1;i<=3;i++){
   phase='late-reject-'+i;
   const state=await page.evaluate(async()=>{const q=memQA104,before=q.decodes;let rejected=false;try{await q.openProject(JSON.parse(q.broken),true)}catch{rejected=true}return {rejected,decodeDelta:q.decodes-before,unchanged:q.baseline===q.digest()}});
   assert(state.rejected&&state.decodeDelta>=4&&state.unchanged,JSON.stringify(state));await record('after-reject-'+i);
  }
  for(let i=1;i<=2;i++){
   phase='cancel-'+i;
   const state=await page.evaluate(async()=>{const q=memQA104,before=q.decodes,old=window.confirm,dirty=q.dirty;q.dirty=true;let asked=0;window.confirm=()=>{asked++;return false};try{const ok=await q.openProject(JSON.parse(q.fixture),false);return {ok,asked,decodeDelta:q.decodes-before,unchanged:q.baseline===q.digest()}}finally{window.confirm=old;q.dirty=dirty}});
   assert(state.ok===false&&state.asked===1&&state.unchanged&&state.decodeDelta===0,JSON.stringify(state));result.phases.push({name:'cancel-observation-'+i,...state});await record('after-cancel-'+i);
  }
  phase='successful-import';
  const imported=await page.evaluate(async()=>{const q=memQA104;const ok=await q.desk104.importData(JSON.parse(q.fixture),'Memory QA');const s=q.surfaces.get(q.captureProject().active);const x=s?.layers[0].canvas.getContext('2d');return {ok,layers:s?.layers.length,mask:!!s?.layers[0].mask,size:s?.layers[0].canvas.width,pixel:x&&Array.from(x.getImageData(1,1,1,1).data)}});
  assert(imported.ok===true&&imported.layers===2&&imported.mask&&imported.size===4096,JSON.stringify(imported));
  assert.deepEqual(imported.pixel,[170,53,39,255]);result.imported=imported;await record('after-success');
  assert.equal(result.pageErrors.length,0);assert(result.samples.some(x=>x.processes>0&&x.pssMiB>0),'no process memory measurements');
  result.pass=true;
 }finally{if(timer)clearInterval(timer);if(pending)await pending;await browser.close()}
})().catch(e=>{result.error=e.stack||String(e);console.error(result.error);process.exitCode=1}).finally(()=>{
 result.peakByPhase=Object.fromEntries([...new Set(result.samples.map(x=>x.phase))].map(p=>[p,Math.max(...result.samples.filter(x=>x.phase===p).map(x=>x.pssMiB))]));
 fs.writeFileSync('project-import-memory-results.json',JSON.stringify(result,null,2)+'\n');fs.unlinkSync(file);
 console.log('MEMORY_QA '+JSON.stringify({browser:result.browser,pass:result.pass,phases:result.phases,peakByPhase:result.peakByPhase,error:result.error}));
});
