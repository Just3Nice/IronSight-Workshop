// Synthetic legacy schemas based on the explicit reader branches, not archival v1-v4 files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();';
assert.equal(source.split(marker).length,2);
const file=path.resolve('../.legacy-schema-qa.html'),dir=path.resolve('legacy-fixtures');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(file,source.replace(marker,marker+'window.legacyQA104={captureProject,validateProjectLimits104,viewer,get surfaces(){return surfaces},get desk(){return desk104},get design(){return design}};'));
const results={browser:process.env.WORKSHOP_BROWSER||'chrome',cases:[],provenance:'synthetic; reader-schema probes only'};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),clean=x=>{const c=JSON.parse(JSON.stringify(x));delete c.saved;return c};
async function download(p){const task=p.waitForEvent('download');await p.locator('#saveProject').evaluate(b=>b.click());const d=await task;assert(d.suggestedFilename().endsWith('.workshop'));const raw=fs.readFileSync(await d.path(),'utf8');return {raw,data:JSON.parse(raw)}}
(async()=>{
 const browser=await chromium.launch({channel:results.browser,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const version of [1,2,3,4]){
   const ctx=await browser.newContext({acceptDownloads:true}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(90000);
   try{
    await p.goto(pathToFileURL(file).href);await p.waitForSelector('#projects:not([inert])');
    await p.waitForFunction(()=>window.legacyQA104&&legacyQA104.desk&&legacyQA104.viewer.online103);
    const fixture=await p.evaluate(version=>{
     const q=legacyQA104,d=JSON.parse(JSON.stringify(q.captureProject()));
     const pool=d.patternBank101.pool;
     for(const pattern of d.patterns)for(const layer of pattern.layers){
      layer.pixels=pool[layer.pixels];if(layer.up.image!=null)layer.up.image=pool[layer.up.image];delete layer.label101
     }
     d.version=version;delete d.patternBank101;
     const raster=(color,size=4096,transparent=false)=>{
      const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');x.fillStyle=color;
      if(transparent)x.fillRect(10,11,8,9);else x.fillRect(0,0,size,size);
      const png=c.toDataURL();c.width=c.height=1;return png;
     };
     const base=raster('#a23c18'),red=raster('#b43d2f',4096,true),blue=raster('#3475c9',4096,true),mask=raster('#ffffff',4096,true);
     const common={name:'Layer A',visible:true,opacity:47,pixels:red};
     if(version===1){delete d.surfaces;d.full={gun:d.active,pixels:base};d.layout91=false}
     else{
      const second={name:'Layer B',visible:false,opacity:71,pixels:blue};
      if(version>=3){common.mask=mask;common.inverted=true;common.bypass=false;common.blend='source-over'}
      if(version===4){
       common.mat={enabled:true,clip:true,levels:[70,20,100,80,40],maps:{Roughness:raster('#707070',1024)}};
       common.placement={x:0,y:0,yaw:0,pitch:0,zoom:1,angle:0,size:20,flip:false,source:raster('#3a274e',64)};
      }
      d.surfaces=[{gun:d.active,selected:1,base,alpha90:83,layers:[common,second]}];
     }
     q.validateProjectLimits104(d);
     return JSON.stringify(d);
    },version);
    const original=JSON.parse(fixture),inFile=path.join(dir,'synthetic-v'+version+'.workshop');fs.writeFileSync(inFile,fixture);
    await p.locator('#projectFile').setInputFiles(inFile);await p.waitForSelector('#desk104 [data-doc="2"][aria-selected=true]');
    async function inspect(){return p.evaluate(()=>{
     const q=legacyQA104,d=q.captureProject(),s=q.surfaces.get(d.active);
     const pixel=c=>Array.from(c.getContext('2d').getImageData(12,13,1,1).data);
     return {active:d.active,version:d.version,selected:s.selected,custom:s.custom,alpha:s.alpha90,base:pixel(s.base),layers:s.layers.map(l=>({name:l.name,opacity:l.opacity,visible:l.visible,pixel:pixel(l.canvas),mask:l.mask?pixel(l.mask):null,inverted:!!l.inverted,bypass:!!l.bypass,mat:l.mat?{levels:l.mat.levels,roughness:pixel(l.mat.maps.Roughness)}:null,placement:l.placement||null}))}
    })}
    const live=await inspect();
    assert.equal(live.version,6);assert.equal(live.active,original.active);assert.equal(live.custom,true);assert.deepEqual(live.base,[162,60,24,255]);
    if(version===1){assert.equal(live.layers.length,1);assert.equal(live.selected,0);assert.equal(live.alpha,100);assert.deepEqual(live.layers[0].pixel,[0,0,0,0])}
    else{
     assert.equal(live.selected,1);assert.equal(live.alpha,83);assert.equal(live.layers.length,2);
     assert.deepEqual(live.layers.map(l=>[l.name,l.opacity,l.visible,l.pixel]),[['Layer A',47,true,[180,61,47,255]],['Layer B',71,false,[52,117,201,255]]]);
     assert.deepEqual(live.layers[0].mask,version>=3?[255,255,255,255]:null);assert.equal(live.layers[0].inverted,version>=3);assert.equal(live.layers[0].bypass,false);
     if(version===4){assert.deepEqual(live.layers[0].mat,{levels:[70,20,100,80,40],roughness:[112,112,112,255]});assert.deepEqual(live.layers[0].placement,original.surfaces[0].layers[0].placement)}
    }
    const saved=await download(p),savedFile=path.join(dir,'migrated-v'+version+'.workshop');fs.writeFileSync(savedFile,saved.raw);
    assert.equal(saved.data.version,6);assert.equal(saved.data.surfaces[0].base,version===1?original.full.pixels:original.surfaces[0].base);
    if(version!==1){assert.deepEqual(saved.data.surfaces[0].layers.map(l=>l.pixels),original.surfaces[0].layers.map(l=>l.pixels));assert.equal(saved.data.surfaces[0].layers[0].mask,original.surfaces[0].layers[0].mask??null)}
    await p.locator('#projectFile').setInputFiles(savedFile);await p.waitForSelector('#desk104 [data-doc="3"][aria-selected=true]');
    assert.deepEqual(await inspect(),live);
    const round=await download(p);assert.deepEqual(clean(round.data),clean(saved.data));
    assert.deepEqual(errors,[]);
    const row={version,fixtureSha256:sha(fixture),migratedSha256:sha(saved.raw),layers:live.layers.length,mask:!!live.layers[0].mask,material:!!live.layers[0].mat,stable:true,pass:true};
    results.cases.push(row);console.log('LEGACY_QA '+JSON.stringify(row));
   }finally{await ctx.close()}
  }
  results.pass=true;
 }finally{await browser.close()}
})().catch(e=>{results.error=e.stack||String(e);console.error(results.error);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('legacy-schema-results.json',JSON.stringify(results,null,2)+'\n');fs.rmSync(file,{force:true});
 console.log('LEGACY_RESULT '+JSON.stringify(results));
});
