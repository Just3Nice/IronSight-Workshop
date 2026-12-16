// Independent GPU allocation rollback audit: throw after actual GL writes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',renderer='  let want = -1;';
const start='      const parts = G.parts.map(P => {',end='      return { gi: i, G, parts, dTex: makeTex(d,true,false,ownTexture104), eTex: makeTex(e,false,false,ownTexture104), nTex: makeTex(nm||nmFromDiffuse(d),true,false,ownTexture104), bump: nm ? 1.0 : 0.45 };';
for(const x of [marker,renderer,start,end])assert.equal(source.split(x).length,2,x);
const file=path.resolve('../.selection-allocation-qa.html');
fs.writeFileSync(file,source.replace(renderer,renderer+'api.qaGL104=gl;api.qaActive104=()=>cur?.gi;api.qaCache104=()=>[...cache.keys()];').replace(marker,marker+'window.stabQA={selectGun,viewer,state,WS,captureProject};').replace(start,'      const finishQA104=api.qaAllocation104?.(i);try{\n'+start).replace(end,end+'\n      }finally{finishQA104?.()}'));
const results=[];
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const mode of ['bufferData','texImage2D','null-buffer','null-texture']){
   const context=await browser.newContext(),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(file).href);
   await page.waitForSelector('#projects:not([inert])',{timeout:60000});
   await page.waitForFunction(()=>window.stabQA&&stabQA.viewer.online103,null,{timeout:60000});
   const result=await page.evaluate(async mode=>{
    const q=stabQA,gl=q.viewer.qaGL104,old=q.state.gun,target=q.WS.guns.findIndex((g,i)=>i!==old&&!g.lazy&&!g.variantOf);
    const snapshot=()=>{const d=q.captureProject();delete d.saved;return JSON.stringify(d)};
    const before=snapshot(),buffers=[],textures=[];let injected=0,calls=0,bindingsBefore;
    const bindings=()=>[gl.ARRAY_BUFFER_BINDING,gl.ELEMENT_ARRAY_BUFFER_BINDING,gl.ACTIVE_TEXTURE,gl.TEXTURE_BINDING_2D,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL].map(k=>gl.getParameter(k));
    q.viewer.qaAllocation104=i=>{
     if(i!==target)return;
     bindingsBefore=bindings();
     const createBuffer=gl.createBuffer,createTexture=gl.createTexture,isNull=mode.startsWith('null-'),write=gl[mode];
     gl.createBuffer=function(){if(mode==='null-buffer'&&++calls===3){injected++;return null}const b=createBuffer.call(this);if(b)buffers.push(b);return b};
     gl.createTexture=function(){if(mode==='null-texture'&&++calls===2){injected++;return null}const t=createTexture.call(this);if(t)textures.push(t);return t};
     if(!isNull)gl[mode]=function(...args){const result=write.apply(this,args);if(++calls===(mode==='bufferData'?3:2)){injected++;throw Error('QA after actual '+mode)}return result};
     return ()=>{gl.createBuffer=createBuffer;gl.createTexture=createTexture;if(!isNull)gl[mode]=write};
    };
    let returned=null,error=null;try{returned=await q.selectGun(target)}catch(e){error=String(e)}finally{delete q.viewer.qaAllocation104}
    const liveBuffers=buffers.filter(b=>gl.isBuffer(b)).length,liveTextures=textures.filter(t=>gl.isTexture(t)).length;
    const unchanged=before===snapshot()&&q.state.gun===old&&q.viewer.qaActive104()===old,evicted=!q.viewer.qaCache104().includes(target);
    const bindingsRestored=bindingsBefore&&bindings().every((v,i)=>v===bindingsBefore[i]);
    const retry=await q.selectGun(target);
    return {mode,injected,returned,error,buffers:buffers.length,textures:textures.length,liveBuffers,liveTextures,unchanged,evicted,bindingsRestored,retry,pass:injected===1&&returned===false&&liveBuffers===0&&liveTextures===0&&unchanged&&evicted&&bindingsRestored&&retry===true&&q.viewer.qaActive104()===target};
   },mode);
   result.pageErrors=errors;result.pass=result.pass&&!errors.length;results.push(result);console.log('ALLOCATION_QA '+JSON.stringify(result));await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('selection-allocation-results.json',JSON.stringify(results,null,2)+'\n');fs.unlinkSync(file);
 if(results.length!==4||results.some(r=>!r.pass))process.exitCode=1;
});
