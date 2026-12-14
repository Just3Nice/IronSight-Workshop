'use strict';
// Diagnostic only: paired gradients in the SAME comparable coordinate frame,
// resolution and coverage, measured at the same nonzero Height strength.
// Does not establish physical relief, lighting equivalence or writeback safety.
function fitHeightStrength(reference,observed,strength){
 const refuse=(reason,extra={})=>({suggestion:null,reason,...extra});
 if(!Number.isInteger(strength)||strength<1||strength>100)return refuse('invalid-strength');
 if(!Array.isArray(reference)||!Array.isArray(observed)||reference.length!==observed.length||reference.length<8||reference.length>65536)return refuse('invalid-sample-count');
 let rr=0,tt=0,rt=0;
 for(let i=0;i<reference.length;i++){
  const a=reference[i],b=observed[i];
  if(![a,b].every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)))return refuse('invalid-gradient');
  rr+=a[0]*a[0]+a[1]*a[1];tt+=b[0]*b[0]+b[1]*b[1];rt+=a[0]*b[0]+a[1]*b[1];
 }
 const samples=reference.length;
 if(rr/samples<1e-10||tt/samples<1e-10)return refuse('insufficient-gradient',{samples});
 const factor=rt/tt,raw=strength*factor;
 if(factor<=0)return refuse('opposing-gradient',{samples,factor});
 if(raw<1||raw>100)return refuse('strength-out-of-range',{samples,factor});
 const suggestion=Math.round(raw),appliedFactor=suggestion/strength;
 const residual=Math.sqrt(Math.max(0,rr-2*appliedFactor*rt+appliedFactor*appliedFactor*tt)/rr);
 const before=Math.sqrt(Math.max(0,rr-2*rt+tt)/rr);
 if(residual>.10||residual>before+1e-9)return refuse('scalar-fit-inadequate',{samples,factor,residual,before});
 return {suggestion,reason:null,samples,factor,residual,before,warning:'Diagnostic suggestion only; recompose and measure again. No automatic application.'}
}
module.exports={fitHeightStrength};
