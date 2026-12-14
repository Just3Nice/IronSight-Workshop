// Attach the probe only to a disposable test copy, never to the release.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const channel=process.env.WORKSHOP_BROWSER||'chrome';
assert(['chrome','msedge'].includes(channel),'unsupported browser channel');
const required=process.env.WORKSHOP_REQUIRE_CONTEXT_LOSS==='1';
const result={testedSha:process.env.GITHUB_SHA||null,headSha:process.env.WORKSHOP_HEAD_SHA||null,channel,required,environment:'headless SwiftShader',checks:[],browserErrors:[],status:'FAIL'};
const report=__dirname+'/context-recovery-'+channel+'.json';
function pass(name,detail){result.checks.push({name,status:'PASS',detail})}
function skip(name){result.checks.push({name,status:'SKIP',reason:'WEBGL_lose_context unavailable'});assert(!required,name+': required extension unavailable')}

function probe(clear=false){
 if(clear)maps97.clear();
 if(!cur)return null;
 const z=[0,0,0],p=[z,z],white=[255,255,255];
 const layers=['star','ring'].map((material,i)=>({
  material,life:[2,2],burst:1,rate:0,delay:0,dist:[0,0],speed:[0,0],bias:z,
  box:p,offset:p,v:p,gravity:z,radius:[1,1],drag:0,spin:0,color:[white,white],
  alpha:[255,255],scale:[1,1],add97:!i
 }));
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const first=gl.getError(),old=maps97.size;
 const R=cur.G.L*.1; // cancel the normal offset for the identity test camera
 draw96({mvp:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},{spec96:{layers}},1,[0,-R*.1,0],[1,0,0],[0,1,0],[0,0,1],R,[1,1,1]);
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
 dirty=true;
 return [first,old,maps97.size,gl.getError(),a.reduce((m,v,i)=>i%4===3?m:Math.max(m,v),0)]
}
// The offscreen canvas is reset immediately after encoding. Read synchronously.
function recordFrame(canvas){
 const gl=canvas.getContext('webgl'),w=canvas.width,h=canvas.height,p=new Uint8Array(w*h*4);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
 let visible=0;
 for(let i=0;i<p.length;i+=4)if(p[i+3]&&(p[i]||p[i+1]||p[i+2]))visible++;
 const key=canvas===window.thumb103?'thumb':'dialog';
 (window.frames103??=[]).push({key,id:canvas.dataset.ready,n:+canvas.dataset.generation,visible,error:gl.getError()})
}
(async()=>{
 const filename='../.check103-'+process.pid+'.html',src=fs.readFileSync('../Workshop_104.html','utf8');
 fs.writeFileSync(filename,src.replace('let miniature=null','window.thumb103=surface;let miniature=null')
  .replace('canvas.dataset.ready=g.id;',()=> 'canvas.dataset.ready=g.id;('+recordFrame.toString()+')(canvas);')
  .replace('maps97.set(im,tex)','window.loseUpload?.();maps97.set(im,tex)')
  .replace(' const clock93=',()=> ' window.probe103='+probe.toString()+'; const clock93='));
 let browser;
 try{
  browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  result.browserVersion=browser.version();
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message);result.browserErrors.push(e.message)});
  await page.goto(pathToFileURL(filename).href);
  await page.waitForSelector('#projects:not([inert])');
  await page.waitForSelector('#glLoading',{state:'hidden'});
  async function cycle(sel){
   const ok=await page.locator(sel).evaluate(c=>{
    const ext=c.getContext('webgl').getExtension('WEBGL_lose_context');
    if(!ext)return false;
    c.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),300),{once:true});
    return new Promise(done=>{c.addEventListener('webglcontextrestored',()=>done(true),{once:true});ext.loseContext()})
   });
   return ok
  }
  for(let i=0;i<3;i++){
   if(i&&!await cycle('#gl')){skip('PCF context cycle '+i);break;}
   await page.waitForSelector('#noGL',{state:'hidden'});
   const a=await page.evaluate(()=>window.probe103());
   console.log('PCF',i,a);assert.deepEqual(a.slice(0,4),[0,0,2,0]);assert(a[4]>20);pass('PCF context cycle '+i,a)
  }
  // Invalidate the context after the first real sprite upload and before the next batch.
  const upload=await page.evaluate(async()=>{
   const c=document.querySelector('#gl'),gl=c.getContext('webgl'),ext=gl.getExtension('WEBGL_lose_context');
   if(!ext)return false;
   const restored=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('upload recovery timeout')),15000);
    c.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),300),{once:true});
    c.addEventListener('webglcontextrestored',()=>{clearTimeout(timeout);resolve(true)},{once:true})
   });
   window.loseUpload=()=>{window.loseUpload=null;ext.loseContext()};
   window.probe103(true);return restored
  });
  if(upload){
   await page.waitForSelector('#noGL',{state:'hidden'});
   const a=await page.evaluate(()=>window.probe103());assert.deepEqual(a.slice(0,4),[0,0,2,0]);assert(a[4]>20);
   console.log('PASS PCF upload loss and redraw',a);pass('PCF upload loss and redraw',a)
  }else skip('PCF upload loss and redraw');
  await page.click('#catalog94');
  await page.waitForFunction(()=>document.querySelector('#lib94 canvas').dataset.ready);
  const id=await page.locator('#lib94 canvas').getAttribute('data-ready');
  await page.locator('#lib94 nav input').fill(id);
  await page.waitForFunction(id=>document.querySelector('#lib94 canvas').dataset.ready===id&&
    document.querySelector('.list94 button.active img')?.naturalWidth===384,id);
  for(const key of ['dialog','thumb']){
   const result=await page.evaluate(async({key,id})=>{
    const c=key==='thumb'?window.thumb103:document.querySelector('#lib94 canvas');
    const ext=c.getContext('webgl').getExtension('WEBGL_lose_context');
    if(!ext)return null;
    const before=+c.dataset.generation;
    const img=document.querySelector('.list94 button.active img');
    const lost=new Promise(resolve=>c.addEventListener('webglcontextlost',()=>resolve(!c.dataset.ready),{once:true}));
    const restored=new Promise(resolve=>c.addEventListener('webglcontextrestored',()=>resolve(true),{once:true}));
    const limit=(p,t)=>Promise.race([p,new Promise((_,reject)=>setTimeout(()=>reject(Error(t)),10000))]);
    ext.loseContext();
    if(!await limit(lost,'no loss event'))throw Error('old ready marker');
    await new Promise(done=>setTimeout(done,300));
    ext.restoreContext();await limit(restored,'no restore event');
    const deadline=performance.now()+15000;
    while(performance.now()<deadline){
     const frame=window.frames103.find(f=>f.key===key&&f.id===id&&f.n>before);
     const current=document.querySelector('.list94 button.active img');
     if(frame&&current&&(key==='dialog'?c.dataset.ready===id:current!==img)){
      await current.decode();
      if(current.naturalWidth!==384)throw Error('thumbnail width');
      return {before,...frame}
     }
     await new Promise(done=>setTimeout(done,50))
    }
    throw Error('No fresh frame for '+key+' '+id)
   },{key,id});
   if(!result){skip('catalog '+key);continue}
   console.log('catalog recovery',result);
   assert(result.before>0&&result.n>result.before&&result.visible>100);
   assert.equal(result.error,0);assert.equal(result.id,id);pass('catalog '+key,result)
  }
  // Lose both preview contexts. Select another item, close and reopen before either restore.
  const race=await page.evaluate(async()=>{
   const box=document.querySelector('#lib94'),q=s=>box.querySelector(s);
   const pair=[q('canvas'),window.thumb103];
   const ext=pair.map(c=>c.getContext('webgl').getExtension('WEBGL_lose_context'));
   if(ext.includes(null))return null;
   const wait=(target,event)=>new Promise(resolve=>target.addEventListener(event,()=>resolve(true),{once:true}));
   const deadline=(p,reason)=>Promise.race([p,new Promise((_,reject)=>setTimeout(()=>reject(Error(reason)),15000))]);
   const before=pair.map(c=>+c.dataset.generation);
   const losses=pair.map(c=>wait(c,'webglcontextlost'));
   ext.forEach(e=>e.loseContext());await deadline(Promise.all(losses),'loss');
   if(pair.some(c=>c.dataset.ready))throw Error('stale marker');
   const old=q('.list94 button.active').dataset.id;
   q('[data-l103=reset]').click();
   const target=[...box.querySelectorAll('.list94 button:enabled')].find(b=>b.dataset.id!==old);
   if(!target)throw Error('second item unavailable');
   target.click();const id=target.dataset.id;
   const closed=wait(box,'close');q('#exit94').click();await deadline(closed,'close');
   document.querySelector('#catalog94').click();
   const search=q('nav input');search.value=id;search.dispatchEvent(new Event('input'));
   if(q('.list94 button.active')?.dataset.id!==id)throw Error('wrong selection');
   await new Promise(done=>setTimeout(done,350));
   const restored=pair.map(c=>wait(c,'webglcontextrestored'));
   ext[1].restoreContext();await deadline(restored[1],'surface');
   ext[0].restoreContext();await deadline(restored[0],'dialog');
   const until=performance.now()+15000;
   while(performance.now()<until){
    const records=['dialog','thumb'].map((key,i)=>window.frames103.find(f=>f.key===key&&f.n>before[i]&&f.id===id&&f.visible>100&&!f.error));
    const img=q('.list94 button.active img');
    if(records.every(Boolean)&&img&&pair[0].dataset.ready===id&&!q('#go94').disabled){
     await img.decode();return [old,id,records.map(f=>f.visible)]
    }
    await new Promise(done=>setTimeout(done,50))
   }
   throw Error('stale catalog after simultaneous loss')
  });
  console.log(race?'PASS simultaneous loss, switch, close, reopen':'SKIP missing extension',race);
  if(race)pass('simultaneous loss, switch, close, reopen',race);else skip('simultaneous catalog loss');
  assert.deepEqual(errors,[]);
  if(required)assert.equal(result.checks.filter(c=>c.status==='PASS').length,7);
  result.status=result.checks.some(c=>c.status==='SKIP')?'PARTIAL':'PASS';
 }finally{try{if(browser)await browser.close()}finally{if(fs.existsSync(filename))fs.unlinkSync(filename)}}
})().catch(e=>{result.status='FAIL';result.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>fs.writeFileSync(report,JSON.stringify(result,null,2)+'\n'));
