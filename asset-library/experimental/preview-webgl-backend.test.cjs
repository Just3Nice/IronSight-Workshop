'use strict';
const {createPreviewWebGLBackend}=require('./preview-webgl-backend.cjs');
const {createPreviewSession}=require('./preview-session.cjs');
const assert=(x,m)=>{if(!x)throw Error(m)};
const fail=(fn,expected)=>{let error;try{fn()}catch(e){error=e}assert(error?.message.includes(expected),'expected '+expected+', got '+error)};
function fixture({compile=true,glError=0,uploadFail=false}={}){
 const live=new Set(),listeners=new Map(),stats={draws:0,alloc:0,lose:0};let lost=false;
 const alloc=kind=>{const v={kind};live.add(v);stats.alloc++;return v};
 const del=v=>{assert(live.delete(v),'double delete '+v.kind)};
 const gl={NO_ERROR:0,MAX_TEXTURE_SIZE:1,VERTEX_SHADER:2,FRAGMENT_SHADER:3,COMPILE_STATUS:4,LINK_STATUS:5,
  ARRAY_BUFFER:6,ELEMENT_ARRAY_BUFFER:7,STATIC_DRAW:8,FLOAT:9,DEPTH_TEST:10,COLOR_BUFFER_BIT:16,DEPTH_BUFFER_BIT:32,
  TEXTURE0:33,TEXTURE_2D:34,UNPACK_ALIGNMENT:35,TEXTURE_MIN_FILTER:36,TEXTURE_MAG_FILTER:37,LINEAR:38,
  TEXTURE_WRAP_S:39,TEXTURE_WRAP_T:40,CLAMP_TO_EDGE:41,RGBA:42,UNSIGNED_BYTE:43,TRIANGLES:44,UNSIGNED_SHORT:45,
  createShader:()=>alloc('shader'),deleteShader:del,shaderSource(){},compileShader(){},getShaderParameter:()=>compile,getShaderInfoLog:()=> 'mock error',
  createProgram:()=>alloc('program'),deleteProgram:del,attachShader(){},linkProgram(){},getProgramParameter:()=>true,getProgramInfoLog:()=> '',
  createBuffer:()=>alloc('buffer'),deleteBuffer:del,bindBuffer(){},bufferData(){if(uploadFail)throw Error('mock upload failure')},
  createTexture:()=>alloc('texture'),deleteTexture:del,bindTexture(){},getAttribLocation:(_,n)=>n==='aPos'?0:1,
  getUniformLocation:()=>({}),getParameter:()=>2048,isContextLost:()=>lost,getError:()=>glError,
  getExtension:()=>({loseContext(){stats.lose++;lost=true;live.clear()}}),drawElements(){stats.draws++}};
 for(const k of ['viewport','clearColor','clearDepth','enable','clear','useProgram','enableVertexAttribArray','vertexAttribPointer','activeTexture','pixelStorei','texParameteri','texImage2D','uniformMatrix4fv','uniform1i','disableVertexAttribArray'])gl[k]=()=>{};
 const canvas={getContext:()=>gl,addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:(k,v)=>{if(listeners.get(k)===v)listeners.delete(k)},toDataURL:()=> 'data:image/png;base64,AAAA'};
 return {canvas,live,listeners,stats,lose:()=>{lost=true;live.clear();listeners.get('webglcontextlost')?.()}};
}
function asset(id='a',revision='1'){
 return {id,revision,positions:new Float32Array([-1,-1,0,1,-1,0,0,1,0]),uvs:new Float32Array([0,0,1,0,.5,1]),indices:new Uint16Array([0,1,2]),
 mvp:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),texture:{width:1,height:1,rgba:new Uint8Array([255,0,0,255])}};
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
 return results;
}
module.exports={run};
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
