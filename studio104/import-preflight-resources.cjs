// Real browser tests for preflight cancellation and cache ownership.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',decoder='async function decodeProjectImage(src, size) {';
for(const x of [marker,decoder])assert.equal(source.split(x).length,2,x);
const file=path.resolve('../.import-preflight-resources-qa.html');
fs.writeFileSync(file,source.replace(decoder,decoder+'if(window.preflightQA104){preflightQA104.decodes++;preflightQA104.onDecode?.()}').replace(marker,marker+'window.preflightQA104={decodes:0,captureProject,openProject,validateProjectLimits104,WS,state,viewer,imgCache,get surfaces(){return surfaces},get desk(){return desk104},get dirty(){return projectDirty},set dirty(v){projectDirty=v},edit(){projectRevision++;projectDirty=true;design.__qaPreflightEdit=23},get editValue(){return design.__qaPreflightEdit}};'));
const results=[],baseline=process.env.EXPECT_BASELINE==='1';
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['cancel','late-failure','custom-base-late-failure','edit-during-preparation','normal-import']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});await page.waitForFunction(()=>window.preflightQA104&&preflightQA104.desk&&preflightQA104.viewer.online103,null,{timeout:60000});
   const row=await page.evaluate(async mode=>{
    const q=preflightQA104,clone=v=>JSON.parse(JSON.stringify(v)),digest=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
    const before=digest(),base=clone(JSON.parse(before)),count=q.WS.guns.length,gun=q.state.gun,model=base.models.find(g=>g.name===base.active);
    const c=document.createElement('canvas');c.width=c.height=4096;const x=c.getContext('2d');x.fillStyle='#aa3527';x.fillRect(0,0,4096,4096);const pixels=c.toDataURL();c.width=c.height=1;
    const bad='data:image/png;base64,'+btoa(atob(pixels.split(',')[1]).slice(0,33));
    function add(n,custom=false,broken=false){
     c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=n===1?'#123456':'#13579b';ctx.fillRect(0,0,128,128);const d=c.toDataURL();c.width=c.height=1;
     const g={...clone(model),name:'QA preflight '+n,id:'qa-preflight-'+n,d};delete g.variantOf;delete g.geo;delete g.lazy;base.models.push(g);
     base.surfaces.push({gun:g.name,selected:0,base:custom?pixels:null,layers:[{name:'QA surface',visible:true,opacity:100,pixels:broken?bad:pixels,blend:'source-over',mask:null}]});
     return {name:g.name,src:d};
    }
    base.surfaces=[];
    const first=add(1,mode==='custom-base-late-failure',mode==='late-failure');
    const second=mode==='custom-base-late-failure'?add(2,false,true):null;
    q.validateProjectLimits104(base);
    const sources=[first,second].filter(Boolean);
    if(sources.some(s=>q.imgCache.has(s.src)))throw Error('fixture unexpectedly cached');
    q.decodes=0;let returned=null,error=null,asked=0,dirty=q.dirty,oldConfirm=window.confirm;
    try{
     if(mode==='cancel'){q.dirty=true;window.confirm=()=>{asked++;return false};returned=await q.openProject(base,false)}
     else if(mode==='edit-during-preparation'){
      q.dirty=true;window.confirm=()=>++asked===1;
      q.onDecode=()=>{delete q.onDecode;q.edit()};
      returned=await q.openProject(base,false);
     }else returned=await q.desk.importData(base,'QA preflight');
    }catch(e){error=String(e)}finally{delete q.onDecode;window.confirm=oldConfirm;if(mode==='cancel')q.dirty=dirty}
    const cached=sources.map(s=>q.imgCache.has(s.src)),unchanged=before===digest(),catalogUnchanged=q.WS.guns.length===count&&q.state.gun===gun;
    const s=q.surfaces.get(first.name);
    const imported=s&&s.layers.length===1&&s.layers[0].canvas.width===4096&&Array.from(s.layers[0].canvas.getContext('2d').getImageData(1,1,1,1).data).join(',')==='170,53,39,255';
    const pass=mode==='cancel'?returned===false&&asked===1&&q.decodes===0&&cached.every(v=>!v)&&unchanged&&catalogUnchanged:
     mode==='edit-during-preparation'?returned===false&&asked===2&&q.editValue===23&&cached.every(v=>!v)&&catalogUnchanged:
     mode==='normal-import'?returned===true&&imported===true&&q.WS.guns.some(g=>g.name===first.name):
     !!error&&cached.every(v=>!v)&&unchanged&&catalogUnchanged;
    return {mode,returned,error,asked,decodes:q.decodes,cached,unchanged,catalogUnchanged,editValue:q.editValue,imported,pass};
   },mode);
   row.pageErrors=errors;row.pass=row.pass&&!errors.length;
   results.push(row);console.log('PREFLIGHT_QA '+JSON.stringify(row));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('import-preflight-results.json',JSON.stringify({baseline,results},null,2)+'\n');
 fs.unlinkSync(file);
 if(results.length!==5)process.exitCode=1;
 else if(baseline){
  const by=Object.fromEntries(results.map(r=>[r.mode,r]));
  // Require original defects, not just an arbitrary failed assertion.
  if(!(by.cancel.returned===false&&by.cancel.decodes>0&&by.cancel.cached[0]&&
      by['late-failure'].error&&by['late-failure'].cached[0]&&
      by['custom-base-late-failure'].error&&by['custom-base-late-failure'].cached[0]&&
      by['edit-during-preparation'].asked===1&&by['edit-during-preparation'].returned===true&&
      by['normal-import'].pass))process.exitCode=1;
 }else if(results.some(r=>!r.pass))process.exitCode=1;
});
