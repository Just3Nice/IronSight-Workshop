// Independent failure injection after GPU readiness. Intentionally expects rollback.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const original=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',renderer='  let want = -1;';
assert.equal(original.split(marker).length,2);assert.equal(original.split(renderer).length,2);
const file=path.resolve('../.selection-postcommit-qa.html');
fs.writeFileSync(file,original.replace(renderer,renderer+'api.qaActiveGun104=()=>cur?.gi;').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,gunName,captureProject};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const method of ['setBase','setZones']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(()=>window.stabQA&&stabQA.viewer.online103,null,{timeout:60000});
   const result=await page.evaluate(async method=>{
    const q=stabQA,old=q.state.gun,target=q.WS.guns.findIndex((g,i)=>i!==old&&!g.lazy&&!g.variantOf);
    const snapshot=()=>{const data=q.captureProject();delete data.saved;return JSON.stringify(data)};
    const before=snapshot(),menu=document.querySelector('#gunMenu').value,gpuBefore=q.viewer.qaActiveGun104();
    const methodBefore=q.viewer[method];let injected=0,returned=null,error=null;
    q.viewer[method]=function(...args){if(q.state.gun===target&&!injected++){throw Error('postcommit QA '+method)}return methodBefore.apply(this,args)};
    try{returned=await q.selectGun(target)}catch(e){error=String(e)}finally{q.viewer[method]=methodBefore}
    const gpuAfter=q.viewer.qaActiveGun104(),projectUnchanged=before===snapshot(),menuUnchanged=menu===document.querySelector('#gunMenu').value;
    return {method,old,target,after:q.state.gun,gpuBefore,gpuAfter,injected,returned,error,projectUnchanged,menuUnchanged,
      pass:injected>0&&returned!==true&&q.state.gun===old&&gpuAfter===gpuBefore&&projectUnchanged&&menuUnchanged};
   },method);
   result.pageErrors=errors;results.push(result);console.log('POSTCOMMIT_QA '+JSON.stringify(result));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-postcommit-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(file);if(results.length!==2||results.some(r=>!r.pass))process.exitCode=1;
});
