'use strict';
// Opt-in preview program; the ordinary mesh program remains untouched.
const HeightPbrView104=(()=>{
 const vertex=`attribute vec3 p,n;attribute vec2 uv;uniform float a;varying vec2 v;varying vec3 vP,vN;
 vec3 rotate(vec3 d){float c=cos(a),s=sin(a);return vec3(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);}
 vec3 camera(vec3 d){return vec3(d.x,(.83*d.y+.32*d.z)/.88955,(-.32*d.y+.83*d.z)/.88955);}
 void main(){vec3 d=rotate(p-vec3(.5,.5,0.));gl_Position=vec4(d.x*1.5,(.83*d.y+.32*d.z)*1.5,d.z*.8,1.);v=uv;vP=camera(d);vN=camera(rotate(n));}`;
 const fragment=`#extension GL_OES_standard_derivatives : enable
 precision highp float;varying vec2 v;varying vec3 vP,vN;
 uniform sampler2D t,uMaterial,uSidecar,uTileColor;uniform float size,columns,restored,strength,highlight,adaptive,hybrid24;uniform vec2 tileOrigin,tileDims;
 vec4 matAt(vec2 i,float side){return texture2D(uMaterial,vec2((i.x+.5+side*tileDims.x)/(2.*tileDims.x),(i.y+.5)/tileDims.y));}
 vec4 heightAt(vec2 i){return texture2D(uSidecar,(i+.5)/tileDims);}
 float elev(vec2 i){vec4 rm=matAt(i,0.),nh=matAt(i,1.),h=heightAt(i);
 float hi=dot(floor(h.rg*255.+.5),vec2(256.,1.))/65535.;
 return mix(.5,mix(nh.a,hi,restored),rm.a);}
 bool is24(vec4 h){return hybrid24>.5&&h.a>.49&&h.a<.75;}
 bool centerAt(vec4 h){return is24(h)?floor(h.a*255.+.5)==129.:h.b>.5;}
 float code24(vec4 h){return dot(floor(h.rgb*255.+.5),vec3(65536.,256.,1.));}
 float slopeBetween(vec2 a,vec2 b){
  vec4 ha=heightAt(a),hb=heightAt(b);
  // Subtract integer codes before normalization to avoid cancellation near 1.
  if(restored>.5&&is24(ha)&&is24(hb))return (code24(ha)-code24(hb))/16777215.;
  return elev(a)-elev(b);
 }
 vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 base,float rough,float metal){
 vec3 H=normalize(L+V);float nl=max(dot(N,L),0.),nv=max(dot(N,V),.001),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
 float a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.,D=a2/(3.14159265*d*d);
 float k=(rough+1.)*(rough+1.)/8.,G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 F0=mix(vec3(.04),base,metal),F=F0+(1.-F0)*pow(1.-vh,5.);
 return ((1.-F)*(1.-metal)*base/3.14159265+D*G*F/max(4.*nv*nl,.001))*nl;}
 void main(){
 vec2 globalI=floor(v*vec2(size*columns,size)),i=globalI-tileOrigin;float localX=mod(globalI.x,size);
 vec4 c=texture2D(t,v);
 if(adaptive>.5&&all(greaterThanEqual(i,vec2(0.)))&&all(lessThan(i,tileDims))&&heightAt(i).a>.5)c=texture2D(uTileColor,(i+.5)/tileDims);
 vec4 b=c.a>0.?c:vec4(.12,.14,.18,1.);vec3 rgb=b.rgb;
 vec3 dp1=dFdx(vP),dp2=dFdy(vP);vec2 du1=dFdx(v)*vec2(columns,1.),du2=dFdy(v)*vec2(columns,1.);
 if(c.a>0.&&dot(vN,vN)>1e-12&&all(greaterThanEqual(i,vec2(1.)))&&i.x<tileDims.x-1.&&i.y<tileDims.y-1.&&localX>=1.&&localX<size-1.&&centerAt(heightAt(i))){
 vec4 rm=matAt(i,0.),nh=matAt(i,1.);vec3 N=normalize(vN),V=vec3(0.,0.,1.);
 if(dot(N,V)<0.)N=-N;
 vec3 T=cross(dp2,N)*du1.x+cross(N,dp1)*du2.x,B=cross(dp2,N)*du1.y+cross(N,dp1)*du2.y;
 float frame=max(dot(T,T),dot(B,B));
 if(frame>1e-20&&abs(du1.x*du2.y-du1.y*du2.x)>1e-12){
 vec2 x=vec2(1.,0.),y=vec2(0.,1.);
 vec2 slope=vec2(slopeBetween(i-x,i+x),slopeBetween(i-y,i+y))*size/1024.*strength;
 vec2 tn=rm.a*(nh.xy*255.-128.)/127.+2.*slope;
 float z=max(mix(1.,nh.z*2.-1.,rm.a),.2);
 N=normalize((T*tn.x+B*tn.y)*inversesqrt(frame)+N*z);
 float rough=clamp(mix(.4,1.-rm.r,rm.a),.08,1.),metal=mix(.2,rm.g,rm.a),ao=mix(1.,rm.b,rm.a);
 vec3 base=pow(max(b.rgb,vec3(0.)),vec3(2.2));
 vec3 lit=base*.12*ao+brdf(N,V,normalize(vec3(-.45,.75,.55)),base,rough,metal)*1.6+brdf(N,V,normalize(vec3(.7,-.35,.45)),base,rough,metal)*.75;
 rgb=pow(clamp(lit,0.,1.),vec3(1./2.2));
 }
 }
 gl_FragColor=vec4(mix(rgb,vec3(.16,.85,.95),highlight*.55),b.a);
 }`;
 // Exact byte snapshots protect against in-place changes; no hash collisions or identity-only cache.
 function sameBytes(a,b){if(!a||a.length!==b.length)return false;for(let i=0;i<b.length;i++)if(a[i]!==b[i])return false;return true;}
 function stats(c){const s=c._pbrState;return s?{...s.stats,retainedBytes:s.uploads.reduce((n,e)=>n+(e?.bytes.byteLength??0),0)}:null;}
 function dispose(c){
  const s=c._pbrState;if(!s)return;const gl=c.getContext('webgl');if(gl){gl.deleteProgram(s.program);gl.deleteBuffer(s.buffer);for(const t of s.textures)gl.deleteTexture(t)}delete c._pbrState;
 }
 function draw(c,model,rgba,w,h,result,mode,angle,selected,visible,highlight,strength){
  const gl=c.getContext('webgl',{alpha:true,preserveDrawingBuffer:true}),tile=result.tile??null,size=tile?tile.atlasSize:result.height,columns=result.columns??1,pbr=result.pbr,tw=result.width,th=result.height,origin=tile?.crop??{x:0,y:0};
  if(!gl||!gl.getExtension('OES_standard_derivatives')||gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision<16)throw Error('PBR preview requires WebGL derivatives and highp');
  const dim=v=>Number.isInteger(v)&&v>0,validTile=tile?columns===1&&size<=2048&&tw<=(tile.segmented===true?1024:512)&&th<=(tile.segmented===true?1024:512)&&tw*th<=262144&&tile.admitted===true&&origin.width===tw&&origin.height===th&&Number.isInteger(origin.x)&&Number.isInteger(origin.y)&&origin.x>=0&&origin.y>=0&&origin.x+tw<=size&&origin.y+th<=size&&result.reason===null&&result.rgba instanceof Uint8Array&&result.rgba.length===tw*th*4&&w===h&&w<=512:size<=512&&w===size*columns&&h===size&&tw===w&&th===h;
  if(![1,2].includes(columns)||!dim(size)||!dim(w)||!dim(h)||!dim(tw)||!dim(th)||!validTile||!pbr||!Number.isInteger(pbr.pixels)||pbr.pixels<1||pbr.pixels>tw*th||pbr.atlas.length!==tw*th*8||pbr.sidecar.length!==tw*th*4||rgba.length!==w*h*4||gl.getParameter(gl.MAX_TEXTURE_SIZE)<Math.max(w,h,tw*2,th))throw Error('PBR preview buffers unavailable');
  const hybrid=pbr.encoding==='height16-24-hybrid-preview-v1';
  if(pbr.encoding!==undefined&&!hybrid)throw Error('unknown PBR height encoding');
  if(hybrid&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision<23)throw Error('hybrid Height24 requires 23-bit fragment highp');
  let s=c._pbrState;
  if(s&&(!gl.isProgram(s.program)||gl.isContextLost())){dispose(c);s=null;}
  if(gl.isContextLost())throw Error('PBR context lost');
  if(!s){
   const shaders=[],program=gl.createProgram();try{
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){const sh=gl.createShader(type);shaders.push(sh);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh)}
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    s=c._pbrState={program,buffer:gl.createBuffer(),textures:[gl.createTexture(),gl.createTexture(),gl.createTexture(),gl.createTexture()],uploads:[],stats:{uploads:0,hits:0,uploadedBytes:0,draws:0}};
   }catch(e){gl.deleteProgram(program);throw e}finally{for(const sh of shaders)gl.deleteShader(sh)}
  }
  const {span,mid}=AnchorPicker104.frame(model),verts=[],ranges=[];
  for(const p of model.parts){if(visible&&!visible.includes(p.id))continue;const start=verts.length/8;
   for(const i of p.idx)verts.push(...p.pos.slice(i*3,i*3+3).map((v,k)=>(v-mid[k])/span+(k<2?.5:0)),...p.uv.slice(i*2,i*2+2),...p.nrm.slice(i*3,i*3+3));
   ranges.push({start,count:verts.length/8-start,selected:selected.includes(p.id)});
  }
  gl.useProgram(s.program);gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  const attrs=[];for(const [name,n,offset] of [['p',3,0],['uv',2,12],['n',3,20]]){const i=gl.getAttribLocation(s.program,name);attrs.push(i);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset)}
  try{
   const bind=(unit,name,tw,th,data)=>{
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,s.textures[unit]);
    const prior=s.uploads[unit];
    if(prior&&prior.w===tw&&prior.h===th&&sameBytes(prior.bytes,data)){s.stats.hits++}
    else{
     s.uploads[unit]=null;
     if(!prior)for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
     if(prior&&prior.w===tw&&prior.h===th)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,tw,th,gl.RGBA,gl.UNSIGNED_BYTE,data);
     else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
     if(gl.getError())throw Error('PBR texture upload failed');
     s.uploads[unit]={w:tw,h:th,bytes:new Uint8Array(data)};s.stats.uploads++;s.stats.uploadedBytes+=data.byteLength;
    }
    gl.uniform1i(gl.getUniformLocation(s.program,name),unit)
   };
   bind(0,'t',w,h,rgba);bind(1,'uMaterial',tw*2,th,pbr.atlas);bind(2,'uSidecar',tw,th,pbr.sidecar);
   if(tile)bind(3,'uTileColor',tw,th,result.rgba);else {if(s.uploads[3]){gl.deleteTexture(s.textures[3]);s.textures[3]=gl.createTexture();s.uploads[3]=null;}gl.uniform1i(gl.getUniformLocation(s.program,'uTileColor'),0);}
   gl.uniform2f(gl.getUniformLocation(s.program,'tileOrigin'),origin.x,origin.y);gl.uniform2f(gl.getUniformLocation(s.program,'tileDims'),tw,th);
   for(const [name,value] of [['size',size],['columns',columns],['adaptive',tile?1:0],['hybrid24',hybrid?1:0],['a',angle],['restored',mode==='pbr16'?1:0],['strength',strength/128]])gl.uniform1f(gl.getUniformLocation(s.program,name),value);
   gl.viewport(0,0,c.width,c.height);gl.clearColor(.08,.1,.13,1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const r of ranges){gl.uniform1f(gl.getUniformLocation(s.program,'highlight'),highlight&&r.selected?1:0);gl.drawArrays(gl.TRIANGLES,r.start,r.count)}
   if(gl.getError())throw Error('PBR preview GL error');s.stats.draws++;
  }catch(e){s.uploads=[];throw e;}finally{for(const i of attrs)gl.disableVertexAttribArray(i);gl.activeTexture(gl.TEXTURE0)}
 }
 return {draw,dispose,stats,vertex,fragment};
})();
if(typeof module!=='undefined')module.exports=HeightPbrView104;
