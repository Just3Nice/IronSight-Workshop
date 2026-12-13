// Restore the caller's state even if an upload or a draw throws.
function guard102(gl,vao){
 const get=k=>gl.getParameter(k);
 const active=get(gl.ACTIVE_TEXTURE),program=get(gl.CURRENT_PROGRAM),buffer=get(gl.ARRAY_BUFFER_BINDING);
 const blend=gl.isEnabled(gl.BLEND),depth=get(gl.DEPTH_WRITEMASK),premul=get(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
 const factors=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(get);
 const previous=vao?get(vao.ext.VERTEX_ARRAY_BINDING_OES):null,attrs=[];
 if(vao)vao.ext.bindVertexArrayOES(vao.obj);
 else for(let i=0;i<get(gl.MAX_VERTEX_ATTRIBS);i++){
  const at=k=>gl.getVertexAttrib(i,k),b=at(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
  attrs.push({enabled:at(gl.VERTEX_ATTRIB_ARRAY_ENABLED),b,args:b?[at(gl.VERTEX_ATTRIB_ARRAY_SIZE),at(gl.VERTEX_ATTRIB_ARRAY_TYPE),at(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),at(gl.VERTEX_ATTRIB_ARRAY_STRIDE),gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)]:null})
 }
 gl.activeTexture(gl.TEXTURE0);const texture=get(gl.TEXTURE_BINDING_2D);
 return ()=>{
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premul);
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.activeTexture(active);
  gl.depthMask(depth);gl.blendFuncSeparate(...factors);
  if(blend)gl.enable(gl.BLEND);else gl.disable(gl.BLEND);
  if(vao)vao.ext.bindVertexArrayOES(previous);
  else attrs.forEach(({enabled,b,args},i)=>{
   if(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(i,...args)}
   if(enabled)gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i)
  });
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.useProgram(program)
 }
}
function split101(gl,width,height,enabled,ratio,render){
 if(!enabled){render(false);return}
 const left=Math.max(0,Math.min(width,Math.round(width*ratio)));
 const was=gl.isEnabled(gl.SCISSOR_TEST),box=gl.getParameter(gl.SCISSOR_BOX);
 try{
  gl.enable(gl.SCISSOR_TEST);
  if(left){gl.scissor(0,0,left,height);render(true)}
  if(left<width){gl.scissor(left,0,width-left,height);render(false)}
 }finally{
  gl.scissor(...box);
  if(was)gl.enable(gl.SCISSOR_TEST);else gl.disable(gl.SCISSOR_TEST)
 }
}
