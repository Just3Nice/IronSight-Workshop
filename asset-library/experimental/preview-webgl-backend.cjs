'use strict';
// Experimental diffuse and optional normal-map preview backend. No Workshop globals, no main canvas.
// Input: decoded geometry in clip-space via an explicit column-major MVP,
// RGBA8 textures, UVs and Uint16 triangle indices. No game asset decoder here.
// Supply either legacy texture or groups [{firstIndex,indexCount,texture}].
// Groups must cover every triangle exactly once in ascending index order.
// normalMapping is opt-in: requires Float32 viewPositions and viewNormals in view space,
// plus optional per-group RGBA8 normalMap and normalStrength in [0,2].
// Simple fixed two-light approximation, NOT stock material parity.
function createPreviewWebGLBackend({createCanvas=()=>document.createElement('canvas'),
 width=384,height=192,maxUploadBytes=16*1024*1024,maxTextureSide=2048,maxGroups=64,normalMapping=false,onContextLost=()=>{}}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>512||height>512||
    !Number.isSafeInteger(maxUploadBytes)||maxUploadBytes<1||!Number.isInteger(maxTextureSide)||maxTextureSide<1||
    !Number.isInteger(maxGroups)||maxGroups<1||maxGroups>256||typeof normalMapping!=='boolean'||typeof onContextLost!=='function')throw RangeError('invalid preview limits');
 const canvas=createCanvas();
 canvas.width=width;canvas.height=height;
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
 if(!gl)throw Error('preview WebGL unavailable');
 if(normalMapping&&!gl.getExtension('OES_standard_derivatives')){gl.getExtension('WEBGL_lose_context')?.loseContext();throw Error('preview normal mapping requires derivatives');}
 if(normalMapping){
  const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
  if(!precision||!(precision.precision>0)){
   gl.getExtension('WEBGL_lose_context')?.loseContext();
   throw Error('preview normal mapping requires fragment highp');
  }
 }
 let disposed=false,lost=false,program=null;
 const lose=()=>{lost=true;onContextLost();};
 canvas.addEventListener('webglcontextlost',lose);
 const check=signal=>{if(disposed)throw Error('preview backend disposed');if(lost||gl.isContextLost())throw Error('preview context lost');if(signal?.aborted)throw Error('preview aborted');};
 const VERT=normalMapping?`attribute vec3 aPos,aViewPos,aNormal;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;varying vec3 vP,vN;void main(){vUV=aUV;vP=aViewPos;vN=aNormal;gl_Position=uMVP*vec4(aPos,1.0);}`:'attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){vUV=aUV;gl_Position=uMVP*vec4(aPos,1.0);}';
 const FRAG=normalMapping?`#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUV;varying vec3 vP,vN;
uniform sampler2D uTex,uNormalMap;uniform float uNormalStrength,uHasNormal;
void main(){
 vec4 base=texture2D(uTex,vUV);
 if(uHasNormal<0.5){gl_FragColor=base;return;}
 vec3 n=normalize(vN);
 if(dot(n,-vP)<0.0)n=-n;
 vec3 dp1=dFdx(vP),dp2=dFdy(vP);
 vec2 du1=dFdx(vUV),du2=dFdy(vUV);
 vec3 d2p=cross(dp2,n),d1p=cross(n,dp1);
 vec3 T=d2p*du1.x+d1p*du2.x,B=d2p*du1.y+d1p*du2.y;
 float peak=max(max(max(abs(T.x),abs(T.y)),abs(T.z)),max(max(abs(B.x),abs(B.y)),abs(B.z)));
 if(peak>0.0){
  T/=peak; B/=peak;
  float scale=max(dot(T,T),dot(B,B));
  float im=inversesqrt(scale);
  vec3 tn=texture2D(uNormalMap,vUV).xyz*2.0-1.0;
  tn.xy*=uNormalStrength;
  n=normalize(T*im*tn.x+B*im*tn.y+n*max(tn.z,0.2));
 }
 vec3 L1=normalize(vec3(-0.45,0.75,0.55)),L2=normalize(vec3(0.7,-0.35,0.45));
 float light=0.26+0.80*max(dot(n,L1),0.0)+0.24*max(dot(n,L2),0.0);
 gl_FragColor=vec4(base.rgb*light,base.a);
}`:'precision mediump float;varying vec2 vUV;uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,vUV);}';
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
  if(a.groups!==undefined&&(a.texture!==undefined||a.normalMap!==undefined||a.normalStrength!==undefined))throw Error('ambiguous preview materials');
  const groups=a.groups===undefined?[{firstIndex:0,indexCount:indices.length,texture:a.texture,normalMap:a.normalMap,normalStrength:a.normalStrength}]:a.groups;
  if(!Array.isArray(groups)||groups.length<1||groups.length>maxGroups)throw Error('invalid preview group count');
  let bytes=positions.byteLength+uvs.byteLength+indices.byteLength+mvp.byteLength,cursor=0;
  if(normalMapping){
   for(const v of [a.viewPositions,a.viewNormals]){
    if(!(v instanceof Float32Array)||v.length!==positions.length)throw Error('invalid preview view vectors');
    for(const x of v)if(!Number.isFinite(x))throw Error('nonfinite preview view vector');
    bytes+=v.byteLength;
   }
   for(let i=0;i<a.viewNormals.length;i+=3){
    const n=Math.hypot(a.viewNormals[i],a.viewNormals[i+1],a.viewNormals[i+2]);
    if(n<0.00001||n>2)throw Error('invalid preview vertex normal');
   }
  }else if(a.viewPositions!==undefined||a.viewNormals!==undefined)throw Error('preview normal mapping not enabled');
  const deviceLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  for(const group of groups){
   if(!group||!Number.isSafeInteger(group.firstIndex)||!Number.isSafeInteger(group.indexCount)||
      group.firstIndex!==cursor||group.indexCount<3||group.indexCount%3||
      group.indexCount>indices.length-cursor)throw Error('invalid preview group coverage');
   cursor+=group.indexCount;
   if(group.normalMap!==undefined&&!normalMapping)throw Error('preview normal mapping not enabled');
   if(group.normalStrength!==undefined&&(!group.normalMap||!Number.isFinite(group.normalStrength)||group.normalStrength<0||group.normalStrength>2))throw Error('invalid preview normal strength');
   if(group.normalMap===null)throw Error('invalid preview normal map');
   for(const t of [group.texture,...(group.normalMap!==undefined?[group.normalMap]:[])]){
   if(!t||!(t.rgba instanceof Uint8Array)||!Number.isInteger(t.width)||!Number.isInteger(t.height)||
      t.width<1||t.height<1||t.width>maxTextureSide||t.height>maxTextureSide||
      t.rgba.length!==t.width*t.height*4)throw Error('invalid preview geometry or texture');
   if(t.width>deviceLimit||t.height>deviceLimit)throw Error('preview texture exceeds device limit');
   bytes+=t.rgba.byteLength;
   if(bytes>maxUploadBytes)throw Error('preview upload budget exceeded');
   }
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
  function upload(t,unit){
   const tex=gl.createTexture();if(!tex)throw Error('preview texture allocation failed');textures.push(tex);
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,t.width,t.height,0,gl.RGBA,gl.UNSIGNED_BYTE,t.rgba);
  }
  function releaseTextures(){
   if(normalMapping){gl.activeTexture(gl.TEXTURE0+1);gl.bindTexture(gl.TEXTURE_2D,null);}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
   for(const t of textures.splice(0))gl.deleteTexture(t);
  }
  try{
   gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);
   gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.useProgram(program);
   attribute('aPos',3,positions);attribute('aUV',2,uvs);
   if(normalMapping){attribute('aViewPos',3,asset.viewPositions);attribute('aNormal',3,asset.viewNormals);}
   buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
   gl.uniformMatrix4fv(gl.getUniformLocation(program,'uMVP'),false,mvp);
   gl.uniform1i(gl.getUniformLocation(program,'uTex'),0);
   // One shared depth buffer; never clear between material groups.
   if(normalMapping)gl.uniform1i(gl.getUniformLocation(program,'uNormalMap'),1);
   for(const {firstIndex,indexCount,texture:t,normalMap,normalStrength=1} of groups){
    check(signal);
    upload(t,0);
    if(normalMapping){
     // Both active sampler units must have complete textures even on the raw path.
     if(normalMap)upload(normalMap,1);
     else{gl.activeTexture(gl.TEXTURE0+1);gl.bindTexture(gl.TEXTURE_2D,textures[0]);}
     gl.uniform1f(gl.getUniformLocation(program,'uHasNormal'),normalMap?1:0);
     gl.uniform1f(gl.getUniformLocation(program,'uNormalStrength'),normalMap?normalStrength:0);
    }
    check(signal);gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,firstIndex*Uint16Array.BYTES_PER_ELEMENT);
    const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('preview GL error '+error);
    releaseTextures();
   }
   check(signal);const image=canvas.toDataURL('image/png');
   if(!image.startsWith('data:image/png;base64,'))throw Error('preview canvas encoding failed');
   return image;
  }finally{
   if(!lost&&!gl.isContextLost()){
    for(const loc of enabled)gl.disableVertexAttribArray(loc);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);releaseTextures();
    for(const b of buffers)gl.deleteBuffer(b);
   }
  }
 }
 return {render,dispose};
}
module.exports={createPreviewWebGLBackend};
