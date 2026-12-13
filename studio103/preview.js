// Render original finishes through the main WebGL pipeline. No writes to the scene.
function preview94(canvas){
 const gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true});
 if(!gl||gl.isContextLost())return null;
 const {VS,FS,derivs}=surface103(gl);
 const program=gl.createProgram();
 function shader(type,s){
  const a=gl.createShader(type);gl.shaderSource(a,s);gl.compileShader(a);
  if(!gl.getShaderParameter(a,gl.COMPILE_STATUS)){gl.deleteShader(a);throw Error('gpu')}
  gl.attachShader(program,a);gl.deleteShader(a)
 }
 shader(gl.VERTEX_SHADER,VS);shader(gl.FRAGMENT_SHADER,FS);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('gpu');
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const loc=k=>gl.getUniformLocation(program,k);
 const attrs=['aPos','aNrm','aUv','aZone','aPiece'].map(n=>gl.getAttribLocation(program,n));
 gl.uniform1f(loc('uSource101'),1);gl.uniform1i(loc('uNm'),1);gl.uniform1i(loc('uE'),2);
 const {makeTex,nmFromDiffuse}=textures103(gl);
 const {mul,rx,ry,tr,sc,persp}=matrix103();
 let seq=0,cur=null,zoom=1,yaw=0,pitch=.12,raw=false;
 const cv=canvas,spread90=false,d92={explode:0},buffers=[],textures=[];
 // CAMERA
 function draw(){
  gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(!cur)return;
  const m=matrices(),angle=stage101.lightAngle*Math.PI/180;
  gl.uniformMatrix4fv(loc('uMVP'),false,m.mvp);gl.uniformMatrix4fv(loc('uMV'),false,m.mv);
  gl.uniform4f(loc('uStudio101'),Math.cos(angle),Math.sin(angle),stage101.exposure/100,stage101.warmth/100);
  gl.uniform1f(loc('uRaw103'),raw?1:0);
  gl.uniform1f(loc('uBump'),derivs&&state.detail!==false?cur.bump:0);
  for(const p of cur.parts){
   p.v.forEach((buf,i)=>{
    const j=attrs[i];gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(j);
    gl.vertexAttribPointer(j,[3,3,2,1,1][i],[gl.FLOAT,gl.BYTE,gl.UNSIGNED_SHORT,gl.UNSIGNED_BYTE,gl.UNSIGNED_BYTE][i],i===1,0,0)
   });
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.index);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0)
  }
 }
 function reset(){
  seq++;cur=null;delete canvas.dataset.ready;
  for(const b of buffers.splice(0))gl.deleteBuffer(b);
  for(const t of textures.splice(0))gl.deleteTexture(t);
  if(!gl.isContextLost())draw()
 }
 function buf(data,target=gl.ARRAY_BUFFER){
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b
 }
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.009;pitch=clamp(pitch+e.movementY*.009,-1.3,1.3);draw()}};
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0012),.35,2.2);draw()};
 canvas.ondblclick=()=>{yaw=0;pitch=.12;zoom=1;draw()};
 return {reset,mode(v){raw=v;draw()},async show(g,mode=false){
  reset();const token=seq;
  try{
   const G=decodeGeometry(g),rank=classify91(G);
   if(!Number.isFinite(G.L)||G.L<=0)throw Error('shape');
   const [image,nm,edge]=await Promise.all([loadImg(g.d),g.nm?loadImg(g.nm).catch(()=>null):null,g.edge?loadImg(g.edge):null]).catch(()=>{throw Error('image')});
   if(token!==seq)return;
   if(gl.isContextLost())throw Error('lost');
   const maps=[image,nm||nmFromDiffuse(image),edge||image];
   maps.forEach((im,i)=>{gl.activeTexture(gl.TEXTURE0+i);textures.push(makeTex(im,i!==2))});
   const parts=G.parts.map(p=>{
    const ids=p.camo?p.pid:new Uint8Array(p.pos.length/3).fill(255);
    const zones=ids.map(v=>rank.a[v]?.zone??4);
    return {v:[p.pos,p.nrm,p.uv,zones,ids].map(d=>buf(d)),index:buf(p.idx,gl.ELEMENT_ARRAY_BUFFER),count:p.idx.length}
   });
   cur={G,parts,bump:nm?1:.45};raw=mode;canvas.ondblclick();
   if(gl.getError()!==gl.NO_ERROR)throw Error('render');
   if(token!==seq||gl.isContextLost())return;
   canvas.dataset.generation=String(Number(canvas.dataset.generation||0)+1);
   canvas.dataset.ready=g.id;
   return {width:image.naturalWidth,height:image.naturalHeight,normal:!!nm,triangles:G.nTri}
  }catch(err){if(token===seq)reset();throw err}
 }}
}
