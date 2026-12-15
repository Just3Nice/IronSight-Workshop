'use strict';
// Experimental diffuse-only preview backend. No Workshop globals, no main canvas.
// Input: decoded geometry in clip-space via an explicit column-major MVP,
// RGBA8 textures, UVs and Uint16 triangle indices. No game asset decoder here.
// Supply either legacy texture or groups [{firstIndex,indexCount,texture}].
// Groups must cover every triangle exactly once in ascending index order.
function createPreviewWebGLBackend({createCanvas=()=>document.createElement('canvas'),
 width=384,height=192,maxUploadBytes=16*1024*1024,maxTextureSide=2048,maxGroups=64,onContextLost=()=>{}}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>512||height>512||
    !Number.isSafeInteger(maxUploadBytes)||maxUploadBytes<1||!Number.isInteger(maxTextureSide)||maxTextureSide<1||
    !Number.isInteger(maxGroups)||maxGroups<1||maxGroups>256||typeof onContextLost!=='function')throw RangeError('invalid preview limits');
 const canvas=createCanvas();
 canvas.width=width;canvas.height=height;
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
 if(!gl)throw Error('preview WebGL unavailable');
 let disposed=false,lost=false,program=null;
 const lose=()=>{lost=true;onContextLost();};
 canvas.addEventListener('webglcontextlost',lose);
 const check=signal=>{if(disposed)throw Error('preview backend disposed');if(lost||gl.isContextLost())throw Error('preview context lost');if(signal?.aborted)throw Error('preview aborted');};
 const VERT='attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){vUV=aUV;gl_Position=uMVP*vec4(aPos,1.0);}';
 const FRAG='precision mediump float;varying vec2 vUV;uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,vUV);}';
 function dispose(){
  if(disposed)return;
  disposed=true;canvas.removeEventListener('webglcontextlost',lose);
  if(program&&!lost&&!gl.isContextLost())gl.deleteProgram(program);
  program=null;
  // Only this backend's newly created context may be lost, never the main editor.
  if(!lost&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
 function shader(kind,src){
  const sh=gl.createShader(kind);if(!sh)throw Error('preview shader allocation failed');
  try{gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('preview shader: '+gl.getShaderInfoLog(sh));return sh;}
  catch(e){gl.deleteShader(sh);throw e;}
 }
 try{
  let vs,fs;
  try{
   vs=shader(gl.VERTEX_SHADER,VERT);fs=shader(gl.FRAGMENT_SHADER,FRAG);
   program=gl.createProgram();if(!program)throw Error('preview program allocation failed');
   gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('preview link: '+gl.getProgramInfoLog(program));
  }finally{if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);}
 }catch(e){dispose();throw e;}
 function validate(a){
  const {positions,uvs,indices,mvp}=a||{};
  if(!(positions instanceof Float32Array)||positions.length<9||positions.length%3||
     !(uvs instanceof Float32Array)||uvs.length!==positions.length/3*2||
     !(indices instanceof Uint16Array)||indices.length<3||indices.length%3||
     !(mvp instanceof Float32Array)||mvp.length!==16)throw Error('invalid preview geometry or texture');
  if(a.groups!==undefined&&a.texture!==undefined)throw Error('ambiguous preview materials');
  const groups=a.groups===undefined?[{firstIndex:0,indexCount:indices.length,texture:a.texture}]:a.groups;
  if(!Array.isArray(groups)||groups.length<1||groups.length>maxGroups)throw Error('invalid preview group count');
  let bytes=positions.byteLength+uvs.byteLength+indices.byteLength+mvp.byteLength,cursor=0;
  const deviceLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  for(const group of groups){
   if(!group||!Number.isSafeInteger(group.firstIndex)||!Number.isSafeInteger(group.indexCount)||
      group.firstIndex!==cursor||group.indexCount<3||group.indexCount%3||
      group.indexCount>indices.length-cursor)throw Error('invalid preview group coverage');
   cursor+=group.indexCount;
   const t=group.texture;
   if(!t||!(t.rgba instanceof Uint8Array)||!Number.isInteger(t.width)||!Number.isInteger(t.height)||
      t.width<1||t.height<1||t.width>maxTextureSide||t.height>maxTextureSide||
      t.rgba.length!==t.width*t.height*4)throw Error('invalid preview geometry or texture');
   if(t.width>deviceLimit||t.height>deviceLimit)throw Error('preview texture exceeds device limit');
   bytes+=t.rgba.byteLength;
   if(bytes>maxUploadBytes)throw Error('preview upload budget exceeded');
  }
  if(cursor!==indices.length)throw Error('invalid preview group coverage');
  for(const x of positions)if(!Number.isFinite(x))throw Error('nonfinite preview geometry');
  for(const x of uvs)if(!Number.isFinite(x))throw Error('nonfinite preview UV');
  for(const x of mvp)if(!Number.isFinite(x))throw Error('nonfinite preview matrix');
  for(const i of indices)if(i>=positions.length/3)throw Error('preview index out of bounds');
  return groups;
 }
 function render(asset,{signal}={}){
  check(signal);const groups=validate(asset);
  const {positions,uvs,indices,mvp}=asset;
  const buffers=[],textures=[],enabled=[];
  function buffer(target,data){const b=gl.createBuffer();if(!b)throw Error('preview buffer allocation failed');buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);}
  function attribute(name,size,data){buffer(gl.ARRAY_BUFFER,data);const loc=gl.getAttribLocation(program,name);if(loc<0)throw Error('preview attribute missing');gl.enableVertexAttribArray(loc);enabled.push(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);}
  try{
   gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);
   gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.useProgram(program);
   attribute('aPos',3,positions);attribute('aUV',2,uvs);
   buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
   gl.uniformMatrix4fv(gl.getUniformLocation(program,'uMVP'),false,mvp);
   gl.uniform1i(gl.getUniformLocation(program,'uTex'),0);
   // One shared depth buffer; never clear between material groups.
   for(const {firstIndex,indexCount,texture:t} of groups){
    check(signal);
    const tex=gl.createTexture();if(!tex)throw Error('preview texture allocation failed');textures.push(tex);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,t.width,t.height,0,gl.RGBA,gl.UNSIGNED_BYTE,t.rgba);
    check(signal);gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,firstIndex*Uint16Array.BYTES_PER_ELEMENT);
    const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('preview GL error '+error);
    gl.bindTexture(gl.TEXTURE_2D,null);gl.deleteTexture(tex);textures.pop();
   }
   check(signal);const image=canvas.toDataURL('image/png');
   if(!image.startsWith('data:image/png;base64,'))throw Error('preview canvas encoding failed');
   return image;
  }finally{
   if(!lost&&!gl.isContextLost()){
    for(const loc of enabled)gl.disableVertexAttribArray(loc);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
    for(const b of buffers)gl.deleteBuffer(b);for(const t of textures)gl.deleteTexture(t);
   }
  }
 }
 return {render,dispose};
}
module.exports={createPreviewWebGLBackend};
