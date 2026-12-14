'use strict';
// Experimental native byte composition on the common diagnostic UV grid.
// Exact recurrence from composeMat; no native mutation and no color blending.
function composeReviewMaterial(w,h,layers,columns=1,resolutionLimit=256){
 const n=w*h,d=new Uint8ClampedArray(n*8);
 if(![1,2].includes(columns)||!Number.isInteger(h)||h<1||![256,512].includes(resolutionLimit)||h>resolutionLimit||w!==h*columns||!Array.isArray(layers)||layers.length>32)throw Error('review material dimensions');
 for(const l of layers){
  const m=l.mat;if(!l.visible||!l.opacity||!m?.enabled)continue;
  const a=m.clip?l.canvas:null,b=l.mask&&!l.bypass?l.mask:null,[r,t,o,z,Ht]=['Roughness','Metallic','AO','Normal','Height'].map(k=>m.maps[k]||null),[R,T,O,N,H]=m.levels.map(v=>v/100);
  for(const x of [a,b,r,t,o,z,Ht])if(x&&(!(x instanceof Uint8Array)&&!(x instanceof Uint8ClampedArray)||x.length!==n*4))throw Error('review map size');
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   const f=l.opacity/100*(a?a[i+3]/255:1)*(b?(l.inverted?b[i+3]/255:1-b[i+3]/255):1);
   if(!f)continue;
   const j=i+y*w*4,k=j+w*4,v=f+(1-f)*d[j+3]/255,q=f/v,p=1-q;
   d[j]=d[j]*p+q*R*(r?r[i]:255);d[j+1]=d[j+1]*p+q*T*(t?t[i]:255);d[j+2]=d[j+2]*p+q*O*(o?o[i]:255);d[j+3]=255*v;
   d[k]=d[k]*p+q*(128+(z?z[i]-128:0)*N);d[k+1]=d[k+1]*p+q*(128+(z?z[i+1]-128:0)*N);d[k+2]=d[k+2]*p+q*(255+(z?z[i+2]-255:0)*N);d[k+3]=d[k+3]*p+q*H*(Ht?Ht[i]:255);
  }
 }
 return new Uint8Array(d.buffer);
}
module.exports={composeReviewMaterial};
