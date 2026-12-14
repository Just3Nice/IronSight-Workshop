// Test the shipped file in an isolated browser profile. Only expose functions in this copy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const channel=process.env.WORKSHOP_BROWSER||'chrome';
const file=path.resolve('../.decal-'+process.pid+'.html');
const anchor='installWorkspace100();install101();initCaps();';
const src=fs.readFileSync('../Workshop_104.html','utf8');
assert(src.includes(anchor));
fs.writeFileSync(file,src.replace(anchor,anchor+'window.deckQA={setStep,state,placeSticker,geo,get design(){return design},captureProject,openProject,addLayer,LA,hist,future,navigateHistory,restoreArt70,get pending(){return !!pendingMask104}};'));
(async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const p=await browser.newPage({viewport:{width:1440,height:990}}),errors=[];
  p.setDefaultTimeout(48000);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('dialog',d=>d.accept());
  const $=s=>p.locator(s),click=s=>$(s).evaluate(b=>b.click());
  const group=g=>click('#artTabs [data-name="'+g+'"]');
  const ready=async()=>{await p.waitForSelector('#projects:not([inert])');await p.evaluate(()=>deckQA.setStep('stickers'));await p.waitForSelector('#decalBar104 button:enabled',{state:'attached'})};
  const language=i=>$('#language60').evaluate((e,i)=>{e.selectedIndex=i;e.dispatchEvent(new Event('change'))},i);
  const search=s=>$('#artFind104').evaluate((e,s)=>{e.value=s;e.dispatchEvent(new Event('input'))},s);
  await p.goto(pathToFileURL(file).href);await ready();
  const cards=$('#artShelf button');
  assert.equal(await cards.count(),6);
  const stats=await p.evaluate(()=>{
   const a=[...document.querySelectorAll('#artShelf canvas')];
   return {unique:new Set(a.map(c=>c.toDataURL())).size,alpha:a.map(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v>5).length)}
  });
  assert.equal(stats.unique,6);assert(stats.alpha.every(n=>n>500&&n<25000),JSON.stringify(stats));
  console.log('PASS six designs',stats);
  const labels=['My images','Мои рисунки','Mes images','Meine Bilder','내 이미지'];
  for(let i=0;i<5;i++){
   await language(i);assert.equal(await $('#artTabs [data-name=mine]').textContent(),labels[i]);
   await search('прилив');assert.equal(await cards.count(),1);assert.equal(await cards.first().getAttribute('data-key'),'tide');
   await search('ZZZZZZ-no-such-decal');assert(await $('#artUse').isDisabled());await group('studio');
  }
  await language(1);await click('[data-key=tide]');await click('#artStar104');
  await group('fav');assert.equal(await cards.count(),1);
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=280;c.height=140;
   const x=c.getContext('2d');x.fillStyle='#25e6bf';x.fillRect(10,10,260,120);
   return c.toDataURL().split(',')[1]
  });
  const fileData={name:'Мой эскиз.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  await $('#artFiles104').setInputFiles([fileData,{...fileData,name:'Copy.png'},{...fileData,name:'Broken.png',buffer:Buffer.from('broken')}]);
  await p.waitForFunction(()=>document.querySelector('#artHint104').textContent.includes('Пропущено 1'));
  const result=await $('#artHint104').textContent();
  assert.match(result,/Добавлено 1 · Повторы 1 · Пропущено 1/);assert.equal(await cards.count(),1);
  console.log('PASS languages, search, bulk import',result);
  await p.reload();await ready();await group('fav');assert.equal(await cards.first().getAttribute('data-key'),'tide');
  await group('mine');assert.equal(await cards.count(),1);
  await p.waitForSelector('#artUse:enabled',{state:'attached'});
  const fx=s=>$('#decalFX104').evaluate((e,s)=>{e.value=s;e.dispatchEvent(new Event('input'))},s);
  await fx('star');await click('#artUse');
  const actual=await p.evaluate(()=>{
   const q=deckQA;
   q.placeSticker({part:0,tri:0,piece:0,u:.25,v:.25});
   const a=q.design.stickers.at(-1),d=q.captureProject();
   return [a.recipe70.name,a.style93,d.pictures[a.pic]?.startsWith('data:image/png;'),a.pic]
  });
  assert.deepEqual(actual.slice(0,3),['Мой эскиз','star',true]);
  await group('last');assert.equal(await cards.count(),1);
  await p.waitForSelector('#artUse:enabled',{state:'attached'});
  await click('#artRemove104');await p.waitForFunction(()=>!document.querySelector('#artShelf button'));
  const restored=await p.evaluate(async()=>{
   const q=deckQA,d=structuredClone(q.captureProject()),a=d.design.stickers.at(-1);
   const png=d.pictures[a.pic];await q.openProject(d,true);
   const b=q.design.stickers.at(-1);
   return [b.recipe70.name,b.style93,png===q.captureProject().pictures[b.pic]]
  });
  assert.deepEqual(restored,actual.slice(0,3));
  console.log('PASS saved artwork survives removal and native project reload');
  await p.evaluate(()=>{deckQA.setStep('stickers');deckQA.state.sel=deckQA.design.stickers.length-1});
  await group('archive');assert(await cards.count()>8);await click('[data-key=eye]');await fx('spark');await click('#artSwap');
  assert.deepEqual(await p.evaluate(()=>{const a=deckQA.design.stickers.at(-1);return [a.recipe70.id,a.style93]}),['eye','spark']);
  await group('studio');await click('[data-key=rush]');await fx('fire');await click('#artSwap');
  await p.evaluate(async()=>{await deckQA.navigateHistory(false);deckQA.restoreArt70(deckQA.design.stickers.at(-1))});
  assert.equal(await $('#artShelf [aria-pressed=true]').getAttribute('data-key'),'eye');
  await p.evaluate(()=>deckQA.navigateHistory(true));
  assert.equal(await p.evaluate(()=>deckQA.design.stickers.at(-1).recipe70.id),'rush');
  console.log('PASS legacy replacement and Undo/Redo');
  await p.setViewportSize({width:390,height:850});await group('studio');
  await p.evaluate(()=>deckQA.setStep('stickers'));
  for(let i=0;i<5;i++){
   await language(i);
   const dims=await $('#decalStudio').evaluate(b=>[b.clientWidth,b.scrollWidth]);
   assert(dims[1]<=dims[0]+2,JSON.stringify({language:i,dims}));
  }
  await p.setViewportSize({width:1440,height:990});
  for(const step of ['pa','pb']){
   const check=await p.evaluate(async step=>{
    const q=deckQA;q.setStep(step);await q.addLayer('solid');
    document.querySelector('#mKind [data-k=paint]').click();
    const mv=document.querySelector('#maskView');
    // Synthetic pen events are deterministic even when a collapsed dock hides the canvas.
    mv.setPointerCapture=()=>{};mv.getBoundingClientRect=()=>({left:0,top:0,width:400,height:400});
    const send=(name,id=7,x=64)=>mv.dispatchEvent(new PointerEvent(name,{pointerId:id,button:0,clientX:x,clientY:80}));
    const sample=()=>[q.LA().mask.strokes.length,q.hist.length,q.future.length,q.pending];
    const before=sample();send('pointerdown');send('pointermove',7,170);send('pointerup',9);
    const live=sample();window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));send('pointerup');
    const esc=sample();send('pointerdown');send('pointercancel');const cancel=sample();
    send('pointerdown');send('lostpointercapture');const lost=sample();
    send('pointerdown');send('pointerup',7,130);const commit=sample();
    await q.navigateHistory(false);const undo=sample();send('pointerdown');q.setStep('stickers');const away=sample();
    await q.navigateHistory(true);const redo=sample();
    return {before,live,esc,cancel,lost,commit,undo,away,redo}
   },step);
   console.log('MASK',step,JSON.stringify(check));
   assert(check.live[3]);for(const k of ['esc','cancel','lost'])assert.deepEqual(check[k],check.before);
   assert.equal(check.commit[0],1);assert.equal(check.undo[0],0);assert.deepEqual(check.away,check.undo);assert.equal(check.redo[0],1)
  }
  assert.deepEqual(errors,[]);console.log('PASS',channel,'mask gestures, mobile layout and library');
 }finally{await browser?.close();fs.unlinkSync(file)}
})().catch(e=>{console.error(e);process.exitCode=1});
