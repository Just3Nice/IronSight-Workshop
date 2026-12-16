// Independent failure injection after GPU readiness. Intentionally expects rollback.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const original=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',renderer='  let want = -1;';
assert.equal(original.split(marker).length,2);assert.equal(original.split(renderer).length,2);
const file=path.resolve('../.selection-postcommit-qa.html');
fs.writeFileSync(file,original.replace(renderer,renderer+'api.qaActiveGun104=()=>cur?.gi;').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,gunName,captureProject,startPaint,paint,strokeStart,strokeEnd,currentSurface,stacks,bank101,hist,future,get dirty(){return projectDirty}};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const method of ['setBase','setZones','paint-setBase','paint-setZones']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(()=>window.stabQA&&stabQA.viewer.online103,null,{timeout:60000});
   const result=await page.evaluate(async method=>{
    const q=stabQA,old=q.state.gun,target=q.WS.guns.findIndex((g,i)=>i!==old&&!g.lazy&&!g.variantOf);
    const mode=method;method=method.replace('paint-','');
    if(mode.startsWith('paint-')){await q.startPaint();if(!q.paint.on)throw Error('paint start failed');q.strokeStart();const x=q.paint.c.getContext('2d');x.fillStyle='#4512ab';x.fillRect(1,1,4,4);q.paint.box=[1,1,5,5];q.strokeEnd();if(!q.paint.undo.length)throw Error('missing undo')}
    const snapshot=()=>{const data=q.captureProject();delete data.saved;return JSON.stringify(data)};
    const before=snapshot(),menu=document.querySelector('#gunMenu').value,gpuBefore=q.viewer.qaActiveGun104();
    const surface=q.currentSurface(),paintOn=q.paint.on,paintMode=q.viewer.mode,undo=surface?.undo,redo=surface?.redo,undoLength=undo?.length,redoLength=redo?.length,layer=surface?.layers?.[surface.selected],pixel=layer&&Array.from(layer.canvas.getContext('2d').getImageData(1,1,1,1).data);
    const stackLayers=q.stacks.map(s=>s.layers),bank=[...q.bank101],hist=q.hist.slice(),future=q.future.slice(),dirty=q.dirty;
    const methodBefore=q.viewer[method];let injected=0,returned=null,error=null;
    q.viewer[method]=function(...args){if(q.state.gun===target&&!injected++){throw Error('postcommit QA '+method)}return methodBefore.apply(this,args)};
    try{returned=await q.selectGun(target)}catch(e){error=String(e)}finally{q.viewer[method]=methodBefore}
    const gpuAfter=q.viewer.qaActiveGun104(),projectUnchanged=before===snapshot(),menuUnchanged=menu===document.querySelector('#gunMenu').value;
    const identity=q.currentSurface()===surface&&surface?.layers?.[surface.selected]===layer&&surface?.undo===undo&&surface?.redo===redo&&undo?.length===undoLength&&redo?.length===redoLength&&q.paint.on===paintOn&&q.viewer.mode===paintMode&&q.stacks.every((s,i)=>s.layers===stackLayers[i])&&JSON.stringify([...q.bank101])===JSON.stringify(bank)&&q.hist.length===hist.length&&q.hist.every((e,i)=>e===hist[i])&&q.future.length===future.length&&q.future.every((e,i)=>e===future[i])&&q.dirty===dirty&&(!layer||JSON.stringify(Array.from(layer.canvas.getContext('2d').getImageData(1,1,1,1).data))===JSON.stringify(pixel));
    const after=q.state.gun,pass=injected>0&&returned===false&&after===old&&gpuAfter===gpuBefore&&projectUnchanged&&menuUnchanged&&identity;
    const retry=await q.selectGun(target);return {mode,method,old,target,after,gpuBefore,gpuAfter,injected,returned,error,projectUnchanged,menuUnchanged,identity,retry,pass:pass&&retry===true&&q.state.gun===target&&q.viewer.qaActiveGun104()===target};
   },method);
   result.pageErrors=errors;results.push(result);console.log('POSTCOMMIT_QA '+JSON.stringify(result));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-postcommit-results.json',JSON.stringify(results,null,2)+'\n');
 fs.unlinkSync(file);if(results.length!==4||results.some(r=>!r.pass))process.exitCode=1;
});
