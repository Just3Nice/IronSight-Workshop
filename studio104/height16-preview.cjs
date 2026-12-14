'use strict';
// Standalone diagnostic RGBA8 transport: high byte R, low byte G, B=0,
// A=binary coverage. Not an IRC2 or native material map.
function packHeight16(width,height,values,coverage,columns=1,resolutionLimit=256){
 const n=width*height;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||![256,512,1024].includes(resolutionLimit)||height>resolutionLimit||!(columns===1?width<=resolutionLimit:columns===2&&width===2*height)||n>1048576||!(values instanceof Float64Array)||values.length!==n||!(coverage instanceof Uint8Array)||coverage.length!==n)throw Error('height16 dimensions or buffers');
 const data=new Uint8Array(n*4);
 for(let i=0;i<n;i++){
  if(coverage[i]>1||!Number.isFinite(values[i])||values[i]<0||values[i]>1)throw Error('height16 pixel');
  if(!coverage[i])continue;
  const q=Math.round(values[i]*65535),j=4*i;data[j]=q>>>8;data[j+1]=q&255;data[j+3]=255;
 }
 return {width,height,...(columns===2?{columns:2}:{}),data,encoding:'height16-rg8-preview-v1',automaticApplication:false};
}
function sampleHeight16(texture,u,v){
 const {width:w,height:h,data,columns=1}=texture;
 if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)throw Error('sample UV');
 const x=u*w-.5,y=v*h-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
 const lo=columns===2&&u>=.5?h:0,hi=columns===2?lo+h-1:w-1;
 let total=0,weight=0;
 for(let dy=0;dy<=1;dy++)for(let dx=0;dx<=1;dx++){
  const k=4*(Math.max(0,Math.min(h-1,iy+dy))*w+Math.max(lo,Math.min(hi,ix+dx))),q=(dx?a:1-a)*(dy?b:1-b);
  if(data[k+3]===255){total+=q*(data[k]*256+data[k+1])/65535;weight+=q}
 }
 // Invalid neighbors cannot be treated as zero-height material.
 return {height:weight>0?total/weight:0,coverage:weight};
}
// Manual bilinear sampling: hardware LINEAR on byte channels can introduce
// implementation-dependent intermediate rounding; use NEAREST and highp.
const glsl=`
uniform sampler2D uHeight16;
uniform vec2 uHeight16Size;
vec2 height16Tap(vec2 p){
 vec4 t=texture2D(uHeight16,(clamp(p,vec2(0.),uHeight16Size-1.)+.5)/uHeight16Size);
 vec2 bytes=floor(t.rg*255.+.5);
 return vec2(dot(bytes,vec2(256.,1.))/65535.,step(.5,t.a));
}
vec2 height16Sample(vec2 uv){
 vec2 p=clamp(uv,0.,1.)*uHeight16Size-.5,i=floor(p),f=fract(p);
 vec2 a=height16Tap(i),b=height16Tap(i+vec2(1.,0.)),c=height16Tap(i+vec2(0.,1.)),d=height16Tap(i+1.);
 vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)*vec4(a.y,b.y,c.y,d.y);
 float coverage=dot(w,vec4(1.));
 return vec2(coverage>0.?dot(w,vec4(a.x,b.x,c.x,d.x))/coverage:0.,coverage);
}
`;
module.exports={packHeight16,sampleHeight16,glsl};
