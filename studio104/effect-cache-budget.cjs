// Actual browser decode and import: reduced QA-only limits, same admission logic.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',limit='const EFFECT_CACHE104=Object.freeze({bytes:128*1024*1024,entries:64});';
const baseline=process.env.EXPECT_BASELINE==='1';
assert.equal(source.split(marker).length,2);
if(!baseline)assert.equal(source.split(limit).length,2);
const file=path.resolve('../.effect-cache-budget-qa.html');
fs.writeFileSync(file,source.replace(limit,'const EFFECT_CACHE104={bytes:128*1024*1024,entries:64};').replace(marker,marker+'window.cacheQA104={frames93,pending93,decode93,frame93,captureProject,validateProjectLimits104,get desk(){return desk104},get design(){return design},viewer,reset(bytes,entries){frames93.clear();if(typeof EFFECT_CACHE104!=="undefined"){EFFECT_CACHE104.bytes=bytes;EFFECT_CACHE104.entries=entries}}};'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['lru','pinned-budget','import-budget']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(()=>window.cacheQA104&&cacheQA104.desk&&cacheQA104.viewer.online103&&cacheQA104.pending93.size===0,null,{timeout:60000});
   const row=await page.evaluate(async mode=>{
    const q=cacheQA104,srcs=[],rgba=[];
    for(let i=0;i<5;i++){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='rgb('+[30+i*30,80+i,140].join(',')+')';ctx.fillRect(0,0,64,64);srcs.push(c.toDataURL());rgba.push([30+i*30,80+i,140,255]);c.width=c.height=1}
    const snap=()=>({entries:q.frames93.size,bytes:[...q.frames93.values()].reduce((sum,v)=>sum+v.frames.reduce((n,f)=>n+4*f.c.width*f.c.height,0),0)});
    const digest=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
    const effect=media93=>({kind:'custom',space:'vol',tint:'#ffffff',media93,part:0,tri:0,weights:[1,0,0],radius:12,angle:0,tilt:0,rate:100,glow:100});
    const active=q.captureProject().active;
    q.reset(3*64*64*4,3);
    const rows=[];
    if(mode==='lru'){
     for(let i=0;i<3;i++)await q.decode93(srcs[i]);
     const original=q.frames93.get(srcs[0]);q.frame93(srcs[0],0);
     await q.decode93(srcs[3]);rows.push(snap());
     const first=q.frames93.has(srcs[0]),evicted=!q.frames93.has(srcs[1]);
     const again=await q.decode93(srcs[1]);rows.push(snap());
     const pixel=Array.from(again.frames[0].c.getContext('2d').getImageData(0,0,1,1).data);
     const pass=first&&evicted&&q.frames93.get(srcs[0])===original&&JSON.stringify(pixel)===JSON.stringify(rgba[1])&&rows.every(x=>x.entries===3&&x.bytes===49152);
     return {mode,rows,first,evicted,pixel,pass}
    }
    if(mode==='pinned-budget'){
     // Byte cap must work independently of count cap.
     q.reset(2*64*64*4,64);
     const a=await q.decode93(srcs[0]),b=await q.decode93(srcs[1]);
     q.design.motion91={...(q.design.motion91||{}),[active]:{fx:effect(srcs[0]),others:[effect(srcs[1])]}};
     let refused=false;try{await q.decode93(srcs[2])}catch{refused=true}
     rows.push(snap());
     const protectedFrames=q.frames93.get(srcs[0])===a&&q.frames93.get(srcs[1])===b;
     q.design.motion91[active].others=[];
     const c=await q.decode93(srcs[2]);rows.push(snap());
     const pass=refused&&protectedFrames&&q.frames93.get(srcs[0])===a&&!q.frames93.has(srcs[1])&&q.frames93.get(srcs[2])===c&&rows.every(x=>x.entries===2&&x.bytes===32768);
     return {mode,rows,refused,protectedFrames,pass}
    }
    const before=digest(),project=JSON.parse(before);
    project.design.motion91={...(project.design.motion91||{}),[active]:{fx:effect(srcs[0]),others:srcs.slice(1,4).map(effect)}};
    q.validateProjectLimits104(project);
    let refused=false,error=null;try{await q.desk.importData(project,'QA too many effects')}catch(e){refused=true;error=String(e)}
    const unchanged=before===digest();rows.push(snap());
    return {mode,rows,refused,error,unchanged,pass:refused&&unchanged&&rows[0].entries===0}
   },mode);
   row.pageErrors=errors;row.pass=row.pass&&!errors.length;results.push(row);console.log('EFFECT_BUDGET_QA '+JSON.stringify(row));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('effect-cache-budget-results.json',JSON.stringify({baseline,results},null,2)+'\n');fs.unlinkSync(file);
 if(results.length!==3)process.exitCode=1;
 else if(baseline){
  const [lru,pins,imp]=results;
  if(!(lru.rows[0].entries===4&&!lru.evicted&&!pins.refused&&!imp.refused&&imp.rows[0].entries>=4&&results.every(x=>!x.pageErrors.length)))process.exitCode=1;
 }else if(results.some(x=>!x.pass))process.exitCode=1;
});
