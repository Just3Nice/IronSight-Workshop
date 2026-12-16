// DOM integration test of the full bundled application with isolated storage and stubbed drawing.
const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict');
const path=require('node:path'),{indexedDB}=require('fake-indexeddb');
const file=process.argv[2]||'Workshop_104.html',src=fs.readFileSync(file,'utf8');
const scripts=Array.from(src.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g),x=>x[1]).filter(x=>x.trim());
const dom=new JSDOM(src.replace(/<script(?: [^>]*)?>[\s\S]*?<\/script>/g,''),{url:'https://editor.test',runScripts:'outside-only'});
const w=dom.window,d=w.document,q=s=>d.querySelector(s);
const px=(a,b)=>({width:a,height:b,data:new Uint8ClampedArray(Math.min(4096*4096,a*b)*4)});
const fake=()=>new Proxy({createLinearGradient:()=>fake(),createRadialGradient:()=>fake(),measureText:()=>({width:24}),createPattern:()=>({setTransform(){}}),createImageData:px,getImageData:(x,y,w,h)=>px(w,h)},
 {get:(o,k)=>o[k]??(()=>{})});
class Observer{observe(){}disconnect(){}unobserve(){}}
class Matrix{scaleSelf(){return this}translateSelf(){return this}rotateSelf(){return this}}
Object.assign(w,{requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false}),confirm:()=>true,ResizeObserver:Observer,IntersectionObserver:Observer,TextEncoder,TextDecoder,Response,Request,Blob,File,DOMMatrix:Matrix,indexedDB,Path2D:class {constructor(){return fake()}},ImageData:class{constructor(data,width,height){if(typeof data==="number")return px(data,width);Object.assign(this,{data,width,height})}}});
Object.defineProperty(w,'crypto',{value:crypto});w.URL.createObjectURL=()=> 'blob:sample';w.URL.revokeObjectURL=()=>{};
// Trace the actual renderer in a browser-free integration run. Pixel correctness
// of the same shaders is checked separately in Mesa by gpu.sh.
const trace=[],makeGL=()=>new Proxy({
 // Actual WebGL boolean, not generic Proxy object.
 isContextLost:()=>false,
 SCISSOR_BOX:42,getParameter:k=>k===42?[5,4,19,12]:8,isEnabled:()=>false,getExtension:()=>null,getUniformLocation:(_,k)=>k,
 getAttribLocation:(_,name)=>({aPos:0,aNrm:1,aUv:2,aZone:3,aPiece:4}[name]??1),
 getShaderParameter:()=>true,getProgramParameter:()=>true,
 uniform1f:(n,x)=>{if(['uSource101','uChannel','uSolo'].includes(n))trace.push([n,x])},
 uniform4f:(n,...args)=>{if(n==='uStudio101')trace.push([n,...args])},
 viewport:(_a,_b,x,y)=>trace.push(['size',x,y]),scissor:(...a)=>trace.push(['clip',...a]),
 deleteTexture:()=>trace.push(['delete']),drawElements:()=>trace.push(['draw'])
},{get:(o,k)=>o[k]??(k===k.toUpperCase()?k:()=>({}))});
const stub=makeGL();
Object.defineProperty(q('#gl'),'clientWidth',{value:400});
Object.defineProperty(q('#gl'),'clientHeight',{value:260});
w.HTMLCanvasElement.prototype.getContext=function(k){return k==='2d'?this.mockCtx??=Object.assign(fake(),{canvas:this}):process.env.TRACE_GL&&k==="webgl"?stub:null};
w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7Z0AAAAASUVORK5CYII=';
w.scrollTo=(x,y)=>w.scrollY=y;w.HTMLElement.prototype.scrollIntoView=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()};
w.HTMLImageElement.prototype.decode=async()=>{};
for(const k of ['naturalWidth','naturalHeight','width','height'])Object.defineProperty(w.HTMLImageElement.prototype,k,{get:()=>1024,set(){}});
Object.defineProperty(w.HTMLImageElement.prototype,'src',{set(x){this.setAttribute('src',x);queueMicrotask(()=>this.onload?.())},get(){return this.getAttribute('src')}});
const errors=[];w.addEventListener('error',e=>errors.push(e.error));
async function main(){
 w.eval(scripts[0]);w.pack80=[[],[],[],[]];w.opt=[[],[],[]];
 w.eval(scripts[1].replace('async function decodeProjectImage(src, size) {','async function decodeProjectImage(src, size) {window.testing.projectImageDecodes104++;').replace('   if(d.ink){if(d.live)', '   if(window.testing.failAfterOpen){window.testing.failAfterOpen=false;throw Error("post-open")} if(d.ink){if(d.live)').replace('  surfaces = full;', '  if(window.testing?.failAfterSelect){window.testing.failAfterSelect=false;throw Error("after-select")} surfaces = full;').replace('installWorkspace100();install101();initCaps();','installWorkspace100();install101();initCaps();window.testing={projectImageDecodes104:0,runtime(){return [hist.slice(),future.slice(),projectDirty,flowT,[...PICS.keys()],state.gun,state.zone,state.step]},replaceLazy(fn){const old=loadGun;loadGun=fn;return old},draftStore,replaceStore(f){let old=draftStore;draftStore=f;return old},get desk(){return desk104},invalidate(){gunWant++},MAX_LAYERS,refreshGunIndex,viewer,LA,stacks,edit91,slots93,stage101,split101,bank101,addLayer,dupLayer,anim91,setActive,files94,installCache100,t:t100,WS,state,get design(){return design},selectGun,selectBase100,selectZone,setStep,fillZones100,captureProject,openProject,navigateHistory,resource100,firstFill100,startPaint,stopPaint,paint,newSurface,gunName,get surfaces(){return surfaces},readProject,validateProjectLimits104,PROJECT_LIMITS104,budget104,texture98,readZip98,decodeGeometry,downloadProject,replaceSave(f){const old=saveWorkshopFile;saveWorkshopFile=f;return old},get ready(){return projectEnabled}};'));
 await new Promise(r=>setTimeout(r,120));
 const ctx=w.testing,{WS,state}=ctx;
 if(!process.env.TRACE_GL)ctx.viewer.setGun=async()=>true;
 console.log('loaded',WS.guns.length,state.step,ctx.ready);
 if(process.env.NATIVE_BOUNDARY){
  const limit=64*1024**2;
  let downloads=0,body;
  ctx.replaceSave((name,txt)=>{downloads++;body=txt});
  ctx.design.boundaryTest='中';
  const bytes=Buffer.byteLength(JSON.stringify(ctx.captureProject()));
  ctx.design.boundaryTest+='z'.repeat(limit-bytes);
  const len=()=>Buffer.byteLength(JSON.stringify(ctx.captureProject()));
  assert.equal(len(),limit);
  ctx.downloadProject();assert.equal(downloads,1);assert.equal(Buffer.byteLength(body),limit);
  ctx.design.boundaryTest+='z';
  assert.equal(len(),limit+1);
  const stringify104=w.JSON.stringify,blob104=w.Blob;let oversizedSerializations104=0,blobAllocations104=0;
  w.JSON.stringify=function(value,...args){
    if(value?.format==='Workshop'&&value?.design?.boundaryTest?.length>limit/2){oversizedSerializations104++;throw Error('oversized project serialized')}
    return stringify104.call(this,value,...args)
  };
  w.Blob=class extends blob104{constructor(...args){blobAllocations104++;super(...args)}};
  try{
    ctx.downloadProject();assert.equal(downloads,1);
    assert.equal(oversizedSerializations104,0,'oversized root must never reach JSON.stringify');
    assert.equal(blobAllocations104,0,'oversized root must never allocate Blob');
    assert.match(q('#projectStatus').textContent,/64 (MiB|МиБ|Mio)/);
  }finally{w.JSON.stringify=stringify104;w.Blob=blob104}
  console.log('PASS oversized export refused before root JSON serialization and Blob allocation');
  delete ctx.design.boundaryTest;
  assert(await ctx.openProject(JSON.parse(body),true));
  assert.equal(len(),limit);console.log('PASS native Blob: 67108864 byte export reopened, 67108865 blocked before save');process.exit(0);
 }
 assert(ctx.ready);assert.equal(ctx.firstFill100,'plain');assert(ctx.design.zones.every(z=>z.f==='plain'));assert.equal(state.step,'model');assert(!q('#model100').hidden);
 for(const k of ['look','zones','finish','effects','code','model']){
  q('#spaces100 [data-w100="'+k+'"]').click();assert.equal(state.step,({look:'pa',finish:'finish'})[k]||k)
 }
 for(let l=0;l<5;l++){
  q('#language60').selectedIndex=l;q('#language60').dispatchEvent(new w.Event('change'));
  assert.equal(q('#compare101 span').textContent,['Compare','Сравнить','Comparer','Vergleichen','비교'][l]);
  assert.equal(q('#spaces100 button[aria-pressed=true]').dataset.space101,'model');
  assert(q('#spaces100 button').textContent.trim());assert(q('#pref100 option').textContent.trim());
 }
 const indices=WS.guns.map((g,i)=>!g.lazy&&!g.variantOf?i:-1).filter(i=>i>=0);assert(indices.length>=2);
 const [a,b]=indices;await ctx.selectGun(a);
 q('#pref100 select').value='a';q('#pref100 select').dispatchEvent(new w.Event('change'));
 await ctx.selectGun(b);assert(ctx.design.zones.every(z=>z.f==='a'));
 q('#pref100 select').value='plain';q('#pref100 select').dispatchEvent(new w.Event('change'));
 ctx.selectZone(2);ctx.fillZones100('b',true);ctx.design.zones[2].gl=84;
 await ctx.selectGun(a);assert(ctx.design.zones.every(z=>z.f===ctx.firstFill100));
 ctx.fillZones100('solid');await ctx.selectGun(b);assert.equal(state.zone,2);assert.equal(ctx.design.zones[2].f,'b');assert.equal(ctx.design.zones[2].gl,84);
 await ctx.navigateHistory(false);assert.equal(state.gun,a);assert.equal(ctx.design.zones[0].f,ctx.firstFill100);
 await ctx.navigateHistory(true);assert.equal(ctx.design.zones[0].f,'solid');
 await ctx.selectGun(b);
 const data=JSON.parse(JSON.stringify(ctx.captureProject()));assert(data.models.length===2);
 console.log('project',data.active,data.step,data.models.length);
 ctx.fillZones100('a');assert(await ctx.openProject(data));
 assert.equal(state.gun,b);assert.equal(ctx.design.zones[2].gl,84);await ctx.selectGun(a);assert(ctx.design.zones.every(z=>z.f==='solid'));
 for(const i of indices)await ctx.selectGun(i);
 assert(ctx.captureProject().models.length<=3);
 const v=WS.guns.findIndex(x=>x.variantOf&&x.id==='qbz95-ice-refit');
 assert(v>=0);assert(await ctx.selectGun(v));assert(ctx.design.zones.every(z=>z.f==='plain'));assert.equal(q('#skinMenu').value,String(v));
 const base=WS.guns.findIndex(x=>x.name===WS.guns[v].variantOf);
 await ctx.selectGun(b);await ctx.selectBase100(base);assert.equal(state.gun,v);
 await ctx.selectGun(base);await ctx.selectGun(b);await ctx.selectBase100(base);assert.equal(state.gun,base);
 q('#pcfOpen').click();assert(q('#pcf96').open);assert(q('#pcf96 .resource100'));q('#pcf96').close();
 q('#catalog94').click();assert(q('#lib94 .resource100'));q('#lib94').close();
 // Wipe state, keyboard and clipping, including cleanup after a failed render.
 q('#sun101').click();assert(!q('#lighting101').hidden);
 for(const [k,v] of [['lightAngle',71],['exposure',140],['warmth',-84]]){
  const range=q('#'+k+'101');range.value=v;range.oninput();assert.equal(ctx.stage101[k],v)
 }
 q('#lighting101 button').click();assert.equal(ctx.stage101.exposure,100);assert.equal(ctx.stage101.lightAngle,0);
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(q('#lighting101').hidden);
 q('#compare101').click();assert(ctx.stage101.compare);assert(!q('#wipe101').hidden);
 const slider=q('#wipe101 [role=slider]');
 slider.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}));
 assert.equal(slider.getAttribute('aria-valuenow'),'60');
 if(process.env.TRACE_GL){
  trace.length=0;
  const shot=ctx.viewer.capture(1600,1000);assert(shot);assert.equal(shot.width,1600);
  assert.deepEqual(trace.filter(x=>x[0]==='size'),[['size',1600,1000],['size',400,260]]);
  assert.deepEqual(trace.filter(x=>x[0]==='clip'),[['clip',0,0,240,260],['clip',240,0,160,260],['clip',5,4,19,12]]);
  assert.deepEqual(trace.filter(x=>x[0]==='uSource101').map(x=>x[1]),[0,1,0]);
  assert(trace.some(x=>x[0]==='draw'));
  assert(trace.some(x=>x[0]==='uStudio101'));
  console.log('PASS clean capture, viewport restoration, lighting and scissor calls')
 }
 q('#backdrops101 [data-bg101=gray]').click();assert.equal(w.localStorage.getItem('workshop.background'),'gray');
 w.scrollY=823;q('#expand101').click();w.scrollY=12;assert(d.body.classList.contains('focus101'));
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!ctx.stage101.focus);assert.equal(w.scrollY,823);
 for(const initial of [false,true])for(const fail of [null,true,false]){
  let on=initial,box=[7,8,26,30],calls=[];
  const gl={enable(){on=true},disable(){on=false},scissor(...v){box=v},isEnabled:()=>on,getParameter:()=>box};
  const draw=()=>ctx.split101(gl,401,160,true,.6,side=>{
   assert(on);calls.push(side);assert.deepEqual(box,side?[0,0,241,160]:[241,0,160,160]);
   if(side===fail)throw Error('pass')
  });
  if(fail===null){draw();assert.deepEqual(calls,[true,false])}else assert.throws(draw,/pass/);
  assert.equal(on,initial);assert.deepEqual(box,[7,8,26,30])
 }
 console.log('PASS scissor x6 and Esc scroll');
 q('#compare101').click();
 // An old project used one A/B pair for every skin. Migrate without losing the original.
 const json=x=>JSON.parse(JSON.stringify(x));
 const legacy=json(data);legacy.version=5;
 for(const s of legacy.patterns)for(const l of s.layers){
  l.pixels=legacy.patternBank101.pool[l.pixels];
  if(l.up.image!=null)l.up.image=legacy.patternBank101.pool[l.up.image]
 }
 delete legacy.patternBank101;
 for(const version of [1,2,3,4,5,6]){
  const item=json(version===6?data:legacy);item.version=version;
  if(version===1){delete item.surfaces;item.full=null}
  assert(await ctx.openProject(item));const round=json(ctx.captureProject());
  assert.equal(round.version,6);assert(await ctx.openProject(round));assert.equal(ctx.gunName(),item.active)
 }
 console.log('PASS v1-v6 synthetic fixtures reopened as v6');
 legacy.patterns[0].layers[0].op=36;legacy.design.blend.o=72;
 assert(await ctx.openProject(legacy));await ctx.selectGun(a);ctx.setStep('pa');
 assert.equal(ctx.LA().op,36);assert.equal(ctx.design.blend.o,72);
 const rename=label=>{q('#layerName101').value=label;q('#layerName101').dispatchEvent(new w.Event('change'))};
 await ctx.addLayer('solid');rename('Indigo');ctx.LA().op=44;
 ctx.design.blend.o=18;ctx.setStep('pb');rename('Amber');
 assert.equal(q('#transfer101 button').textContent.slice(-1),'B');
 await ctx.selectGun(b);assert.equal(ctx.stacks[0].layers.length,1);assert.equal(ctx.design.blend.o,72);assert(!ctx.LA().label101);
 await ctx.navigateHistory(false);assert.equal(state.gun,a);assert(!ctx.LA().label101);
 await ctx.navigateHistory(true);assert.equal(ctx.LA().label101,'Amber');
 await ctx.selectGun(b);ctx.setStep('pa');
 const menu=q('#transfer101 select'),copy=q('#transfer101 button'),both=q('#transfer101 button+button');
 menu.value=WS.guns[a].name;assert(menu.value);await copy.onclick();
 assert.equal(ctx.LA().label101,'Indigo');assert.equal(ctx.LA().op,44);assert(!ctx.stacks[1].layers[0].label101);
 assert.equal(ctx.design.blend.o,72);
 await ctx.navigateHistory(false);assert.equal(ctx.stacks[0].layers.length,1);
 await ctx.navigateHistory(true);assert.equal(ctx.LA().label101,'Indigo');
 await both.onclick();assert.equal(ctx.stacks[1].layers[0].label101,'Amber');assert.equal(ctx.design.blend.o,18);
 await ctx.navigateHistory(false);assert.equal(ctx.design.blend.o,72);assert(!ctx.stacks[1].layers[0].label101);
 await ctx.navigateHistory(true);assert.equal(ctx.design.blend.o,18);
 rename('Another');ctx.LA().mask.inv=true;ctx.LA().op=57;ctx.design.blend.o=78;
 await ctx.selectGun(a);assert.equal(ctx.LA().label101,'Indigo');assert.equal(ctx.LA().op,44);assert.equal(ctx.design.blend.o,18);assert(!ctx.LA().mask.inv);
 ctx.dupLayer();assert.equal(ctx.LA().label101,'Indigo');
 const saved=json(ctx.captureProject());
 // Two distinct v6 projects sharing one asset. No history may cross a file boundary.
 const docA=json(saved);
 assert(await ctx.openProject(json(docA)));ctx.setStep('pa');
 rename('Session B');ctx.LA().op=23;
 const docB=json(ctx.captureProject());
 for(const [doc,label,op] of [[docA,'Indigo',44],[docB,'Session B',23],[docA,'Indigo',44]]){
  assert(await ctx.openProject(json(doc)));ctx.setStep('pa');
  const checkDoc=()=>{assert.equal(state.gun,a);assert.equal(ctx.LA().label101,label);assert.equal(ctx.LA().op,op)};
  checkDoc();await ctx.navigateHistory(false);checkDoc();await ctx.navigateHistory(true);checkDoc();
  rename('local');await ctx.navigateHistory(false);checkDoc();
  for(const key of ['name','id']){
   const conflict=json(doc);conflict.models[1][key]=conflict.models[0][key];
   await assert.rejects(ctx.openProject(conflict));checkDoc()
  }
  await ctx.navigateHistory(true);assert.equal(ctx.LA().label101,'local');
  await ctx.navigateHistory(false);checkDoc()
 }
 console.log('PASS same asset A/B/A, isolated file history, rejected duplicate names and IDs preserve redo');
 assert.equal(saved.version,6);assert.equal(saved.patternBank101.entries.length,1);assert.equal(saved.patternBank101.pool.length,1);
 const bad=json(saved);bad.patternBank101.entries[0][1].patterns[0].layers[0].pixels=99999;
 await assert.rejects(ctx.openProject(bad));assert.equal(state.gun,a);assert.equal(ctx.LA().label101,'Indigo');
 assert(await ctx.openProject(saved));await ctx.selectGun(b);
 assert.equal(ctx.LA().label101,'Another');assert.equal(ctx.LA().op,57);assert.equal(ctx.design.blend.o,78);assert(ctx.LA().mask.inv);
 const first=ctx.selectGun(a),second=ctx.selectGun(b);
 assert(await second);assert.equal(await first,false);assert.equal(state.gun,b);assert.equal(ctx.LA().label101,'Another');
 await ctx.selectGun(v);assert.equal(ctx.stacks[0].layers.length,1);assert.equal(ctx.design.blend.o,72);
 await ctx.selectGun(a);assert.equal(ctx.stacks[0].layers.length,3);
 ctx.setStep('effects');ctx.edit91({fx:{kind:'void',space:'vol',tint:'#ffaa00'},others:[{kind:'snow',space:'vol'}]});
 const eye=()=>q('.fxRow101 button:last-child');
 assert.equal(d.querySelectorAll('.fxRow101').length,2);eye().click();assert(ctx.slots93()[0].hidden101);
 assert(!ctx.slots93()[1].hidden101);
 await ctx.navigateHistory(false);assert(!ctx.slots93()[0].hidden101);await ctx.navigateHistory(true);assert(ctx.slots93()[0].hidden101);
 assert(await ctx.openProject(json(ctx.captureProject())));assert(ctx.slots93()[0].hidden101);
 eye().click();assert(!ctx.slots93()[0].hidden101);
 assert(await ctx.openProject(json(data)));
 console.log('PASS comparison, focus, legacy v5, copy A and A+B, deep isolation, undo & redo, project v6, race, visibility');
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 const until=async fn=>{for(let i=0;i<300&&!fn();i++)await delay(15);assert(fn(),'timed out waiting for '+fn)};
 const setFiles=(selector,items)=>{
  const input=q(selector);Object.defineProperty(input,'files',{value:items,configurable:true});return input.onchange()
 };
 const zip='#pcf96 input[accept=".zip"]',folder='#lib94 input[type=file]';
 const pcf='#pcf96 .resource100',models='#lib94 .resource100';
 const button=(k,action)=>q(k+' [data-w100="'+action+'"]');
 const load=path=>new File([fs.readFileSync(path)],path.split('/').pop());
 const inputs=process.argv.slice(3);
 if(process.env.ASSETS||inputs.length)assert.equal(inputs.length,3,'Expected ZIP and two catalog files');
 if(!inputs.length)console.log('SKIP local PCF and catalog files; use npm run assets -- <zip> <base> <variant>');
 if(inputs.length===3){
  q('#pcfOpen').click();await setFiles(zip,[load(inputs[0])]);
  const search=q('#pcf96 input[type=search]');search.value='unusual_tesla_flash';search.oninput();
  await until(()=>q('#pcf96 article output').textContent.includes('unusual_tesla_flash'));
  assert(!q('#pcf96 .inspect100').hidden);
  assert(q('#pcf96 .inspect100 select').options.length>1);
  const view=q('#pcf96 .inspect100');view.open=true;await delay(50);
  assert(view.querySelector('p').textContent.includes('softglow.vtf'),view.querySelector('p').textContent);
  const box=q('#pcf96 .watch101'),savedUI=q('#pcf96 .saved101'),[restart,pause,seek,timer,speed]=box.children;
  speed.value='0.25';speed.onchange();seek.value='2.51';seek.oninput();
  assert.equal(timer.textContent,'2.51');assert.equal(pause.getAttribute('aria-pressed'),'true');
  restart.click();assert.equal(pause.getAttribute('aria-pressed'),'false');assert(+timer.textContent<.1);
  savedUI.firstChild.click();assert.equal(JSON.parse(w.localStorage.getItem('workshop.pcf.favourites.1')).length,1);
  savedUI.lastChild.click();search.value='';search.oninput();
  assert.equal(q('#pcf96 select[size]').length,1);
  await until(()=>q('#pcf96 article output').textContent.includes('unusual_tesla_flash'));
  savedUI.firstChild.click();assert.equal(q('#pcf96 select[size]').length,0);
  savedUI.lastChild.click();search.value='unusual_tesla_flash';search.oninput();
  await until(()=>q('#pcf96 article output').textContent.includes('unusual_tesla_flash'));
  console.log('PASS PCF favourites, time controls and filtering');
  const old=q('#pcf96 article output').textContent;await setFiles(zip,[]);assert.equal(q('#pcf96 article output').textContent,old);
  await setFiles(zip,[new File(['not zip'],'broken.zip')]);assert.equal(q('#pcf96 article output').textContent,old);
  await button(pcf,'keep').onclick();assert.equal((await ctx.resource100('particles','info')).count,1);
  await button(pcf,'restore').onclick();await until(()=>q('#pcf96 article output').textContent!=='…');
  assert(q(pcf+' output').textContent===w.testing.t('active'),q(pcf+' output').textContent);
  q('#pcf96').close();
  q('#catalog94').click();await setFiles(folder,inputs.slice(1).map(load));await delay(30);
  assert(ctx.files94.has('acr')&&ctx.files94.has('v-acr-33133'));
  await button(models,'keep').onclick();
  assert.equal((await ctx.resource100('models','info')).count,2);
  ctx.files94.clear();await button(models,'restore').onclick();assert.equal(ctx.files94.size,2);assert(ctx.files94.has('v-acr-33133'));
  const v=WS.guns.findIndex(x=>x.id==='v-acr-33133');
  assert(v>=0&&await ctx.selectGun(v));assert.equal(state.gun,v);
  q('#lib94').close();
  button(models,'forget').click();await until(()=>button(models,'restore').disabled&&!q('#folder94').disabled);
  assert(!await ctx.resource100('models','info'));assert(await ctx.resource100('particles','info'));
  assert.equal(ctx.files94.size,2);
  console.log('PASS ZIP, texture details, missing files, cancel, bad ZIP, catalog, restoring and removing independent copies');
 }
 const host=d.createElement('div'),trigger=d.createElement('button');
 const blob=new File(['old'],'saved.zip');
 await ctx.resource100('probe','put',{name:'saved.zip',files:[blob],size:blob.size});
 let restored=0;
 const api=ctx.installCache100({key:'probe',host,open:trigger,inputs:[],read:async files=>{assert.equal(await files[0].text(),'old');assert.equal(files[0].name,'saved.zip');restored++}});
 trigger.click();await until(()=>restored===1);
 trigger.click();await delay(20);assert.equal(restored,1);
 api.attach([new File(['too big'],'new.zip')],'new.zip');
 Object.defineProperty(w.navigator,'storage',{value:{estimate:async()=>({usage:90,quota:92})}});
 await host.querySelector('[data-w100=keep]').onclick();
 assert.equal(host.querySelector('output').textContent,ctx.t('quota'));
 assert.equal((await ctx.resource100('probe','info')).name,'saved.zip');
 await assert.rejects(ctx.resource100('probe','put',{name:'fail',size:2,files:[null]}));
 assert.equal((await ctx.resource100('probe','info')).name,'saved.zip');
 const duplicate=json(data);duplicate.models.push({...duplicate.models[0],id:'zzz'});
 await assert.rejects(ctx.openProject(duplicate));
 const count=WS.guns.length;
 w.fetch=async()=>({ok:true,json:async()=>({guns:[],variants:[{name:WS.guns[0].name,id:'test-dupe',cat:'Sample'}]})});
 await ctx.refreshGunIndex(q('#gunMenu'));assert.equal(WS.guns.length,count);
 if(process.env.STRESS){
  assert(await ctx.openProject(json(data)));
  const sample=Array.from({length:12},(_,j)=>WS.guns.push({...WS.guns[indices[j%indices.length]],name:'Stress '+j,id:'stress-'+j})-1);
  for(const i of sample){
   await ctx.selectGun(i);
   for(let k=0;k<2;k++){
    ctx.setActive(k);await ctx.addLayer('upload',new w.Image());
    while(ctx.stacks[k].layers.length<ctx.MAX_LAYERS)await ctx.addLayer('solid');
    rename('model-'+i+'-'+k)
   }
  }
  const t=Date.now(),stored=JSON.stringify(ctx.captureProject()),start=Date.now();
  assert(await ctx.openProject(JSON.parse(stored)));
  console.log('Stress',sample.length,'models',stored.length,'chars, save',start-t,'ms reopen',Date.now()-start,'ms');
  for(const i of sample){
   await ctx.selectGun(i);
   for(let k=0;k<2;k++){
    const stack=ctx.stacks[k];assert.equal(stack.layers.length,ctx.MAX_LAYERS);
    assert(stack.layers[1].up.img);assert.equal(stack.layers.at(-1).label101,'model-'+i+'-'+k)
   }
  }
 }
 const invalid=JSON.parse(JSON.stringify(data));invalid.design.moduleZones={'bad':[{}]};
 // Exercise real tab actions and separate histories, including the browser checkpoint.
 const act104=async key=>{
  const b=q('#desk104 [data-act="'+key+'"]');
  assert(!b.disabled);const ok=await b.onclick();assert(ok,key+' '+q('#projectStatus').textContent)
 };
 const tab104=async id=>{assert(await q('[data-doc="'+id+'"]').onclick(),q('#projectStatus').textContent)};
 const n104=()=>d.querySelectorAll('#desk104 [data-doc]').length;
 assert.equal(n104(),1);
 assert(await ctx.openProject(json(docA)));ctx.setStep('pa');rename('North');
 ctx.viewer.reverse();const yaw104=ctx.viewer.camera?.().yaw;
 await act104('copy');assert.equal(n104(),2);assert.equal(ctx.LA().label101,'North');
 rename('South');await ctx.navigateHistory(false);assert.equal(ctx.LA().label101,'North');
 await tab104(1);assert.equal(ctx.LA().label101,'North');assert.equal(ctx.viewer.camera?.().yaw,yaw104);
 await ctx.navigateHistory(false);assert.equal(ctx.LA().label101,'Indigo');
 await tab104(2);await ctx.navigateHistory(true);assert.equal(ctx.LA().label101,'South');
 await act104('new');assert.equal(n104(),3);await ctx.selectGun(b);ctx.setStep('pa');rename('Third');
 await tab104(1);await ctx.navigateHistory(true);assert.equal(ctx.LA().label101,'North');assert.equal(state.gun,a);
 await tab104(3);assert.equal(state.gun,b);assert.equal(ctx.LA().label101,'Third');
 await act104('compare');assert.equal(d.querySelectorAll('#compare104 img').length,2);q('#compare104').close();
 await act104('save');assert(!q('[data-act=restore]').hidden);
 await act104('close');assert.equal(n104(),2);await act104('restore');assert.equal(n104(),5);
 assert.equal(ctx.LA().label101,'Third');assert.equal(state.gun,b);
 await tab104(5);assert.equal(ctx.LA().label101,'South');
 console.log('PASS workspace tabs, independent history, camera, comparison and IndexedDB checkpoint')
 const preserved=await ctx.draftStore(null,'workspace104');
 const oldWrite=ctx.replaceStore(async(value,key,...args)=>{
  if(key==='workspace104'&&value)throw new Error('QuotaExceededError');
  return oldWrite(value,key,...args)
 });
 assert.equal(await q('[data-act=save]').onclick(),false);
 ctx.replaceStore(oldWrite);
 assert.equal((await ctx.draftStore(null,'workspace104')).records.length,preserved.records.length);
 const damaged=json(preserved);damaged.records[0].assetId='wrong';
 await ctx.draftStore(damaged,'workspace104');
 const oldN=n104(),oldActive=ctx.gunName();
 assert.equal(await q('[data-act=restore]').onclick(),false);
 assert.equal(n104(),oldN);assert.equal(ctx.gunName(),oldActive);
 await ctx.draftStore(preserved,'workspace104');
 console.log('PASS checkpoint quota rejection and corrupt manifest leave current workspace intact');
 await assert.rejects(ctx.openProject(invalid));assert.equal(ctx.design.zones.length,4);
 console.log('PASS automatic reconnect, quota handling, atomic updates and malformed project rejection');
 const originalSetGun104=ctx.viewer.setGun;
 const stableGun104=state.gun,stableDesign104=JSON.stringify(ctx.design),stableSurfaces104=ctx.surfaces;
 ctx.viewer.setGun=async()=>false;
 const extraneous=json(data),added=json(data.models[0]),lenBefore=WS.guns.length;
 added.name='qa-new-104';added.id='qa-new-104';extraneous.models.push(added);extraneous.active=added.name;
 const oldSig=JSON.stringify(ctx.design);
 await assert.rejects(ctx.openProject(extraneous),/Renderer/);
 assert.equal(WS.guns.length,lenBefore);assert(!WS.guns.some(x=>x.id===added.id));
 assert.equal(JSON.stringify(ctx.design),oldSig);
 console.log('PASS rollback of staged slot on failed renderer');
 assert.throws(()=>ctx.budget104([{name:'a.pcf',size:96*1024**2},{name:'b.pcf',size:1}]));
 assert.throws(()=>ctx.budget104([{name:'a.vtf',size:1024**3+1}]));
 await assert.rejects(ctx.readZip98({size:1024**3+1}),/ZIP/);
 const frameHeader=Buffer.alloc(128);frameHeader.writeUInt16LE(4096,16);frameHeader.writeUInt16LE(4096,18);frameHeader.writeUInt16LE(64,24);
 await assert.rejects(ctx.texture98(new File([frameHeader],'sample.vtf')),/VTF budget/);
 console.log('PASS aggregate ZIP/PCF and VTF frame budgets');
 await assert.rejects(ctx.openProject(json(data)),/Renderer/);
 assert.equal(state.gun,stableGun104);
 assert.equal(JSON.stringify(ctx.design),stableDesign104);
 assert.strictEqual(ctx.surfaces,stableSurfaces104);
 ctx.viewer.setGun=async()=>{throw new Error('simulated renderer rejection')};
 await assert.rejects(ctx.openProject(json(data)),/Renderer/);
 assert.equal(state.gun,stableGun104);
 assert.equal(JSON.stringify(ctx.design),stableDesign104);
 assert.strictEqual(ctx.surfaces,stableSurfaces104);
 ctx.viewer.setGun=originalSetGun104;
 console.log('PASS renderer false/reject aborts project commit without changing active state');

 const digest104=()=>{const x=json(ctx.captureProject());delete x.saved;return JSON.stringify(x)};
 const beforeFault=digest104(),docs104=n104(),oldCamera104=ctx.viewer.camera?.();
 const priorRuntime104=ctx.runtime();
 ctx.failAfterSelect=true;
 await assert.rejects(ctx.desk.importData(json(data),'fail'),/after-select/);
 assert.equal(n104(),docs104);assert.equal(digest104()===beforeFault,true,'rollback contents');
 assert.deepEqual(ctx.viewer.camera?.(),oldCamera104);
 assert.deepEqual(ctx.runtime(),priorRuntime104,'history, redo, dirty, time, pictures and selection');
 ctx.failAfterOpen=true;
 await assert.rejects(ctx.desk.importData(json(extraneous),'later failure'),/post-open/);
 assert.equal(WS.guns.length,lenBefore,'leaked model on failed tab activation');
 assert(!WS.guns.some(g=>g.id===added.id));assert.equal(n104(),docs104);
 assert.deepEqual(ctx.runtime(),priorRuntime104);
 assert.equal(digest104()===beforeFault,true,'post-open rollback contents');
 console.log('PASS imported catalog rolled back after openProject returned');
 const clean104=ctx.viewer.setGun;
 ctx.viewer.setGun=async()=>{ctx.invalidate();return true};
 await assert.rejects(ctx.desk.importData(json(data),'stale'),/Renderer/);
 ctx.viewer.setGun=clean104;
 assert.equal(digest104()===beforeFault,true,'stale request');
 const charge=json(data);charge.design.zones[0].s=Infinity;assert.throws(()=>ctx.validateProjectLimits104(charge));
 console.log('PASS stale selection and rollback after commit injection');
 // A packed project carries its own geometry. Simulate lazy resolution at the selector boundary.
 const target104=WS.guns.findIndex(g=>g.name===data.active),slot104=WS.guns[target104];
 assert(target104>=0);
 let attempted104=0;
 const originalLazy104=ctx.replaceLazy(async()=>{attempted104++;throw Error('lazy rejection')});
 try{
  const originalSelector104=ctx.selectGun;
  WS.guns[target104]={...slot104,lazy:true};
  assert.equal(await originalSelector104(target104),false);
  assert.equal(attempted104,1);
 }finally{WS.guns[target104]=slot104;ctx.replaceLazy(originalLazy104);q('#glLoading').hidden=true}
 assert.equal(digest104(),beforeFault);assert.deepEqual(ctx.runtime(),priorRuntime104);
 // Delay a real tab switch. Reject overlapping actions while the first one is in flight.
 const active104=()=>+q('#desk104 [aria-selected=true]').dataset.doc;
 const start104=active104(),other104=start104===1?2:1;
 for(const id of [other104,start104,other104,start104]){
  const prev=active104();
  let release,announce;
  const entered=new Promise(done=>announce=done),gate=new Promise(done=>release=done);
  ctx.viewer.setGun=async(...args)=>{announce();await gate;return clean104.apply(ctx.viewer,args)};
  const pending=tab104(id);
  await Promise.race([entered,pending.then(()=>{throw Error('no delayed render')})]);
  assert.equal(await q('[data-doc="'+prev+'"]').onclick(),false);
  assert.equal(active104(),prev);release();await pending;ctx.viewer.setGun=clean104;
  assert.equal(active104(),id);
 }
 assert.equal(digest104()===beforeFault,true,'delayed tab state');assert.deepEqual(ctx.runtime(),priorRuntime104);
 console.log('PASS lazy rejection and delayed A/B/A and B/A/B with busy guard');
 const limits104=ctx.PROJECT_LIMITS104;
 const pngHeader104=Buffer.alloc(24);
 pngHeader104.set([137,80,78,71,13,10,26,10],0);
 pngHeader104.writeUInt32BE(13,8);
 pngHeader104.set(Buffer.from('IHDR'),12);
 pngHeader104.writeUInt32BE(limits104.maxImageDimension+1,16);
 pngHeader104.writeUInt32BE(1,20);
 const hugePng104='data:image/png;base64,'+pngHeader104.toString('base64');
 assert.throws(()=>ctx.validateProjectLimits104({pictures:{tooWide:hugePng104}}),/лимит ресурсов/i);
 let readOversize104=false;
 await ctx.readProject({size:limits104.maxFileBytes+1,text:async()=>{readOversize104=true;return '{}'}});
 assert.equal(readOversize104,false,'oversize file must be rejected before reading its text');
 const pack104=bytes=>Buffer.alloc(bytes).toString('base64');
 assert.throws(()=>ctx.decodeGeometry({parts:[{pos:pack104(12),nrm:pack104(3),uv:pack104(2),idx:pack104(6),scale:1}],pieces:[]}),/Несогласованные массивы геометрии/);
 console.log('PASS import file-size, image-dimension and geometry-shape guards');
 const nativeBlob104=w.Blob;
 let downloads104=0;
 const nativeSave104=ctx.replaceSave((...args)=>{downloads104++;return args});
 try{
  w.Blob=class{constructor(){this.size=ctx.PROJECT_LIMITS104.maxFileBytes+1}};
  for(const i of [0,2,3,4,1]){
   q('#language60').selectedIndex=i;q('#language60').dispatchEvent(new w.Event('change'));
   ctx.downloadProject();
   assert.equal(downloads104,0,'oversized export must not start a download');
   assert.match(q('#projectStatus').textContent,[/Export cancelled/,/повторного открытия/,/Exportation annulée/,/Export abgebrochen/,/내보내기/][i]);
  }

  w.Blob=class{constructor(){this.size=ctx.PROJECT_LIMITS104.maxFileBytes}};
  ctx.design.__qaNonFinite=Infinity;
  ctx.downloadProject();
  assert.equal(downloads104,0,'invalid export must not start a download');
  assert.match(q('#projectStatus').textContent,/некорректное число/i);
  delete ctx.design.__qaNonFinite;

  ctx.downloadProject();
  assert.equal(downloads104,1,'the inclusive size limit should remain exportable');
  assert.equal(q('#projectStatus').textContent,'Файл проекта подготовлен');
 }finally{
  w.Blob=nativeBlob104;
  ctx.replaceSave(nativeSave104);
 }
 console.log('PASS export guards reject oversized/invalid projects before download and accept the exact size boundary');

 // Fault injection through actual .workshop import/export, including a model
 // already present in the catalog that prepareProject would otherwise skip.
 const digestGeometry104=()=>{const data=ctx.captureProject();delete data.saved;return JSON.stringify(data)};
 const geomBaseline104=digestGeometry104(),geomRuntime104=ctx.runtime(),geomMenu104=q('#gunMenu').value;
 const geomData104=JSON.parse(geomBaseline104);
 const geomModel104=geomData104.models.find(g=>g.name===ctx.gunName());
 assert(geomModel104?.parts.length);
 const geomPart104=geomModel104.parts[0],geomGun104=WS.guns[state.gun],geomLive104=geomGun104.parts[0];
 const corruptGeometry104=(part,key)=>{
  const bytes=Buffer.from(part[key],'base64');
  if(key==='pos')bytes.writeFloatLE(NaN,0);
  else if(key==='idx')bytes.writeUInt16LE(Math.floor(Buffer.from(part.pos,'base64').length/12),0);
  else bytes[0]=geomGun104.pieces.length;
  return bytes.toString('base64');
 };
 const faultsGeometry104=['pos','idx'];
 if(geomPart104.pid&&geomGun104.pieces.length<256)faultsGeometry104.push('pid');
 for(const key of faultsGeometry104){
  const corrupted=JSON.parse(geomBaseline104);
  const part=corrupted.models.find(g=>g.name===ctx.gunName()).parts[0];
  part[key]=corruptGeometry104(part,key);
  await assert.rejects(ctx.openProject(corrupted,true),/лимит ресурсов проекта/i);
  assert.equal(digestGeometry104(),geomBaseline104);assert.deepEqual(ctx.runtime(),geomRuntime104);assert.equal(q('#gunMenu').value,geomMenu104);
  let calls=0;const originalSave=ctx.replaceSave(()=>{calls++}),originalValue=geomLive104[key];
  try{geomLive104[key]=part[key];ctx.downloadProject();assert.equal(calls,0);assert.match(q('#projectStatus').textContent,/лимит ресурсов проекта/i)}
  finally{geomLive104[key]=originalValue;ctx.replaceSave(originalSave)}
  assert.equal(digestGeometry104(),geomBaseline104);
 }
 console.log('PASS geometry contents rejected by actual import and export for known models; live state unchanged: '+faultsGeometry104.join(','));

 const poolProject104=JSON.parse(geomBaseline104),poolHeader104=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGPkz7vHAANMDEgANwcAQ/sBY3HH/b0AAAAASUVORK5CYII=','base64');
 poolHeader104.writeUInt32BE(8192,16);poolHeader104.writeUInt32BE(8192,20);
 let poolCrc104=0xffffffff;for(let i=12;i<29;i++){poolCrc104^=poolHeader104[i];for(let k=0;k<8;k++)poolCrc104=(poolCrc104>>>1)^((poolCrc104&1)?0xedb88320:0)}
 poolHeader104.writeUInt32BE((poolCrc104^0xffffffff)>>>0,29);
 const largePoolIndex104=poolProject104.patternBank101.pool.push('data:image/png;base64,'+poolHeader104.toString('base64'))-1;
 const aliasLayer104=pattern=>({...JSON.parse(JSON.stringify(pattern.layers[0])),up:{...pattern.layers[0].up,image:largePoolIndex104}});
 poolProject104.patterns[0]={selected:0,layers:[aliasLayer104(poolProject104.patterns[0]),aliasLayer104(poolProject104.patterns[0])]};
 poolProject104.patterns[1]={selected:0,layers:[aliasLayer104(poolProject104.patterns[1])]};
 const beforePoolDecodes104=ctx.projectImageDecodes104;
 await assert.rejects(ctx.openProject(poolProject104,true),/пиксели повторно используемых изображений/i);
 assert.equal(ctx.projectImageDecodes104,beforePoolDecodes104,'must reject before project image decoding');
 assert.equal(digestGeometry104(),geomBaseline104);
 console.log('PASS V6 pool aliases rejected before actual image decoder and live project unchanged');



 const brushKey104=ctx.gunName(),oldSurface104=ctx.surfaces.get(brushKey104);
 const brushSurface104=ctx.newSurface(d.createElement('canvas'),false);
 ctx.surfaces.set(brushKey104,brushSurface104);
 const oldUpdateBase104=ctx.viewer.updateBase;
 ctx.viewer.updateBase=()=>true;
 const undoMarker104={marker:'undo'},redoMarker104={marker:'redo'};
 await ctx.startPaint();
 assert.strictEqual(ctx.paint.undo,brushSurface104.undo);
 assert.strictEqual(ctx.paint.redo,brushSurface104.redo);
 ctx.paint.undo.push(undoMarker104);ctx.paint.redo.push(redoMarker104);
 ctx.stopPaint();
 assert.equal(brushSurface104.undo.length,1);
 assert.strictEqual(brushSurface104.undo[0],undoMarker104);
 assert.equal(brushSurface104.redo.length,1);
 assert.strictEqual(brushSurface104.redo[0],redoMarker104);
 assert.notStrictEqual(ctx.paint.undo,brushSurface104.undo);
 const secondSurface104=ctx.newSurface(d.createElement('canvas'),false);
 assert.notStrictEqual(secondSurface104.undo,brushSurface104.undo);
 assert.notStrictEqual(secondSurface104.redo,brushSurface104.redo);
 ctx.viewer.updateBase=oldUpdateBase104;
 if(oldSurface104)ctx.surfaces.set(brushKey104,oldSurface104);else ctx.surfaces.delete(brushKey104);
 console.log('PASS paint undo/redo belongs to Surface and survives stopPaint');
 assert(!errors.length,errors.map(e=>e.stack).join('\n'));
 console.log('PASS navigation ×6, locales ×5, zones, finish, history, project round trip, variants, dialogs');
}
main().then(()=>{w.close();process.exit(0)}).catch(e=>{console.error(e.stack.slice(0,1800));process.exit(1)});

