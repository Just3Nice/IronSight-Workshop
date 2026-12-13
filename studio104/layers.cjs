// Independently exercise the UI and actual PNG round trip in a throwaway browser profile.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const file=path.resolve('../.check-layers-'+process.pid+'.html');
const marker='installWorkspace100();install101();initCaps();';
const channel=process.env.WORKSHOP_BROWSER||'chrome';
(async()=>{
 const source=fs.readFileSync('../Workshop_104.html','utf8');
 assert(source.includes(marker));
 const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  fs.writeFileSync(file,source.replace(marker,marker+'window.testInk={startPaint,currentSurface,strokeStart,strokeEnd,paint,get dirty(){return projectDirty}};'));
  const p=await browser.newPage({acceptDownloads:true}),errors=[];
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>errors.push('crash'));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
  p.on('requestfailed',r=>errors.push(r.url().split('/').pop()));
  p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(file).href);await p.waitForSelector('#projects:not([inert])');
  const click=sel=>p.locator(sel).evaluate(b=>b.click());
  const edit=()=>p.evaluate(()=>testInk.startPaint());
  const tab=async id=>{
   await click('[data-doc="'+id+'"]');
   await p.waitForSelector('#desk104:not([inert])');
   assert.equal(await p.locator('#desk104 [aria-selected=true]').getAttribute('data-doc'),String(id))
  };
  const change=(id,value,event='change')=>p.evaluate(([id,v,e])=>{
   const el=document.getElementById(id);if(typeof v==='boolean')el.checked=v;else el.value=v;
   el.dispatchEvent(new Event(e,{bubbles:true}))
  },[id,value,event]);
  const stroke=(red,finish=true)=>p.evaluate(([red,finish])=>{
   const q=testInk;q.strokeStart();
   const x=q.paint.c.getContext('2d');x.fillStyle='rgb('+red+',42,57)';x.fillRect(8,9,5,5);
   q.paint.box=[8,9,13,14];if(finish)q.strokeEnd()
  },[red,finish]);
  const read=()=>p.evaluate(()=>{
   const {selected,layers}=testInk.currentSurface();
   const pixel=c=>c?Array.from(c.getContext('2d').getImageData(9,10,1,1).data):null;
   return {selected,layers:layers.map(l=>[l.name,l.visible,l.opacity,pixel(l.canvas),pixel(l.mask),!!l.inverted,!!l.bypass])}
  });
  const history=()=>p.evaluate(()=>[testInk.paint.undo.length,testInk.paint.redo.length,testInk.dirty]);
  const esc=()=>p.keyboard.press('Escape');
  const undo=()=>click('#pUndo'),redo=()=>click('#pRedo');
  await click('[data-act=new]');await p.waitForSelector('#desk104:not([inert])');
  await tab(1);await edit();
  const original=await read(),empty=await history();
  await stroke(62,false);await esc();assert.deepEqual(await read(),original);assert.deepEqual(await history(),empty);
  await change('inkName','Sea');await stroke(62);
  await click('#inkAdd');await change('inkName','Moon');await stroke(195);
  await click('[data-pt=hide]');
  const noMask=await read();
  await stroke(255,false);await esc();assert.deepEqual(await read(),noMask);
  await stroke(255);const masked=await read();assert.equal(masked.layers[1][4][3],255);
  await undo();assert.deepEqual(await read(),noMask);
  const beforeAlpha=await history();
  await change('inkAlpha',17,'input');await esc();
  assert.deepEqual(await history(),beforeAlpha);assert.deepEqual(await read(),noMask);
  await redo();assert.deepEqual(await read(),masked);
  await stroke(70,false);await esc();assert.deepEqual(await read(),masked);
  console.log('PASS',channel,'Escape preserves pixels, absent mask, opacity and redo');
  await change('inkAlpha',41,'input');await change('inkAlpha',41);
  await change('maskInvert',true);await change('maskBypass',true);await change('inkVisible',false);
  await click('#inkLower');
  const ordered=await read();
  assert.deepEqual(ordered,{selected:0,layers:[['Moon',false,41,[195,42,57,255],[255,42,57,255],true,true],['Sea',true,100,[62,42,57,255],null,false,false]]});
  await click('#inkDelete');const deleted=await read();assert.equal(deleted.layers.length,1);
  await tab(2);await tab(1);await edit();
  assert.deepEqual(await read(),deleted);
  await undo();assert.deepEqual(await read(),ordered);
  await undo();assert.equal((await read()).selected,1);
  await tab(2);await tab(1);await edit();
  await redo();assert.deepEqual(await read(),ordered);
  await redo();assert.deepEqual(await read(),deleted);
  await undo();assert.deepEqual(await read(),ordered);
  const retained=await history();
  await change('inkAlpha',13,'input');await tab(2);await tab(1);await edit();
  assert.deepEqual(await read(),ordered);assert.deepEqual(await history(),retained);
  console.log('PASS',channel,'layer order, delete, tab switch, history, visibility and mask flags');
  const download=p.waitForEvent('download');await click('#saveProject');
  const artifact=await download;assert(artifact.suggestedFilename().endsWith('.workshop'));
  await p.locator('#projectFile').setInputFiles(await artifact.path());
  await p.waitForSelector('#desk104 [data-doc="3"][aria-selected=true]');
  await edit();assert.deepEqual(await read(),ordered);
  assert.deepEqual(await history(),[0,0,false]);
  await click('[data-act=save]');await p.waitForSelector('#desk104:not([inert])');
  await p.reload();await p.waitForSelector('#projects:not([inert])');
  await p.waitForSelector('[data-act=restore]:not([hidden])',{state:'attached'});
  await click('[data-act=restore]');await p.waitForSelector('#desk104:not([inert])');
  await edit();assert.deepEqual(await read(),ordered);
  assert.deepEqual(errors,[]);
  console.log('PASS',channel,'downloaded .workshop, file import, checkpoint reload and 4K layer pixels')
 }finally{await browser.close();fs.rmSync(file,{force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
