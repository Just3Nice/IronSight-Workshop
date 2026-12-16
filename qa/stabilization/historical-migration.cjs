// Historical exporter provenance: actual v5/v6 application exports, not version renumbering.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const result={browser:process.env.WORKSHOP_BROWSER||'chrome',cases:[]};
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fixtureDir=path.resolve('migration-fixtures');fs.mkdirSync(fixtureDir,{recursive:true});
const marker='initCaps();';
const pages=[];
const sourceVersions=['095','100','101','103','104'];
const clean=d=>{const x=JSON.parse(JSON.stringify(d));delete x.saved;return x};
function patternData(d){return d.patterns.map(s=>({selected:s.selected,layers:s.layers.map(l=>{const x={...l,up:{...l.up}};if(d.version===6){x.pixels=d.patternBank101.pool[l.pixels];if(x.up.image!=null)x.up.image=d.patternBank101.pool[x.up.image]}delete x.label101;return x})}))}
function compare(original,saved){
 assert.equal(saved.version,6);assert.equal(saved.active,original.active);
 for(const k of ['zone','step','playing91','finish90'])assert.deepEqual(saved[k],original[k],k);
 assert.deepEqual(patternData(saved),patternData(original),'pattern content');
 assert.deepEqual(saved.pictures,original.pictures,'pictures');
 const before=original.surfaces.map(s=>({...s,layers:s.layers.map(l=>({...l,mat:l.mat??null,placement:l.placement??null}))}));
 const after=saved.surfaces.map(s=>({...s,layers:s.layers.map(l=>({...l,mat:l.mat??null,placement:l.placement??null}))}));
 assert.deepEqual(after,before,'surface content');
 for(const k of ['zones','blend','over','stickers','motion91','transforms','moduleZones'])if(original.design[k]!==undefined)assert.deepEqual(saved.design[k],original.design[k],k);
 const modelMap=new Map(saved.models.map(m=>[m.name,m]));for(const m of original.models){const recovered=modelMap.get(m.name);assert(recovered,'model '+m.name);for(const k of ['id','parts','d','m','edge','pieces'])assert.deepEqual(recovered[k],m[k],k)}
 if(original.version===6)assert.deepEqual(saved.patternBank101,original.patternBank101,'bank');
}
(async()=>{
 const browser=await chromium.launch({channel:result.browser,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 async function boot(version){
  const original=fs.readFileSync('../Workshop_'+version+'.html','utf8');assert.equal(original.split(marker).length,2,'init anchor '+version);
  const file=path.resolve('../.migration-'+version+'-'+process.pid+'.html');pages.push(file);
  const hook='window.migrateQA104={captureProject,openProject,downloadProject,startPaint,stopPaint,currentSurface,strokeStart,strokeEnd,paint,WS,state,selectGun,gunName,stacks,get design(){return design},get surfaces(){return surfaces},PICS,viewer};';
  fs.writeFileSync(file,original.replace(marker,marker+hook));
  const context=await browser.newContext({acceptDownloads:true}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(90000);
  await p.goto(pathToFileURL(file).href);await p.waitForSelector('#projects:not([inert])');
  await p.waitForFunction(()=>window.migrateQA104&&migrateQA104.WS.guns.length>1);
  return {context,p,errors,hash:sha(original)};
 }
 async function download(p){const task=p.waitForEvent('download');await p.locator('#saveProject').evaluate(b=>b.click());const d=await task;assert(d.suggestedFilename().endsWith('.workshop'));const raw=fs.readFileSync(await d.path(),'utf8');return {raw,data:JSON.parse(raw)}}
 try{
  for(const version of sourceVersions){
   const old=await boot(version);
   await old.p.evaluate(async()=>{
    const q=migrateQA104;
    const first=q.state.gun,other=q.WS.guns.findIndex((g,i)=>i!==first&&!g.lazy&&g.parts?.length>0);
    if(other<0)throw Error('second built-in model absent');
    for(const [i,name,color] of [[first,'historical red', '#b43d2f'],[other,'historical blue','#3475c9']]){
     if(q.state.gun!==i)await q.selectGun(i);
     if(q.state.gun!==i)throw Error('model selection');
     await q.startPaint();const surface=q.currentSurface();
     if(!surface||!q.paint.on)throw Error('paint setup');
     const layer=surface.layers[0];layer.name=name;layer.opacity=37;layer.visible=true;
     q.strokeStart();const x=q.paint.c.getContext('2d');x.fillStyle=color;x.fillRect(9,11,7,8);q.paint.box=[9,11,16,19];q.strokeEnd();
     const mask=document.createElement('canvas');mask.width=mask.height=layer.canvas.width;const m=mask.getContext('2d');m.fillStyle='#ffffff';m.fillRect(9,11,7,8);layer.mask=mask;layer.inverted=true;layer.bypass=false;
     q.stopPaint();
    }
    q.stacks[0].layers[0].op=31;q.stacks[1].layers[0].op=73;
    document.querySelector('#sName').value='Migration fixture';document.querySelector('#sCredit').value='QA';
   });
   const exported=await download(old.p);assert.equal(exported.data.version,+version>=101?6:5);
   assert.equal(exported.data.surfaces.length,2);assert.equal(exported.data.models.length,2);
   fs.writeFileSync(path.join(fixtureDir,'export-'+version+'.workshop'),exported.raw);
   assert.deepEqual(old.errors,[],'historical page errors '+version);await old.context.close();
   const current=await boot('104');
   try{
    await current.p.locator('#projectFile').setInputFiles(path.join(fixtureDir,'export-'+version+'.workshop'));
    await current.p.waitForSelector('#desk104 [data-doc="2"][aria-selected=true]');
    const migrated=await download(current.p);compare(exported.data,migrated.data);
    // Edit imported data through actual paint workflow, save, reopen, save again.
    await current.p.evaluate(async()=>{const q=migrateQA104;await q.startPaint();q.strokeStart();const x=q.paint.c.getContext('2d');x.fillStyle='#4b2067';x.fillRect(40,41,4,5);q.paint.box=[40,41,44,46];q.strokeEnd();q.stopPaint()});
    const edited=await download(current.p);assert.notDeepEqual(edited.data.surfaces,migrated.data.surfaces,'edit saved');
    const editedFile=path.join(fixtureDir,'edited-'+version+'.workshop');fs.writeFileSync(editedFile,edited.raw);
    await current.p.locator('#projectFile').setInputFiles(editedFile);
    await current.p.waitForSelector('#desk104 [data-doc="3"][aria-selected=true]');
    const reopened=await download(current.p);assert.deepEqual(clean(reopened.data),clean(edited.data),'stable v6 after file reimport');
    assert.deepEqual(current.errors,[],'current page errors');
    const row={version,format:exported.data.version,producerSha256:old.hash,fixtureSha256:sha(exported.raw),models:exported.data.models.length,surfaces:exported.data.surfaces.length,bytes:Buffer.byteLength(exported.raw),pass:true};
    result.cases.push(row);console.log('MIGRATION_QA '+JSON.stringify(row));
   }finally{await current.context.close()}
  }
  result.pass=true;
 }finally{await browser.close()}
})().catch(e=>{result.error=e.stack||String(e);console.error(result.error);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('historical-migration-results.json',JSON.stringify(result,null,2)+'\n');for(const file of pages)fs.rmSync(file,{force:true});
 console.log('MIGRATION_RESULT '+JSON.stringify(result));
});
