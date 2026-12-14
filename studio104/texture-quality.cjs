'use strict';
function createTextureQuality104(){
 const check=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function options(o={}){const filter=o.filter??'nearest',padding=o.padding??0;check(['nearest','bilinear'].includes(filter)&&Number.isInteger(padding)&&padding>=0&&padding<=8,'quality options');return {filter,padding}}
 const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4},srgb=x=>Math.round(255*clamp(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,0,1));
 function sample(c,u,v,filter){const at=(x,y)=>c.data.subarray((clamp(y,0,c.height-1)*c.width+clamp(x,0,c.width-1))*4,(clamp(y,0,c.height-1)*c.width+clamp(x,0,c.width-1))*4+4);
  if(filter==='nearest'||c.kind==='auxiliary')return at(Math.floor(u*c.width),Math.floor(v*c.height));
  const x=u*c.width-.5,y=v*c.height-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy,ps=[at(ix,iy),at(ix+1,iy),at(ix,iy+1),at(ix+1,iy+1)],ws=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];
  const sum=f=>ps.reduce((s,p,i)=>s+f(p)*ws[i],0),alpha=sum(p=>p[3]/255);
  // Color/emissive/decal: linear-light premultiplied interpolation, not sRGB byte mixing.
  if(['baseColor','emissive','decal'].includes(c.kind))return Uint8Array.from([0,1,2].map(k=>alpha>1e-9?srgb(sum(p=>lin(p[k])*p[3]/255)/alpha):0).concat(Math.round(alpha*255)));
  return Uint8Array.from([0,1,2,3].map(k=>Math.round(sum(p=>p[k]))));
 }
 // Bounded multi-source dilation only into unoccupied atlas pixels. Equal-distance
 // conflicting owners/colors become barriers, not arbitrary winner pixels.
 function pad(data,coverage,occupied,owners,w,h,radius){
  const n=w*h;check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=1024&&h<=1024&&data.length===4*n&&coverage.length===n&&occupied.length===n&&owners.length===n&&Number.isInteger(radius)&&radius>=0&&radius<=8,'padding dimensions');
  const result=new Uint8Array(data),mask=new Uint8Array(n),seed=new Int32Array(n).fill(-1),blocked=new Uint8Array(n);let frontier=[];
  for(let i=0;i<n;i++)if(coverage[i]){check(occupied[i]===1,'coverage outside occupied');seed[i]=i;frontier.push(i)}
  let count=0,conflicts=0;
  for(let step=1;step<=radius&&frontier.length;step++){const proposals=new Map();for(const p of frontier){const x=p%w,y=Math.floor(p/w);for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){if(q<0||occupied[q]||seed[q]>=0||blocked[q])continue;const s=seed[p],old=proposals.get(q);if(old===undefined)proposals.set(q,s);else if(old>=0&&(owners[old]!==owners[s]||data.subarray(old*4,old*4+4).some((v,k)=>v!==data[s*4+k])))proposals.set(q,-1)}}
   frontier=[];for(const [q,s] of proposals){if(s<0){blocked[q]=1;conflicts++;continue}seed[q]=s;mask[q]=1;result.set(data.subarray(s*4,s*4+4),q*4);frontier.push(q);count++}
  }
  return {data:result,paddingMask:mask,paddedTexels:count,paddingConflicts:conflicts}
 }
 return {options,sample,pad}
}
const TextureQuality104=createTextureQuality104();
if(typeof module!=='undefined')module.exports=TextureQuality104;
