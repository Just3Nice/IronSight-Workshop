// Hooks live only in an ephemeral copy in the CI checkout.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ws104-')),filename=path.resolve('../.workspace-check.html');
const source=fs.readFileSync('../Workshop_104.html','utf8').replace('desk104={refresh,retained,','desk104={get current(){return current},get docs(){return docs},refresh,retained,').replace('installWorkspace100();install101();initCaps();',
 'installWorkspace100();install101();initCaps();window.qa={startPaint,stopPaint,strokeStart,strokeEnd,paint,activeInk,trimInk,captureProject,viewer,state,WS,gunName,selectGun,get surfaces(){return surfaces},get desk(){return desk104}};');
const errors=[];
async function start(){
 const ctx=await chromium.launchPersistentContext(profile,{channel:process.env.WORKSHOP_BROWSER||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>errors.push('crash'));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
 p.on('requestfailed',r=>errors.push(r.url().split('/').pop().slice(0,70)));
 await p.goto(pathToFileURL(filename).href);
 await p.waitForSelector('#projects:not([inert])');
 return [ctx,p]
}
(async()=>{
 fs.writeFileSync(filename,source);
 let context,page;
 try{
  [context,page]=await start();
  const action=async k=>{await page.locator('#desk104 [data-act='+k+']').click();await page.waitForSelector('#desk104:not([inert])')};
  const tab=async i=>{await page.locator('[data-doc="'+i+'"]').click();await page.waitForSelector('#desk104:not([inert])')};
  const paint=async()=>page.evaluate(()=>qa.startPaint());
  const stroke=async red=>page.evaluate(red=>{
    qa.strokeStart();const x=qa.paint.c.getContext('2d');x.fillStyle='rgb('+red+',15,76)';x.fillRect(1,1,4,4);
    qa.paint.box=[1,1,5,5];qa.strokeEnd()
  },red);
  const state=async()=>page.evaluate(()=>[qa.paint.undo.length,qa.paint.redo.length,qa.activeInk().canvas.getContext('2d').getImageData(2,2,1,1).data[0]]);
  const click=async sel=>page.locator(sel).evaluate(b=>b.click());
  const count=await page.evaluate(()=>{
    let n=0;
    for(const input of document.querySelectorAll('input[type=range]')){
     const c=input.cloneNode(),lo=Number(c.min||0),hi=Number(c.max||100);
     if(hi<lo)throw Error(input.id);
     for(const v of [lo-1,lo,(lo+hi)/2,hi,hi+1]){
      c.value=v;const x=c.valueAsNumber;
      if(!Number.isFinite(x)||x<lo||x>hi||JSON.parse(JSON.stringify(x))!==x)throw Error('range '+input.id)
     }
     n++
    }return n
  });console.log('range constraints and numeric roundtrip',count);assert(count>=52);
  await action('copy');await tab(1);await paint();
  for(const value of [33,77,99])await stroke(value);
  await click('#pUndo');assert.deepEqual(await state(),[2,1,77]);
  await tab(2);await paint();await stroke(148);
  await tab(1);await paint();assert.deepEqual(await state(),[2,1,77]);
  await click('#pRedo');assert.deepEqual(await state(),[3,0,99]);
  await action('save');await paint();assert.deepEqual(await state(),[3,0,99]);
  await tab(2);await paint();assert.deepEqual(await state(),[1,0,148]);
  console.log('PASS real brush pixels and isolated undo/redo');
  await page.reload();await page.waitForSelector('#projects:not([inert])');
  await action('restore');await paint();assert.deepEqual(await state(),[0,0,99]);
  await context.close();[context,page]=await start();
  await action('restore');await tab(3);await paint();assert.deepEqual(await state(),[0,0,148]);
  console.log('PASS persistent IndexedDB reload, restart and restored pixels');
  // Failure after openProject commits: restoring an intentionally missing Surface must roll back.
  await action('new');
  const previousTab=await page.evaluate(()=>qa.desk.current.id);
  const failingTab=await page.evaluate(()=>qa.desk.docs.find(d=>d!==qa.desk.current).id);
  const expectedAsset=await page.evaluate(async()=>{
    const {WS,state,selectGun,gunName}=qa;
    const i=WS.guns.findIndex((g,index)=>index!==state.gun&&!g.lazy&&!g.variantOf);
    if(i<0)throw Error('No second built-in model for rollback test');
    if(!await selectGun(i))throw Error('Could not select rollback-test model');
    return gunName();
  });
  await page.waitForSelector('#glLoading',{state:'hidden'});
  await page.evaluate(id=>{
    const doc=qa.desk.docs.find(d=>d.id===id);
    qa.priorInk=doc.ink;doc.ink=new Map([['__qa_missing_surface__',{refs:[],bindings:[],undo:[],redo:[]} ]]);
  },failingTab);
  await tab(failingTab);
  const afterLoadFailure=await page.evaluate(()=>({id:qa.desk.current.id,asset:qa.gunName(),selected:qa.WS.guns[qa.state.gun].name}));
  assert.equal(afterLoadFailure.id,previousTab);
  assert.equal(afterLoadFailure.asset,expectedAsset);
  assert.equal(afterLoadFailure.selected,expectedAsset);
  console.log('PASS post-commit Surface resume failure restores previous tab');

  // Fail after load() succeeds, during suspendInk() in activate() finalization.
  await page.evaluate(id=>{qa.desk.docs.find(d=>d.id===id).ink=qa.priorInk},failingTab);
  await paint();await stroke(61);
  const beforeFinalize=await page.evaluate(()=>{
    const surface=[...qa.surfaces.values()].find(s=>s.undo?.length);
    if(!surface||!surface.layers.length)throw Error('No Surface with brush history for finalization test');
    const l=surface.layers[0],key=Object.keys(l).at(-1);
    qa.deleted=0;
    surface.layers[0]=new Proxy(l,{deleteProperty(obj,k){
     if(k===key&&qa.deleted>0){qa.tripped=true;throw Error('journal interrupted')}
     qa.deleted++;return Reflect.deleteProperty(obj,k)
    }});
    qa.orig=l;
    return {id:qa.desk.current.id,asset:qa.gunName()};
  });
  const priorDoc=await page.evaluate(()=>qa.desk.docs.find(d=>d!==qa.desk.current).id);
  await tab(priorDoc);
  const afterFinalize=await page.evaluate(()=>({id:qa.desk.current.id,asset:qa.gunName(),selected:qa.WS.guns[qa.state.gun].name}));
  assert.equal(afterFinalize.id,beforeFinalize.id);
  assert.equal(afterFinalize.asset,beforeFinalize.asset);
  assert.equal(afterFinalize.selected,beforeFinalize.asset);
  assert(await page.evaluate(()=>{
   const s=[...qa.surfaces.values()].find(s=>s.undo?.length);
   if(!qa.tripped||!s||!qa.orig.canvas)return false;
   s.layers[0]=qa.orig;return true
  }));
  await paint();assert.deepEqual(await state(),[1,0,61]);
  await click('#pUndo');await click('#pRedo');assert.deepEqual(await state(),[1,0,61]);
  console.log('PASS interrupted journal, previous tab, pixels and redo restored');
  // Long history uses small dirty rectangles on the real 4096px surface.
  const stats=await page.evaluate(()=>{
    for(let i=0;i<38;i++){
     qa.paint.undo.push({layer:qa.activeInk(),target:'canvas',x:1,y:1,img:new ImageData(16,16)});
     qa.trimInk()
    }
    return [qa.activeInk().canvas.width,qa.paint.undo.length,qa.desk.retained()]
  });
  assert.equal(stats[0],4096);assert.equal(stats[1],30);console.log('PASS history budget',stats);
  await page.evaluate(()=>qa.stopPaint());
  const translations=await page.evaluate(()=>{
   const labels=new Set(),s=document.querySelector('#language60'),old=s.selectedIndex;
   for(let i=0;i<5;i++){
    s.selectedIndex=i;s.dispatchEvent(new Event('change'));
    labels.add(document.querySelector('#desk104 [data-act=save]').textContent)
   }
   s.selectedIndex=old;s.dispatchEvent(new Event('change'));return labels.size
  });
  assert.equal(translations,5);
  await page.locator('#desk104 [role=tab][aria-selected=true]').focus();
  await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.dataset.doc),'1');
  await action('compare');await page.keyboard.press('Escape');await page.waitForSelector('#compare104',{state:'hidden'});
  assert.deepEqual(errors,[])
 }finally{await context?.close();fs.unlinkSync(filename);fs.rmSync(profile,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
