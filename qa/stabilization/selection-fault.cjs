// P0 acceptance probe: actual editor/browser, inject only the renderer result.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const file=path.resolve('../Workshop_104.html'),instrumented=path.resolve('../.selection-fault-qa.html');
const marker='installWorkspace100();install101();initCaps();';
const source=fs.readFileSync(file,'utf8');assert.equal(source.split(marker).length,2);
fs.writeFileSync(instrumented,source.replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,gunName,captureProject};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['false','reject']){
   const context=await browser.newContext();
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(instrumented).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(()=>window.stabQA&&stabQA.viewer.online103,null,{timeout:60000});
   const result=await page.evaluate(async mode=>{
    const q=stabQA,original=q.viewer.setGun,old=q.state.gun;
    const target=q.WS.guns.findIndex((g,i)=>i!==old&&!g.lazy&&!g.variantOf);
    if(target<0)throw Error('no second built-in model');
    const snapshot=()=>{const data=q.captureProject();delete data.saved;return JSON.stringify(data)};
    const before=snapshot(),beforeName=q.gunName(),beforeMenu=document.querySelector('#gunMenu').value;
    let calls=0;
    q.viewer.setGun=async()=>{calls++;if(mode==='reject')throw Error('QA renderer rejection');return false};
    try{
     const returned=await q.selectGun(target);await Promise.resolve();
     return {mode,returned,old,target,after:q.state.gun,beforeName,afterName:q.gunName(),calls,
      projectUnchanged:before===snapshot(),menuUnchanged:beforeMenu===document.querySelector('#gunMenu').value,
      loadingText:document.querySelector('#glLoading').textContent};
    }finally{q.viewer.setGun=original}
   },mode);
   result.pageErrors=errors;
   result.pass=result.returned===false&&result.old===result.after&&result.projectUnchanged&&result.menuUnchanged&&result.calls===1&&!errors.length;
   results.push(result);console.log('SELECTION_QA '+JSON.stringify(result));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-fault-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(instrumented);
 if(results.length!==2||results.some(r=>!r.pass))process.exitCode=1;
});
