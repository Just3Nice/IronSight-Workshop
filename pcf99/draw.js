 const soft96=program(`attribute vec4 aPos;
 attribute vec4 shade;
 attribute float roll;
 attribute vec4 uvBox;
 uniform mat4 view;
 varying mediump vec4 color;
 varying mediump vec4 bounds;
 varying mediump vec2 angle;
 void main(){
  angle=vec2(cos(roll),sin(roll));bounds=uvBox;color=shade;
  gl_Position=view*vec4(aPos.xyz,1.);
  gl_PointSize=clamp(aPos.w/gl_Position.w,1.,192.)*(abs(angle.x)+abs(angle.y));
 }`,`precision mediump float;
 varying mediump vec4 color;
 varying mediump vec4 bounds;
 varying mediump vec2 angle;
 uniform sampler2D sprite;
 uniform vec2 texel;
 uniform float light;
 uniform float cut;
 void main(){
  vec2 q=(gl_PointCoord-.5)*(abs(angle.x)+abs(angle.y));
  vec2 uv=vec2(dot(q,angle),dot(q,vec2(-angle.y,angle.x)))+.5;
  if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)discard;
  vec2 halfPixel=min(texel*.5,abs(bounds.zw-bounds.xy)*.49);
  vec2 st=clamp(mix(bounds.xy,bounds.zw,uv),min(bounds.xy,bounds.zw)+halfPixel,max(bounds.xy,bounds.zw)-halfPixel);
  vec4 tex=texture2D(sprite,st);
  if(tex.a<cut)discard;
  vec3 rgb=tex.rgb*color.rgb;
  if(light>.5){
   // Premultiplied upload. Opaque black in an additive map must add zero alpha.
   float peak=max(max(tex.r,tex.g),tex.b);
   float gate=tex.a>=254./255.?smoothstep(4./255.,12./255.,peak):1.;
   vec3 energy=rgb*color.a*gate;
   gl_FragColor=vec4(energy,max(max(energy.r,energy.g),energy.b));
  }else{
   gl_FragColor=vec4(min(rgb,vec3(tex.a)),tex.a)*color.a;
  }
 }`);
 const texel99=soft96&&gl.getUniformLocation(soft96,'texel'),light99=soft96&&gl.getUniformLocation(soft96,'light'),cut99=soft96&&gl.getUniformLocation(soft96,'cut');
 const maps97=new Map();
 function draw96(M,f,t,origin,right,normal,forward,R,tint){
  if(!soft96||!f.spec96?.layers?.length)return;
  const {out,extent}=particles96(f.spec96,t/1.35),data=new Float32Array(out.length*13),k=R/extent;
  if(!out.length)return;
  const batches=[];
  out.forEach(([x,y,z,r,a,b,c,d,j=0,roll=0,u0=0,v0=0,u1=1,v1=1],i)=>{
   const l=f.spec96.layers[j],gain=l.gain97??1;
   if(batches.at(-1)?.l!==l)batches.push({l,first:i,count:0});
   batches.at(-1).count++;
   for(let h=0;h<3;h++)data[i*13+h]=origin[h]+k*(right[h]*x+normal[h]*y+forward[h]*z*(f.length93??100)/100)+normal[h]*R*.1;
   data.set([Math.max(R*.024,r*k)*cv.height*2/cur.G.L,a*tint[0]*gain,b*tint[1]*gain,c*tint[2]*gain,Math.min(1,d*(f.glow??100)/100),roll,u0,v0,u1,v1],i*13+3)
  });
  const attr=gl.getAttribLocation(soft96,'shade'),rot=gl.getAttribLocation(soft96,'roll'),uvBox=gl.getAttribLocation(soft96,'uvBox');
  try{
  gl.useProgram(soft96);onlyAttribs([0,attr,rot,uvBox]);gl.bindBuffer(gl.ARRAY_BUFFER,dust91);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,52,0);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,52,16);gl.vertexAttribPointer(rot,1,gl.FLOAT,false,52,32);gl.vertexAttribPointer(uvBox,4,gl.FLOAT,false,52,36);
  gl.uniformMatrix4fv(gl.getUniformLocation(soft96,'view'),false,M.mvp);
  gl.activeTexture(gl.TEXTURE0);gl.uniform1i(gl.getUniformLocation(soft96,'sprite'),0);
  gl.enable(gl.BLEND);gl.depthMask(false);
  for(const {l,first,count} of batches){
   if(hidden99(l))continue;
   const im=sprite97(l);if(!im.width||im.complete===false)continue;
   const light=additive99(l,im);
   gl.uniform2f(texel99,1/im.width,1/im.height);
   gl.uniform1f(light99,light?1:0);gl.uniform1f(cut99,l.cut99||0);
   if(!maps97.has(im)){
    if(maps97.size>=64){const key=maps97.keys().next().value;gl.deleteTexture(maps97.get(key));maps97.delete(key)}
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    try{
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
     maps97.set(im,tex)
    }catch{gl.deleteTexture(tex);continue}
    finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)}
    for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   }else gl.bindTexture(gl.TEXTURE_2D,maps97.get(im));
   gl.blendFunc(gl.ONE,light?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,first,count)
  }
  }finally{
  gl.depthMask(true);gl.disable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ZERO);gl.bindTexture(gl.TEXTURE_2D,null);gl.disableVertexAttribArray(attr);gl.disableVertexAttribArray(rot);gl.disableVertexAttribArray(uvBox);gl.useProgram(prog)
  }
 }
