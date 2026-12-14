'use strict';
const {packHeight16}=require('./height16-preview.cjs');
// Inputs are already sampled on one or two target UV columns at a common resolution.
// Native alpha is rounded after EVERY layer, exactly as composeMat does.
// The separate height accumulator is straight (not premultiplied); the
// existing Height16 slope adapter applies the original atlas alpha once.
function composeHeight16(width,height,layers,columns=1,resolutionLimit=256){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check([1,2].includes(columns)&&Number.isInteger(height)&&height>=1&&[256,512].includes(resolutionLimit)&&height<=resolutionLimit&&width===height*columns,'preview dimensions per UV column');
 const n=width*height;
 check(Array.isArray(layers)&&layers.length<=32,'layer budget');
 const rgba=a=>(a instanceof Uint8Array||a instanceof Uint8ClampedArray)&&a.length===n*4;
 const alpha=new Uint8ClampedArray(n),legacy=new Uint8ClampedArray(n),values=new Float64Array(n),coverage=new Uint8Array(n),used=new Uint8Array(n),missing=new Uint8Array(n);
 for(const l of layers){
  check(l&&typeof l.visible==='boolean'&&Number.isFinite(l.opacity)&&l.opacity>=0&&l.opacity<=100,'layer properties');
  const m=l.mat;
  if(!l.visible||!l.opacity||!m?.enabled)continue;
  check(typeof m.clip==='boolean'&&Array.isArray(m.levels)&&m.levels.length===5&&m.levels.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&m.maps&&typeof m.maps==='object','material properties');
  const a=m.clip?l.canvas:null,b=l.mask&&!l.bypass?l.mask:null,h=m.maps.Height??null,rep=l.height16??null;
  check((!m.clip||rgba(a))&&(!b||rgba(b))&&(!h||rgba(h)),'sampled layer buffers');
  if(rep){
   check(h&&rep.values instanceof Float64Array&&rep.values.length===n&&rep.coverage instanceof Uint8Array&&rep.coverage.length===n,'replacement requires native Height and validated buffers');
   for(let i=0;i<n;i++)check(rep.coverage[i]<=1&&Number.isFinite(rep.values[i])&&rep.values[i]>=0&&rep.values[i]<=1,'replacement pixel');
  }
  const H=m.levels[4]/100,opacity=l.opacity/100;
  for(let i=0;i<n;i++){
   const j=i*4,f=opacity*(a?a[j+3]/255:1)*(b?(l.inverted?b[j+3]/255:1-b[j+3]/255):1);
   if(!f)continue;
   const w=f+(1-f)*alpha[i]/255,q=f/w,p=1-q,base=h?h[j]:255;
   // A full overwrite removes any uncertainty from lower layers. Partial
   // overlays retain the conservative fallback until all contributions agree.
   if(p===0){used[i]=0;missing[i]=0}
   legacy[i]=legacy[i]*p+q*H*base;
   const available=rep&&rep.coverage[i]===1;
   if(rep&&H>0){if(available)used[i]=1;else missing[i]=1}
   values[i]=values[i]*p+q*H*(available?rep.values[i]:base/255);
   alpha[i]=255*w;
  }
 }
 let accepted=0,fallback=0;
 for(let i=0;i<n;i++){
  if(used[i]&&!missing[i]&&alpha[i]>0){coverage[i]=1;accepted++}
  else if(missing[i])fallback++;
  // Numerical safety only; values are convex combinations in [0,1].
  values[i]=Math.max(0,Math.min(1,values[i]));
 }
 return {width,height,alpha,legacy,values,coverage,packed:packHeight16(width,height,values,coverage,columns,resolutionLimit),report:{accepted,fallback,layers:layers.length,automaticApplication:false}};
}
module.exports={composeHeight16};
