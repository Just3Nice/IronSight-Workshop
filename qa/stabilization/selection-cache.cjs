// STAB-010: failed model commits must not grow the GPU cache indefinitely.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',renderer='  let want = -1;';
assert.equal(source.split(marker).length,2);assert.equal(source.split(renderer).length,2);
const file=path.resolve('../.selection-cache-qa.html');
fs.writeFileSync(file,source.replace(renderer,renderer+'api.qaCache104=()=>({size:cache.size,keys:[...cache.keys()],active:cur?.gi});').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,captureProject};'));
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
    return {rows,retry,final,pass:rows.every(x=>x.pass)&&retry===true&&final.active===targets.at(-1)&&final.size<=7};
  });
  result.pageErrors=errors;result.pass=result.pass&&!errors.length;
  results.push(result);console.log('CACHE_QA '+JSON.stringify(result));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-cache-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(file);if(results.length!==1||!results[0].pass)process.exitCode=1;
});
