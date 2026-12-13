// DOM integration test of the full bundled application with isolated storage and stubbed drawing.
const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict');
const path=require('node:path'),{indexedDB}=require('fake-indexeddb');
const file=process.argv[2]||'Workshop_100.html',src=fs.readFileSync(file,'utf8');
const scripts=Array.from(src.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g),x=>x[1]).filter(x=>x.trim());
const dom=new JSDOM(src.replace(/<script(?: [^>]*)?>[\s\S]*?<\/script>/g,''),{url:'https://editor.test',runScripts:'outside-only'});
const w=dom.window,d=w.document,q=s=>d.querySelector(s);
const px=(a,b)=>({width:a,height:b,data:new Uint8ClampedArray(Math.min(4096*4096,a*b)*4)});
const fake=()=>new Proxy({createLinearGradient:()=>fake(),createRadialGradient:()=>fake(),measureText:()=>({width:24}),createPattern:()=>({setTransform(){}}),createImageData:px,getImageData:(x,y,w,h)=>px(w,h)},
 {get:(o,k)=>o[k]??(()=>{})});
class Observer{observe(){}disconnect(){}unobserve(){}}
class Matrix{scaleSelf(){return this}translateSelf(){return this}rotateSelf(){return this}}
Object.assign(w,{requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false}),confirm:()=>true,ResizeObserver:Observer,IntersectionObserver:Observer,TextEncoder,TextDecoder,Response,Request,Blob,File,DOMMatrix:Matrix,indexedDB,Path2D:class {constructor(){return fake()}},ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height})}}});
Object.defineProperty(w,'crypto',{value:crypto});w.URL.createObjectURL=()=> 'blob:sample';w.URL.revokeObjectURL=()=>{};
w.HTMLCanvasElement.prototype.getContext=function(k){return k==='2d'?this.mockCtx??=Object.assign(fake(),{canvas:this}):null};
w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,iVBORw0KGgoAAAAA';
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()};
w.HTMLImageElement.prototype.decode=async()=>{};
for(const k of ['naturalWidth','naturalHeight','width','height'])Object.defineProperty(w.HTMLImageElement.prototype,k,{get:()=>1024,set(){}});
Object.defineProperty(w.HTMLImageElement.prototype,'src',{set(x){this.setAttribute('src',x);queueMicrotask(()=>this.onload?.())},get(){return this.getAttribute('src')}});
const errors=[];w.addEventListener('error',e=>errors.push(e.error));
async function main(){
 w.eval(scripts[0]);w.pack80=[[],[],[],[]];w.opt=[[],[],[]];
 w.eval(scripts[1].replace('installWorkspace100();initCaps();','installWorkspace100();initCaps();window.testing={files94,installCache100,t:t100,WS,state,get design(){return design},selectGun,selectBase100,selectZone,setStep,fillZones100,captureProject,openProject,navigateHistory,resource100,firstFill100,get ready(){return projectEnabled}};'));
 await new Promise(r=>setTimeout(r,120));
 const ctx=w.testing,{WS,state}=ctx;
 console.log('loaded',WS.guns.length,state.step,ctx.ready);
 assert(ctx.ready);assert.equal(ctx.firstFill100,'plain');assert(ctx.design.zones.every(z=>z.f==='plain'));assert.equal(state.step,'model');assert(!q('#model100').hidden);
 for(const k of ['look','zones','finish','effects','code','model']){
  q('#spaces100 [data-w100="'+k+'"]').click();assert.equal(state.step,({look:'pa',finish:'finish'})[k]||k)
 }
 for(let l=0;l<5;l++){
  q('#language60').selectedIndex=l;q('#language60').dispatchEvent(new w.Event('change'));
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
 if(inputs.length===3){
  q('#pcfOpen').click();await setFiles(zip,[load(inputs[0])]);
  const search=q('#pcf96 input[type=search]');search.value='unusual_tesla_flash';search.oninput();
  await until(()=>q('#pcf96 article output').textContent.includes('unusual_tesla_flash'));
  assert(!q('#pcf96 .inspect100').hidden);
  assert(q('#pcf96 .inspect100 select').options.length>1);
  const view=q('#pcf96 .inspect100');view.open=true;await delay(50);
  assert(view.querySelector('p').textContent.includes('softglow.vtf'),view.querySelector('p').textContent);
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
 const invalid=JSON.parse(JSON.stringify(data));invalid.design.moduleZones={'bad':[{}]};
 await assert.rejects(ctx.openProject(invalid));assert.equal(ctx.design.zones.length,4);
 console.log('PASS automatic reconnect, quota handling, atomic updates and malformed project rejection');
 assert(!errors.length,errors.map(e=>e.stack).join('\n'));
 console.log('PASS navigation ×6, locales ×5, zones, finish, history, project round trip, variants, dialogs');
}
main().then(()=>{w.close();process.exit(0)}).catch(e=>{console.error(e.stack.slice(0,1800));process.exit(1)});
