// Verify actual animated WebP frame ownership through prepare, commit and outer rollback.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',outer='   committed104=true;\n   if(d.ink)',preflight='  const full = await readSurfaces(data,byName);';
for(const x of [marker,outer,preflight])assert.equal(source.split(x).length,2,x);
const file=path.resolve('../.effect-preflight-qa.html');
fs.writeFileSync(file,source.replace(preflight,'  window.effectQA104?.beforeSurfaces?.();\n'+preflight).replace(outer,'   committed104=true;\n   if(window.effectQA104?.outerFault){window.effectQA104.outerFault=false;throw Error("QA late tab failure")}\n   if(d.ink)').replace(marker,marker+'window.effectQA104={frames93,pending93,decode93,openProject,captureProject,validateProjectLimits104,get desk(){return desk104},get dirty(){return projectDirty},set dirty(v){projectDirty=v},edit(){projectRevision++;projectDirty=true;design.__qaEffectEdit=23},get editValue(){return design.__qaEffectEdit},state,viewer,WS};'));
const src='data:image/webp;base64,UklGRroAAABXRUJQVlA4WAoAAAACAAAADwAADwAAQU5JTQYAAAAAAAAAAABBTk1GKgAAAAAAAAAAAA8AAA8AAFAAAAJWUDhMEQAAAC8PwAMAB1CF6pei/4GI6H8AAEFOTUYqAAAAAAAAAAAADwAADwAAZAAAAFZQOEwRAAAALw/AAwAHUORSFKr/gYjofwAAQU5NRioAAAAAAAAAAAAPAAAPAAB4AAAAVlA4TBEAAAAvD8ADAAdQiiqUu/+BiOh/AAA=';
const existing='data:image/webp;base64,UklGRroAAABXRUJQVlA4WAoAAAACAAAADwAADwAAQU5JTQYAAAAAAAAAAABBTk1GKgAAAAAAAAAAAA8AAA8AAFAAAAJWUDhMEQAAAC8PwAMAB1CtIpei/4GI6H8AAEFOTUYqAAAAAAAAAAAADwAADwAAZAAAAFZQOEwRAAAALw/AAwAHUO6iVLD/gYjofwAAQU5NRioAAAAAAAAAAAAPAAAPAAB4AAAAVlA4TBEAAAAvD8ADAAdQrS5Vv/+BiOh/AAA=';
const baseline=process.env.EXPECT_BASELINE==='1',results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['late-decode','renderer-refusal','outer-rollback','edit-cancel','normal-import']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});await page.waitForFunction(()=>window.effectQA104&&effectQA104.desk&&effectQA104.viewer.online103,null,{timeout:60000});
   const row=await page.evaluate(async({mode,src,existing})=>{
    const q=effectQA104,digest=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
    const prior=await q.decode93(existing);
    if(prior.frames.length!==3||q.frames93.has(src))throw Error('animated WebP fixture not decoded or already cached');
    const before=digest(),base=JSON.parse(before),gun=q.state.gun,count=q.WS.guns.length;
    const effect=media93=>({kind:'custom',space:'vol',tint:'#ffffff',media93,part:0,tri:0,weights:[1,0,0],radius:12,angle:0,tilt:0,rate:100,glow:100});
    base.design.motion91={...(base.design.motion91||{}),[base.active]:{fx:effect(src),others:[effect(src),effect(existing)]}};
    if(mode==='late-decode'){
     const c=document.createElement('canvas');c.width=c.height=4096;const png=c.toDataURL();c.width=c.height=1;
     const bad='data:image/png;base64,'+btoa(atob(png.split(',')[1]).slice(0,33));
     base.surfaces=[{gun:base.active,selected:0,base:null,layers:[{name:'Broken',visible:true,opacity:100,pixels:bad,blend:'source-over',mask:null}]}];
    }
    q.validateProjectLimits104(base);
    let observed=null,asked=0,returned=null,error=null;
    const originalSet=q.viewer.setGun,originalConfirm=window.confirm,dirty=q.dirty;
    q.beforeSurfaces=()=>{
     if(observed===null)observed={cached:q.frames93.has(src),pending:q.pending93.has(src),existing:q.frames93.get(existing)===prior};
     if(mode==='edit-cancel'){delete q.beforeSurfaces;q.edit()}
    };
    try{
     if(mode==='renderer-refusal'){let once=true;q.viewer.setGun=async(...args)=>{if(once){once=false;return false}return originalSet.apply(q.viewer,args)}}
     if(mode==='outer-rollback')q.outerFault=true;
     if(mode==='edit-cancel'){q.dirty=true;window.confirm=()=>++asked===1;returned=await q.openProject(base,false)}
     else returned=await q.desk.importData(base,'QA animated effect');
    }catch(e){error=String(e)}finally{q.viewer.setGun=originalSet;window.confirm=originalConfirm;delete q.beforeSurfaces;q.outerFault=false}
    const after=digest(),cached=q.frames93.get(src),pixels=cached?.frames.map(f=>Array.from(f.c.getContext('2d').getImageData(0,0,1,1).data)),times=cached?.frames.map(f=>f.ms);
    const preserved=q.frames93.get(existing)===prior,unchanged=before===after,catalogUnchanged=q.state.gun===gun&&q.WS.guns.length===count,stillPending=q.pending93.has(src);
    const correctPixels=JSON.stringify(pixels)===JSON.stringify([[250,10,20,255],[20,200,80,255],[10,20,220,255]]);
    const correctTiming=JSON.stringify(times)===JSON.stringify([80,180,300]);
    const pass=!!observed&&!observed.cached&&!observed.pending&&observed.existing&&preserved&&!stillPending&&(
      mode==='normal-import'?returned===true&&cached?.frames.length===3&&correctPixels&&correctTiming&&JSON.parse(after).design.motion91[base.active].fx.media93===src:
      mode==='edit-cancel'?returned===false&&asked===2&&q.editValue===23&&!cached&&catalogUnchanged:
      !!error&&!cached&&unchanged&&catalogUnchanged);
    return {mode,returned,error,asked,observed,cached:!!cached,frames:cached?.frames.length,pixels,times,preserved,unchanged,catalogUnchanged,stillPending,editValue:q.editValue,pass};
   },{mode,src,existing});
   row.pageErrors=errors;row.pass=row.pass&&!errors.length;results.push(row);console.log('EFFECT_CACHE_QA '+JSON.stringify(row));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('effect-preflight-results.json',JSON.stringify({baseline,results},null,2)+'\n');fs.unlinkSync(file);
 if(results.length!==5)process.exitCode=1;
 else if(baseline){
  // Reproduce actual cache publication even before surface preparation and
  // retention after all four failed/cancelled transactions.
  const failures=results.filter(r=>r.mode!=='normal-import'),success=results.find(r=>r.mode==='normal-import');
  if(!failures.every(r=>r.observed?.cached&&r.cached&&r.preserved&&!r.pageErrors.length)||
     !failures.filter(r=>r.mode!=='edit-cancel').every(r=>r.error&&r.unchanged&&r.catalogUnchanged)||
     !failures.some(r=>r.mode==='edit-cancel'&&r.returned===false&&r.asked===2&&r.editValue===23)||
     success.returned!==true||success.frames!==3||success.pageErrors.length)process.exitCode=1;
 }else if(results.some(r=>!r.pass))process.exitCode=1;
});
