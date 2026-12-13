// Attach the probe only to a disposable test copy, never to the release.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
function probe(){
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
 const filename='../.check103.html',src=fs.readFileSync('../Workshop_103.html','utf8');
 fs.writeFileSync(filename,src.replace('let miniature=null','window.thumb103=surface;let miniature=null')
  .replace('canvas.dataset.ready=g.id;',()=> 'canvas.dataset.ready=g.id;('+recordFrame.toString()+')(canvas);')
  .replace(' const clock93=',()=> ' window.probe103='+probe.toString()+'; const clock93='));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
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
   if(!ok)console.log('SKIP WEBGL_lose_context unavailable',sel);return ok
  }
  for(let i=0;i<3;i++){
   if(i&&!await cycle('#gl'))break;
   await page.waitForSelector('#noGL',{state:'hidden'});
   const a=await page.evaluate(()=>window.probe103());
   console.log('PCF',i,a);assert.deepEqual(a.slice(0,4),[0,0,2,0]);assert(a[4]>20)
  }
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
   if(!result){console.log('SKIP WEBGL_lose_context unavailable',key);continue}
   console.log('catalog recovery',result);
   assert(result.before>0&&result.n>result.before&&result.visible>100);
   assert.equal(result.error,0);assert.equal(result.id,id)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close();fs.unlinkSync(filename)}
})().catch(e=>{console.error(e);process.exitCode=1});
