 const soft96=program('attribute vec4 aPos;attribute vec4 shade;uniform mat4 view;varying vec4 color;void main(){color=shade;gl_Position=view*vec4(aPos.xyz,1.);gl_PointSize=clamp(aPos.w/gl_Position.w,1.,192.);}',
 'precision mediump float;varying vec4 color;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=color.a*max(0.,1.-r)*exp(-2.6*r);gl_FragColor=vec4(color.rgb*a,a);}');
 function draw96(M,f,t,origin,right,normal,forward,R,tint){
  if(!soft96||!f.spec96?.layers?.length)return;
  const {out,extent}=particles96(f.spec96,t/1.35),data=new Float32Array(out.length*8),k=R/extent;
  if(!out.length)return;
  out.forEach(([x,y,z,r,a,b,c,d],i)=>{
   for(let j=0;j<3;j++)data[i*8+j]=origin[j]+k*(right[j]*x+normal[j]*y+forward[j]*z*(f.length93??100)/100)+normal[j]*R*.1;
   data.set([Math.max(R*.023,r*k)*cv.height*2/cur.G.L,a*tint[0],b*tint[1],c*tint[2],d*(f.glow??100)/100],i*8+3)
  });
  const attr=gl.getAttribLocation(soft96,'shade');
  gl.useProgram(soft96);onlyAttribs([0,attr]);gl.bindBuffer(gl.ARRAY_BUFFER,dust91);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,32,16);gl.uniformMatrix4fv(gl.getUniformLocation(soft96,'view'),false,M.mvp);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,out.length);gl.depthMask(true);gl.disable(gl.BLEND);gl.disableVertexAttribArray(attr);gl.useProgram(prog)
 }
