// STAB-010: failed model commits must not grow the GPU cache indefinitely.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',renderer='  let want = -1;';
assert.equal(source.split(marker).length,2);assert.equal(source.split(renderer).length,2);
const file=path.resolve('../.selection-cache-qa.html');
const buildMark='      const G = geo(i);';
assert.equal(source.split(buildMark).length,2);
const recordMark='    cache.set(i,job);';assert.equal(source.split(recordMark).length,2);
fs.writeFileSync(file,source.replace(renderer,renderer+`
 const qaBuilt104=new Map(),qaGates104=new Map();
 api.qaCache104=()=>({size:cache.size,keys:[...cache.keys()],active:cur?.gi});
 api.qaPause104=(i,gate)=>qaGates104.set(i,gate);
 api.qaResource104=()=>{
  const rows=[];
  for(const [i,models] of qaBuilt104)for(const g of models){
   const handles=g.parts.flatMap(p=>['pos','nrm','uv','ib','piece','zone','ppos','pid'].map(k=>p[k]).filter(Boolean));
   const textures=[g.dTex,g.eTex,g.nTex];
   const live=handles.filter(b=>gl.isBuffer(b)).length+textures.filter(t=>gl.isTexture(t)).length;
   rows.push({i,live,total:handles.length+textures.length,cached:cache.has(i)});
  }
  return rows;
 };
 `).replace(buildMark,buildMark+'const gate104=qaGates104.get(i);if(gate104){qaGates104.delete(i);gate104.enter();await gate104.wait}').replace(recordMark,recordMark+'job.then(g=>{if(g){const models=qaBuilt104.get(i)||[];models.push(g);qaBuilt104.set(i,models)}},()=>{});').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,captureProject};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('#projects:not([inert])',{timeout:60000});
  await page.waitForFunction(()=>window.stabQA&&stabQA.viewer.online103,null,{timeout:60000});
  const result=await page.evaluate(async()=>{
    const q=stabQA,old=q.state.gun,fixture=q.WS.guns.find((g,i)=>i!==old&&!g.lazy&&!g.variantOf),rows=[];
    if(!fixture)throw Error('missing fixture');
    const targets=Array.from({length:10},(_,i)=>{
      const g={...fixture,id:'qa-cache-'+i,name:'QA cache '+i};delete g.geo;return q.WS.guns.push(g)-1;
    });
    const snapshot=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
    const before=snapshot(),original=q.viewer.setZones;
    for(const target of targets){
      let injected=false;
      q.viewer.setZones=function(...args){
        if(q.state.gun===target&&!injected){injected=true;throw Error('QA cache fault')}
        return original.apply(this,args);
      };
      let returned=null,error=null;
      try{returned=await q.selectGun(target)}catch(e){error=String(e)}finally{q.viewer.setZones=original}
      const cache=q.viewer.qaCache104();
      rows.push({target,injected,returned,error,cache,logical:q.state.gun,unchanged:before===snapshot(),pass:injected&&returned===false&&q.state.gun===old&&cache.active===old&&cache.size<=7&&cache.keys.includes(old)&&before===snapshot()});
    }
    const retry=await q.selectGun(targets.at(-1)),final=q.viewer.qaCache104();
    const sequentialResources=q.viewer.qaResource104();
    // Pause distinct real builds, then complete latest first and the older
    // requests in reverse order. Pending jobs are not safe to destroy.
    const burst=Array.from({length:9},(_,i)=>{
      const g={...fixture,id:'qa-burst-'+i,name:'QA burst '+i};delete g.geo;return q.WS.guns.push(g)-1;
    });
    const requests=[];
    for(const target of burst){
      let enter,release;
      const entered=new Promise(resolve=>enter=resolve),wait=new Promise(resolve=>release=resolve);
      q.viewer.qaPause104(target,{enter,wait});
      const pending=q.selectGun(target);
      await Promise.race([entered,pending.then(()=>{throw Error('build did not reach gate')})]);
      requests.push({target,pending,release});
    }
    const peakPending=q.viewer.qaCache104().size;
    const settled=[];
    for(const request of requests.reverse()){
      request.release();settled.push({target:request.target,returned:await request.pending});
    }
    await Promise.resolve();
    const finalBurst=q.viewer.qaCache104(),resources=q.viewer.qaResource104();
    const released=resources.filter(x=>!x.cached);
    const resourcesPass=released.length>0&&released.every(x=>x.live===0)&&resources.filter(x=>x.cached).every(x=>x.live===x.total);
    const burstPass=settled[0].returned===true&&settled.slice(1).every(x=>x.returned===false)&&finalBurst.active===burst.at(-1)&&q.state.gun===burst.at(-1)&&finalBurst.size<=7;
    return {rows,retry,final,sequentialResources,peakPending,settled,finalBurst,released:released.length,resourcesPass,burstPass,pass:rows.every(x=>x.pass)&&retry===true&&final.active===targets.at(-1)&&final.size<=7&&resourcesPass&&burstPass};
  });
  result.pageErrors=errors;result.pass=result.pass&&!errors.length;
  results.push(result);console.log('CACHE_QA '+JSON.stringify(result));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-cache-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(file);if(results.length!==1||!results[0].pass)process.exitCode=1;
});
