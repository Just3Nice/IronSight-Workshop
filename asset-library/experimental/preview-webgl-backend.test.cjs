'use strict';
const {createPreviewWebGLBackend}=require('./preview-webgl-backend.cjs');
const {createPreviewSession}=require('./preview-session.cjs');
const assert=(x,m)=>{if(!x)throw Error(m)};
const fail=(fn,expected)=>{let error;try{fn()}catch(e){error=e}assert(error?.message.includes(expected),'expected '+expected+', got '+error)};
function fixture({compile=true,glError=0,uploadFail=false,failTextureAt=0,derivatives=true,highp=true}={}){
 const live=new Set(),listeners=new Map(),stats={draws:0,alloc:0,lose:0,offsets:[],uploads:[],clears:0,encodes:0,peakTextures:0,uniforms:[],units:[],texParams:[]};let lost=false;
 const alloc=kind=>{const v={kind};live.add(v);stats.alloc++;stats.peakTextures=Math.max(stats.peakTextures,[...live].filter(x=>x.kind==='texture').length);return v};
 const del=v=>{assert(live.delete(v),'double delete '+v.kind)};
 const gl={NO_ERROR:0,MAX_TEXTURE_SIZE:1,VERTEX_SHADER:2,FRAGMENT_SHADER:3,COMPILE_STATUS:4,LINK_STATUS:5,HIGH_FLOAT:46,
  ARRAY_BUFFER:6,ELEMENT_ARRAY_BUFFER:7,STATIC_DRAW:8,FLOAT:9,DEPTH_TEST:10,COLOR_BUFFER_BIT:16,DEPTH_BUFFER_BIT:32,
  TEXTURE0:33,TEXTURE_2D:34,UNPACK_ALIGNMENT:35,TEXTURE_MIN_FILTER:36,TEXTURE_MAG_FILTER:37,LINEAR:38,
  TEXTURE_WRAP_S:39,TEXTURE_WRAP_T:40,CLAMP_TO_EDGE:41,RGBA:42,UNSIGNED_BYTE:43,TRIANGLES:44,UNSIGNED_SHORT:45,
  getShaderPrecisionFormat:(stage,type)=>{assert(stage===gl.FRAGMENT_SHADER&&type===gl.HIGH_FLOAT,'fragment highp query');return highp===null?null:{precision:highp?23:0};},
  createShader:()=>alloc('shader'),deleteShader:del,shaderSource(){},compileShader(){},getShaderParameter:()=>compile,getShaderInfoLog:()=> 'mock error',
  createProgram:()=>alloc('program'),deleteProgram:del,attachShader(){},linkProgram(){},getProgramParameter:()=>true,getProgramInfoLog:()=> '',
  createBuffer:()=>alloc('buffer'),deleteBuffer:del,bindBuffer(){},bufferData(){if(uploadFail)throw Error('mock upload failure')},
  createTexture:()=>alloc('texture'),deleteTexture:del,bindTexture(){},getAttribLocation:(_,n)=>({aPos:0,aUV:1,aViewPos:2,aNormal:3})[n]??-1,
  getUniformLocation:(_,n)=>n,getParameter:()=>2048,isContextLost:()=>lost,getError:()=>glError,
  getExtension:name=>name==='OES_standard_derivatives'?(derivatives?{}:null):({loseContext(){stats.lose++;lost=true;live.clear()}}),drawElements(mode,count,type,offset){stats.draws++;stats.offsets.push([count,offset]);}};
 for(const k of ['viewport','clearColor','clearDepth','enable','clear','useProgram','enableVertexAttribArray','vertexAttribPointer','activeTexture','pixelStorei','texParameteri','texImage2D','uniformMatrix4fv','uniform1i','disableVertexAttribArray'])gl[k]=()=>{};
 gl.clear=()=>stats.clears++;
 gl.uniform1f=(name,value)=>stats.uniforms.push([name,value]);
 gl.activeTexture=unit=>stats.units.push(unit);
 gl.texParameteri=(target,param,val)=>stats.texParams.push([param,val]);
 gl.texImage2D=(...args)=>{stats.uploads.push([...args[8]]);if(failTextureAt===stats.uploads.length)throw Error('mock texture upload failure');};
 const canvas={getContext:()=>gl,addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:(k,v)=>{if(listeners.get(k)===v)listeners.delete(k)},toDataURL:()=>{stats.encodes++;return 'data:image/png;base64,AAAA'}};
 return {canvas,live,listeners,stats,lose:()=>{lost=true;live.clear();listeners.get('webglcontextlost')?.()},gl};
}
function asset(id='a',revision='1'){
 return {id,revision,positions:new Float32Array([-1,-1,0,1,-1,0,0,1,0]),uvs:new Float32Array([0,0,1,0,.5,1]),indices:new Uint16Array([0,1,2]),
 mvp:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),texture:{width:1,height:1,rgba:new Uint8Array([255,0,0,255])}};
}
function grouped(){
 const a=asset(),red=a.texture;delete a.texture;
 a.indices=new Uint16Array([0,1,2,2,1,0]);
 a.groups=[{firstIndex:0,indexCount:3,texture:red},{firstIndex:3,indexCount:3,texture:{width:1,height:1,rgba:new Uint8Array([0,255,0,255])}}];
 return a;
}
function normalAsset(){
 const a=grouped();a.viewPositions=new Float32Array([-1,-1,-2,1,-1,-2,0,1,-2]);a.viewNormals=new Float32Array([0,0,1,0,0,1,0,0,1]);
 a.groups[0].normalMap={width:1,height:1,rgba:new Uint8Array([128,128,255,255])};
 a.groups[0].normalStrength=.5;return a;
}
async function run(){
 const results=[];
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  for(let i=0;i<20;i++){assert(b.render(asset()).startsWith('data:image/png'),'image');assert(f.live.size===1,'only program remains');}
  b.dispose();b.dispose();assert(!f.live.size&&!f.listeners.size&&f.stats.lose===1,'idempotent cleanup');results.push('20 repeated renders, cleanup');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,maxUploadBytes:100});
  const before=f.stats.alloc;fail(()=>b.render(asset()),'budget');assert(f.stats.alloc===before,'reject before allocation');b.dispose();results.push('byte budget');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});const a=asset();a.indices[2]=3;
  fail(()=>b.render(a),'index out of bounds');a.indices[2]=2;a.positions[0]=NaN;fail(()=>b.render(a),'nonfinite');
  fail(()=>b.render(asset(),{signal:{aborted:true}}),'aborted');assert(!f.stats.draws,'no invalid draws');b.dispose();results.push('invalid inputs and abort');}
 {const f=fixture({compile:false});fail(()=>createPreviewWebGLBackend({createCanvas:()=>f.canvas}),'shader');assert(!f.live.size&&!f.listeners.size,'compile failure cleanup');results.push('shader failure');}
 {const f=fixture({uploadFail:true}),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});fail(()=>b.render(asset()),'upload failure');assert(f.live.size===1,'partial upload cleanup');b.dispose();results.push('upload failure');}
 {const f=fixture({glError:1285}),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});fail(()=>b.render(asset()),'GL error');assert(f.live.size===1,'draw failure cleanup');b.dispose();results.push('draw failure');}
 {let s;const contexts=[];s=createPreviewSession({resolveAsset:async({id,revision})=>asset(id,revision),createBackend:()=>{const f=fixture();contexts.push(f);return createPreviewWebGLBackend({createCanvas:()=>f.canvas,onContextLost:()=>s.contextLost()})}});
  await s.capture({id:'a',revision:'1'});contexts[0].lose();assert(s.stats().cached===0,'cache invalidated');await s.capture({id:'a',revision:'1'});
  assert(contexts.length===2&&contexts[1].stats.draws===1,'fresh context');s.close();assert(contexts.every(f=>!f.live.size&&!f.listeners.size),'session cleanup');results.push('session context loss recovery');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});const a=grouped();
  for(let i=0;i<20;i++)b.render(a);
  assert(f.stats.draws===40&&f.stats.clears===20&&f.stats.encodes===20,'one clear and image per capture');
  assert(JSON.stringify(f.stats.offsets.slice(0,2))==='[[3,0],[3,6]]','byte offsets');
  assert(JSON.stringify(f.stats.uploads.slice(0,2))==='[[255,0,0,255],[0,255,0,255]]','texture binding order');
  assert(f.stats.peakTextures===1&&f.live.size===1,'single live texture and cleanup');b.dispose();results.push('multi-material order, shared depth, bounded texture lifetime');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});const bad=[];
  let a=grouped();a.groups[1].firstIndex=0;bad.push(a);
  a=grouped();a.groups[1].firstIndex=4;bad.push(a);
  a=grouped();a.groups.pop();bad.push(a);
  a=grouped();a.groups[1].indexCount=6;bad.push(a);
  a=grouped();a.groups[0].indexCount=2;bad.push(a);
  a=grouped();a.groups[1].texture.rgba=new Uint8Array(2);bad.push(a);
  const before=f.stats.alloc;
  for(const item of bad)fail(()=>b.render(item),'invalid preview');
  a=grouped();a.texture=a.groups[0].texture;fail(()=>b.render(a),'ambiguous');
  assert(f.stats.alloc===before&&!f.stats.draws,'all validation before draw allocation');
  b.dispose();results.push('reject incomplete, overlapping or malformed material groups');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,maxGroups:1});fail(()=>b.render(grouped()),'group count');b.dispose();
  const g=fixture(),c=createPreviewWebGLBackend({createCanvas:()=>g.canvas,maxUploadBytes:140});
  fail(()=>c.render(grouped()),'budget');assert(!g.stats.draws,'combined texture budget');c.dispose();results.push('material count and combined budget');}
 {const f=fixture({failTextureAt:2}),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  fail(()=>b.render(grouped()),'texture upload failure');assert(f.live.size===1&&f.stats.draws===1&&!f.stats.encodes,'no partial output');
  b.render(grouped());assert(f.stats.encodes===1&&f.live.size===1&&f.stats.draws===3,'fresh render after failure');
  b.dispose();results.push('second material failure and recovery');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true});
  b.render(normalAsset());assert(JSON.stringify(f.stats.uploads)==='[[255,0,0,255],[128,128,255,255],[0,255,0,255]]','normal upload');
  assert(JSON.stringify(f.stats.uniforms)==='[["uHasNormal",1],["uNormalStrength",0.5],["uHasNormal",0],["uNormalStrength",0]]','per group reset');
  assert(f.stats.peakTextures===2&&f.live.size===1&&f.stats.draws===2,'resource lifetime');b.dispose();results.push('normal map mixed groups and uniform reset');}
 {const f=fixture({derivatives:false});fail(()=>createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true}),'requires derivatives');
  assert(f.stats.lose===1&&!f.live.size&&!f.listeners.size,'unsupported context released');results.push('missing derivatives explicit refusal');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true});
  const a=normalAsset();a.groups[0].normalStrength=NaN;fail(()=>b.render(a),'normal strength');a.groups[0].normalStrength=.5;
  a.viewNormals[2]=0;fail(()=>b.render(a),'vertex normal');a.viewNormals[2]=1;a.groups[0].normalMap.rgba=new Uint8Array(3);fail(()=>b.render(a),'invalid preview');
  assert(!f.stats.draws&&f.live.size===1,'reject before upload');b.dispose();results.push('invalid normal inputs');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});fail(()=>b.render(normalAsset()),'not enabled');b.dispose();results.push('no silent normal downgrade');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true,maxUploadBytes:180});fail(()=>b.render(normalAsset()),'budget');assert(!f.stats.draws,'normal buffers included');b.dispose();results.push('normal input budget');}
 {const f=fixture({failTextureAt:2}),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true});
  fail(()=>b.render(normalAsset()),'texture upload failure');assert(f.live.size===1&&!f.stats.encodes,'normal upload cleanup');b.render(normalAsset());assert(f.stats.encodes===1&&f.live.size===1,'recover');b.dispose();results.push('normal upload failure recovery');}
{const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});const beforeAlloc=f.stats.alloc,beforeDraws=f.stats.draws;b.dispose();fail(()=>b.render(asset()),'preview backend disposed');assert(f.stats.alloc===beforeAlloc&&f.stats.draws===beforeDraws,'no allocation or draw after dispose');results.push('render after disposal');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  b.render(asset());f.lose();const a=f.stats.alloc,d=f.stats.draws,e=f.stats.encodes;
  fail(()=>b.render(asset()),'preview context lost');assert(f.stats.alloc===a&&f.stats.draws===d&&f.stats.encodes===e,'no work after context loss');
  b.dispose();assert(!f.live.size&&!f.listeners.size,'lost context cleanup');results.push('render after context loss');}
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  b.render(asset());const a=f.stats.alloc,d=f.stats.draws,e=f.stats.encodes;
  fail(()=>b.render(asset(),{signal:{aborted:true}}),'preview aborted');assert(f.stats.alloc===a&&f.stats.draws===d&&f.stats.encodes===e,'no work on aborted render');
  b.render(asset());assert(f.stats.draws===d+1&&f.stats.encodes===e+1&&f.live.size===1,'fresh render after abort');b.dispose();results.push('abort after successful render and recovery');}
 {for(const highp of [false,null]){const f=fixture({highp});
  fail(()=>createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true}),'requires fragment highp');
  assert(f.stats.alloc===0&&f.stats.lose===1&&!f.live.size&&!f.listeners.size,'unsupported precision rejected before allocation');}
  results.push('missing fragment highp explicit refusal');}
 {const f=fixture({highp:false}),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  assert(b.render(asset()).startsWith('data:image/png')&&f.stats.draws===1,'diffuse without highp');
  b.dispose();assert(!f.live.size&&!f.listeners.size,'diffuse cleanup');results.push('diffuse works without fragment highp');}

 // === Normal vector length boundary tests ===
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true});
  const a=normalAsset();
  // Length clearly above lower bound (0.00001) — should pass (< not <=)
  a.viewNormals=new Float32Array([5e-5,0,0,5e-5,0,0,5e-5,0,0]);
  assert(b.render(a).startsWith('data:image/png'),'normal length above lower bound');
  // Length clearly below lower bound — should fail
  a.viewNormals=new Float32Array([1e-6,0,0,1e-6,0,0,1e-6,0,0]);
  fail(()=>b.render(a),'vertex normal');
  // Length exactly at upper bound (2) via sqrt(2),sqrt(2),0 → hypot=2 — should pass (> not >=)
  a.viewNormals=new Float32Array([Math.SQRT2,Math.SQRT2,0,Math.SQRT2,Math.SQRT2,0,Math.SQRT2,Math.SQRT2,0]);
  assert(b.render(a).startsWith('data:image/png'),'normal length exactly at upper bound');
  // Length just above upper bound — should fail
  a.viewNormals=new Float32Array([1.5,1.5,0,1.5,1.5,0,1.5,1.5,0]);
  fail(()=>b.render(a),'vertex normal');
  b.dispose();results.push('normal vector length boundary precision (4)');}

 // === Deterministic texture parameter verification ===
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  const a=asset();
  assert(b.render(a).startsWith('data:image/png'),'texture params render');
  // Verify texParameteri was called with LINEAR for min/mag filter and CLAMP_TO_EDGE for wrap S/T
  const paramCalls=f.stats.texParams||[];
  let hasLinearMin=false,hasLinearMag=false,hasClampS=false,hasClampT=false;
  for(const call of paramCalls){
   if(call[0]===f.gl.TEXTURE_MIN_FILTER&&call[1]===f.gl.LINEAR)hasLinearMin=true;
   if(call[0]===f.gl.TEXTURE_MAG_FILTER&&call[1]===f.gl.LINEAR)hasLinearMag=true;
   if(call[0]===f.gl.TEXTURE_WRAP_S&&call[1]===f.gl.CLAMP_TO_EDGE)hasClampS=true;
   if(call[0]===f.gl.TEXTURE_WRAP_T&&call[1]===f.gl.CLAMP_TO_EDGE)hasClampT=true;
  }
  assert(hasLinearMin,'LINEAR min filter set');
  assert(hasLinearMag,'LINEAR mag filter set');
  assert(hasClampS,'CLAMP_TO_EDGE wrap S set');
  assert(hasClampT,'CLAMP_TO_EDGE wrap T set');
  b.dispose();results.push('deterministic texture parameters (4)');}

 // === Deterministic texture params for multi-group renders ===
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas});
  const a=grouped();
  assert(b.render(a).startsWith('data:image/png'),'multi-group texture params render');
  // Both textures should receive the same deterministic parameters
  const paramCalls=f.stats.texParams||[];
  let linearMinCount=0,linearMagCount=0,clampSCount=0,clampTCount=0;
  for(const call of paramCalls){
   if(call[0]===f.gl.TEXTURE_MIN_FILTER&&call[1]===f.gl.LINEAR)linearMinCount++;
   if(call[0]===f.gl.TEXTURE_MAG_FILTER&&call[1]===f.gl.LINEAR)linearMagCount++;
   if(call[0]===f.gl.TEXTURE_WRAP_S&&call[1]===f.gl.CLAMP_TO_EDGE)clampSCount++;
   if(call[0]===f.gl.TEXTURE_WRAP_T&&call[1]===f.gl.CLAMP_TO_EDGE)clampTCount++;
  }
  assert(linearMinCount>=2,'LINEAR min filter for each texture');
  assert(linearMagCount>=2,'LINEAR mag filter for each texture');
  assert(clampSCount>=2,'CLAMP_TO_EDGE wrap S for each texture');
  assert(clampTCount>=2,'CLAMP_TO_EDGE wrap T for each texture');
  b.dispose();results.push('deterministic texture params multi-group (4)');}

 // === Deterministic texture params with normal maps ===
 {const f=fixture(),b=createPreviewWebGLBackend({createCanvas:()=>f.canvas,normalMapping:true});
  const a=normalAsset();
  assert(b.render(a).startsWith('data:image/png'),'normal map texture params render');
  const paramCalls=f.stats.texParams||[];
  let linearMinCount=0,linearMagCount=0,clampSCount=0,clampTCount=0;
  for(const call of paramCalls){
   if(call[0]===f.gl.TEXTURE_MIN_FILTER&&call[1]===f.gl.LINEAR)linearMinCount++;
   if(call[0]===f.gl.TEXTURE_MAG_FILTER&&call[1]===f.gl.LINEAR)linearMagCount++;
   if(call[0]===f.gl.TEXTURE_WRAP_S&&call[1]===f.gl.CLAMP_TO_EDGE)clampSCount++;
   if(call[0]===f.gl.TEXTURE_WRAP_T&&call[1]===f.gl.CLAMP_TO_EDGE)clampTCount++;
  }
  // diffuse + normalMap = at least 4 parameter sets (each texture gets 4 params)
  assert(linearMinCount>=2,'LINEAR min filter for normal map textures');
  assert(linearMagCount>=2,'LINEAR mag filter for normal map textures');
  assert(clampSCount>=2,'CLAMP_TO_EDGE wrap S for normal map textures');
  assert(clampTCount>=2,'CLAMP_TO_EDGE wrap T for normal map textures');
  b.dispose();results.push('deterministic texture params with normals (4)');}

 return results;
}
module.exports={run};
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
