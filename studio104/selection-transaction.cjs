// STAB-010 browser acceptance: actual renderer except the specified fault/delay.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const file=path.resolve('../Workshop_104.html'),instrumented=path.resolve('../.selection-transaction-qa.html');
const marker='installWorkspace100();install101();initCaps();';
const source=fs.readFileSync(file,'utf8');assert.equal(source.split(marker).length,2);
const rendererMarker='  let want = -1;';assert.equal(source.split(rendererMarker).length,2);
fs.writeFileSync(instrumented,source.replace(rendererMarker,rendererMarker+'api.qaActiveGun104=()=>cur?.gi;').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,gunName,captureProject,startPaint,stopPaint,strokeStart,strokeEnd,paint,activeInk,currentSurface,fillZones100,selectZone,snapshot101,LA,partUI,d92};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['false','reject','delayed-false','success','stale','paint-false','edit-during-load','real-image-reject','no-webgl']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   if(mode==='no-webgl')await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return /webgl/i.test(kind)?null:original.call(this,kind,...args)}});
   await page.goto(pathToFileURL(instrumented).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(mode=>window.stabQA&&(mode==='no-webgl'?!stabQA.viewer.online103:stabQA.viewer.online103),mode,{timeout:60000});
   const result=await page.evaluate(async mode=>{
    const q=stabQA,original=q.viewer.setGun,old=q.state.gun;
    const target=q.WS.guns.findIndex((g,i)=>i!==old&&!g.lazy&&!g.variantOf);
    if(target<0)throw Error('no second built-in model');
    if(mode==='paint-false'){await q.startPaint();if(!q.paint.on)throw Error('paint did not start');q.strokeStart();const x=q.paint.c.getContext('2d');x.fillStyle='rgb(78,19,40)';x.fillRect(1,1,4,4);q.paint.box=[1,1,5,5];q.strokeEnd();if(!q.paint.undo.length)throw Error('no brush history')}
    const snapshot=()=>{const data=q.captureProject();delete data.saved;return JSON.stringify(data)};
    const before=snapshot(),beforeName=q.gunName(),beforeMenu=document.querySelector('#gunMenu').value;
    const surface=q.currentSurface(),ink=surface?.layers?.[surface.selected],undo=surface?.undo,redo=surface?.redo;
    const paintOn=q.paint.on,oldMode=q.viewer.mode;
    const gpuBefore=q.viewer.qaActiveGun104?.()??null,originalDiffuse=q.WS.guns[target].d;
    const beforeUndo=undo?.length??0,beforeRedo=redo?.length??0;
    let calls=0,release,entered;
    const reached=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
    if(mode!=='no-webgl')q.viewer.setGun=async(...args)=>{
     calls++;
     if(mode==='reject')throw Error('QA renderer rejection');
     if(mode==='false'||mode==='paint-false')return false;
     if(mode==='delayed-false'){entered();await gate;return false}
     if((mode==='stale'||mode==='edit-during-load')&&calls===1){entered();await gate}
     return original.apply(q.viewer,args)
    };
    let returned,other=null,intermediate=null,editPreserved=null;
    try{
     if(mode==='real-image-reject')q.WS.guns[target].d='data:image/png;base64,AAAA';
     const pending=q.selectGun(target);
     if(['delayed-false','stale','edit-during-load'].includes(mode)){
      await Promise.race([reached,pending.then(()=>{throw Error('renderer not reached')})]);
      intermediate=q.state.gun===old&&snapshot()===before;
      if(mode==='stale')other=await q.selectGun(old);
      if(mode==='edit-during-load'){q.fillZones100('solid');q.LA().label101='edited during renderer load'}
      release()
     }
     returned=await pending;
     if(mode==='real-image-reject')q.WS.guns[target].d=originalDiffuse;
     const after=q.state.gun,afterName=q.gunName(),projectUnchanged=before===snapshot(),menuUnchanged=beforeMenu===document.querySelector('#gunMenu').value;
     const gpuAfter=q.viewer.qaActiveGun104?.()??null;
     const paintPreserved=q.paint.on===paintOn&&q.viewer.mode===oldMode&&q.currentSurface()===surface&&surface?.layers?.[surface.selected]===ink&&surface?.undo===undo&&surface?.redo===redo&&(undo?.length??0)===beforeUndo&&(redo?.length??0)===beforeRedo;
     if(mode==='edit-during-load'&&returned){q.viewer.setGun=original;await q.selectGun(old);editPreserved=q.LA().label101==='edited during renderer load';editPreserved=editPreserved&&q.captureProject().design.zones.every(z=>z.f==='solid')}
     let retry=null;
     if(mode==='real-image-reject'){q.viewer.setGun=original;retry=await q.selectGun(target)&&q.viewer.qaActiveGun104?.()===target}
     const gpuConsistent=mode==='no-webgl'?gpuBefore===null&&gpuAfter===null:gpuBefore===old&&gpuAfter===(returned?target:old);
     const pass=(mode==='no-webgl'?returned===true&&after===target&&!q.viewer.online103:
       mode==='success'?returned===true&&after===target&&calls===1:
       mode==='stale'?returned===false&&other===true&&after===old&&intermediate===true&&calls===2:
       mode==='edit-during-load'?returned===true&&after===target&&intermediate===true&&editPreserved===true:
       returned===false&&after===old&&projectUnchanged&&menuUnchanged&&paintPreserved&&calls===1&&(mode!=='delayed-false'||intermediate===true)&&(mode!=='real-image-reject'||retry===true))&&gpuConsistent;
     return {mode,returned,other,old,target,after,beforeName,afterName,calls,projectUnchanged,menuUnchanged,paintPreserved,intermediate,editPreserved,gpuBefore,gpuAfter,gpuConsistent,retry,pass};
    }finally{q.viewer.setGun=original;q.WS.guns[target].d=originalDiffuse}
   },mode);
   result.pageErrors=errors;result.pass=result.pass&&!errors.length;
   results.push(result);console.log('SELECTION_QA '+JSON.stringify(result));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-transaction-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(instrumented);
 if(results.length!==9||results.some(r=>!r.pass))process.exitCode=1;
});
