// Import immutable native .workshop downloads produced by the other browser.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const result={browser:process.env.WORKSHOP_BROWSER||'chrome',cases:[]};
const opposite=result.browser==='chrome'?'msedge':'chrome';
const dir=process.env.MIGRATION_FIXTURES||'../migration-opposite';
const report=JSON.parse(fs.readFileSync(path.join(dir,'historical-migration-results.json'),'utf8'));
assert.equal(report.browser,opposite);assert.equal(report.pass,true);assert.equal(report.cases.length,5);
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const source=fs.readFileSync('../Workshop_104.html','utf8'),file=path.resolve('../.cross-migration-qa.html');
const marker='installWorkspace100();install101();initCaps();';
assert.equal(source.split(marker).length,2);
fs.writeFileSync(file,source.replace(marker,marker+'window.crossQA104={captureProject,viewer,get desk(){return desk104},get surfaces(){return surfaces}};'));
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
 try{
  for(const producer of report.cases)for(const kind of ['export','edited']){
   const fixture=path.join(dir,'migration-fixtures',kind+'-'+producer.version+'.workshop');
   const raw=fs.readFileSync(fixture,'utf8'),original=JSON.parse(raw);
   if(kind==='export')assert.equal(sha(raw),producer.fixtureSha256,'fixture provenance');
   else assert.equal(original.version,6);
   const ctx=await browser.newContext({acceptDownloads:true}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(90000);
   try{
    await page.goto(pathToFileURL(file).href);await page.waitForSelector('#projects:not([inert])');
    await page.waitForFunction(()=>window.crossQA104&&crossQA104.desk&&crossQA104.viewer.online103);
    await page.locator('#projectFile').setInputFiles(fixture);
    await page.waitForSelector('#desk104 [data-doc="2"][aria-selected=true]');
    const pending=page.waitForEvent('download');await page.locator('#saveProject').evaluate(b=>b.click());
    const d=await pending,saved=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
    compare(original,saved);
    if(kind==='edited')assert.deepEqual(clean(saved),clean(original),'edited v6 byte payload semantics across browsers');
    assert.deepEqual(errors,[]);
    const row={producer:producer.version,kind,format:original.version,sourceBrowser:opposite,fixtureSha256:sha(raw),pass:true};
    result.cases.push(row);console.log('CROSS_MIGRATION_QA '+JSON.stringify(row));
   }finally{await ctx.close()}
  }
  result.pass=true;
 }finally{await browser.close()}
})().catch(e=>{result.error=e.stack||String(e);console.error(result.error);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('cross-migration-results.json',JSON.stringify(result,null,2)+'\n');fs.rmSync(file,{force:true});console.log('CROSS_MIGRATION_RESULT '+JSON.stringify(result));
});
