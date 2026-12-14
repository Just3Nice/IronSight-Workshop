'use strict';
// Diagnostic in comparable UV axes only; never writes materials or establishes physical relief.
const {fitHeightStrength}=require('./relief-strength-fit.cjs'),Q=require('./texture-quality.cjs');
function auditPartGradients(source,target,plan,geo,height,normal,input,strength,filter='nearest'){
 const check=(v,m)=>{if(!v)throw Error(m)},w=height.width,h=height.height,n=w*h,c=geo.correspondence;
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>=3&&h>=3&&w<=256&&h<=256,'gradient audit dimensions');
 check(height.kind==='height'&&normal.kind==='workshopNormal'&&normal.width===w&&normal.height===h&&input.kind==='height'&&['r','g','b','a'].includes(input.component)&&['nearest','bilinear'].includes(filter),'gradient audit channels');
 check(Number.isInteger(input.width)&&input.width>=1&&input.width<=4096&&Number.isInteger(input.height)&&input.height>=1&&input.height<=4096&&input.data instanceof Uint8Array&&input.data.length===input.width*input.height*4,'gradient source texture');
 check(height.data instanceof Uint8Array&&height.data.length===4*n&&geo.coverage instanceof Uint8Array&&geo.coverage.length===n&&geo.confidence instanceof Uint8Array&&geo.confidence.length===n&&c?.uv instanceof Float32Array&&c.uv.length===2*n&&c.part instanceof Int32Array&&c.part.length===n&&[height,normal].every(o=>o.coverage instanceof Uint8Array&&o.coverage.length===n),'gradient audit buffers');
 const rows=new Map(),component='rgba'.indexOf(input.component);
 for(const p of plan.pairs)rows.set(p.targetPart,{targetPart:p.targetPart,sourceParts:p.sourceParts||[p.sourcePart],candidates:0,rejected:{coverage:0,confidence:0,discontinuity:0,axes:0,boundary:0,provenance:0},reference:[],observed:[]});
 const mapped=target.parts.map(p=>rows.get(p.id)),sample=(u,v)=>Q.sample(input,u,v,filter)[component],valid=(u,v)=>Number.isFinite(u)&&Number.isFinite(v)&&u>=0&&v>=0&&u<=1&&v<=1;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;if(!geo.coverage[i])continue;const row=mapped[c.part[i]];if(!row)continue;row.candidates++;
  const at=[i,i-1,i+1,i-w,i+w],reject=k=>row.rejected[k]++;
  if(!at.every(j=>geo.coverage[j]===1&&height.coverage[j]===1&&normal.coverage[j]===1&&c.part[j]===c.part[i])){reject('coverage');continue}
  if(!at.every(j=>geo.confidence[j]>=128)){reject('confidence');continue}
  const uv=at.map(j=>[c.uv[2*j],c.uv[2*j+1]]),[p,l,r,t,b]=uv;
  if(!uv.every(v=>valid(...v))){reject('boundary');continue}
  const dx=[(r[0]-l[0])*w/2,(r[1]-l[1])*w/2],dy=[(b[0]-t[0])*h/2,(b[1]-t[1])*h/2];
  const step=Math.min(dx[0],dy[1]),max=Math.max(dx[0],dy[1]);
  if(step<.25||max>4||max>step*1.10||Math.abs(dx[1])>step*.10||Math.abs(dy[0])>step*.10){reject('axes');continue}
  if(Math.hypot((r[0]+l[0])/2-p[0],(r[1]+l[1])/2-p[1])*w>step*.15||Math.hypot((b[0]+t[0])/2-p[0],(b[1]+t[1])/2-p[1])*h>step*.15){reject('discontinuity');continue}
  const refUV=[[p[0]-1/w,p[1]],[p[0]+1/w,p[1]],[p[0],p[1]-1/h],[p[0],p[1]+1/h]];
  if(!refUV.every(v=>valid(...v))){reject('boundary');continue}
  // Refuse output that does not match the declared source sampler at the exact hits.
  if(!at.every((j,k)=>height.data[j*4+3]===255&&height.data[j*4]===height.data[j*4+1]&&height.data[j*4]===height.data[j*4+2]&&height.data[j*4]===sample(...uv[k]))){reject('provenance');continue}
  const a=refUV.map(v=>sample(...v)),v=at.slice(1).map(j=>height.data[j*4]);row.reference.push([(a[1]-a[0])/510,(a[3]-a[2])/510]);row.observed.push([(v[1]-v[0])/510,(v[3]-v[2])/510]);
 }
 return {strength,filter,width:w,height:h,method:'same-resolution UV central differences at matched source positions; conservative axis-aligned isotropic neighborhoods only',automaticApplication:false,parts:Array.from(rows.values(),({reference,observed,...r})=>({...r,accepted:reference.length,fit:fitHeightStrength(reference,observed,strength)}))};
}
module.exports={auditPartGradients};
