'use strict';
// Experimental preview only. Forward edge differences in normalized Height units.
// Solve min sum_edges (H[b]-H[a]-g)^2 on the zero-mean subspace of each connected component.
// Preserve each component's input mean; never connect different owners or fill holes.
function reconstructHeight({width:w,height:h,owners,initial,gx,gy,validX,validY,maxIterations=512,columns=1,resolutionLimit=256,rangeMode='preserve-mean'}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check([256,512,1024].includes(resolutionLimit),'resolution limit');
 check(['preserve-mean','bounded-shift-preview'].includes(rangeMode),'range mode');
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&h<=resolutionLimit&&(columns===1?w<=resolutionLimit:columns===2&&w===2*h)&&w*h<=1048576,'preview dimensions');
 const n=w*h;
 check(Number.isInteger(maxIterations)&&maxIterations>=1&&maxIterations<=512,'iteration budget');
 check(owners instanceof Int32Array&&owners.length===n&&initial instanceof Float64Array&&initial.length===n&&gx instanceof Float64Array&&gx.length===n&&gy instanceof Float64Array&&gy.length===n&&validX instanceof Uint8Array&&validX.length===n&&validY instanceof Uint8Array&&validY.length===n,'preview buffers');
 // Matrix-free graph: traverse validated edge masks in the original row-major order.
 let edges=0;const degree=new Uint8Array(n),rhs=new Float64Array(n),coverage=new Uint8Array(n);
 const iterationLimit=Math.min(maxIterations,Math.floor(67108864/n));
 for(let i=0;i<n;i++){check(owners[i]>=-1&&Number.isFinite(initial[i])&&initial[i]>=0&&initial[i]<=1,'owner or initial height');coverage[i]=owners[i]>=0?1:0}
 const add=(a,b,g)=>{check(coverage[a]&&coverage[b]&&owners[a]===owners[b]&&Number.isFinite(g)&&Math.abs(g)<=1,'invalid or cross-owner edge');edges++;degree[a]++;degree[b]++;rhs[a]-=g;rhs[b]+=g};
 let curlCount=0,curlEnergy=0,maxCurl=0;
 for(let i=0;i<n;i++){
  check(validX[i]<=1&&validY[i]<=1,'binary edge masks');
  if(validX[i]){check(i%w<w-1,'horizontal wrap');check(columns!==2||i%h<h-1,'cross-column edge');add(i,i+1,gx[i])}
  if(validY[i]){check(i+w<n,'vertical wrap');add(i,i+w,gy[i])}
  if(i%w<w-1&&i+w<n&&validX[i]===1&&validY[i]===1&&validX[i+w]===1&&validY[i+1]===1){
   const curl=gx[i]+gy[i+1]-gx[i+w]-gy[i];curlCount++;curlEnergy+=curl*curl;maxCurl=Math.max(maxCurl,Math.abs(curl));
  }
 }
 // Components follow declared edges, not mere UV adjacency.
 const label=new Int32Array(n).fill(-1),queue=new Int32Array(n),components=[],seed=new Float64Array(n);
 for(let i=0;i<n;i++){
  if(!coverage[i]||label[i]>=0)continue;
  const id=components.length;let begin=0,end=1,sum=0;queue[0]=i;label[i]=id;
  const visit=(j,v)=>{if(label[j]===-1){label[j]=id;seed[j]=v;queue[end++]=j}};
  while(begin<end){const j=queue[begin++];sum+=initial[j];if(validX[j])visit(j+1,seed[j]+gx[j]);if(j%w&&validX[j-1])visit(j-1,seed[j]-gx[j-1]);if(validY[j])visit(j+w,seed[j]+gy[j]);if(j>=w&&validY[j-w])visit(j-w,seed[j]-gy[j-w])}
  check(resolutionLimit===256||components.length<4096,'high-resolution component budget');
  components.push({count:end,mean:sum/end,owner:owners[i]});
 }
 const base={width:w,height:h,edges,iterationLimit,components:components.length,isolated:components.filter(c=>c.count===1).length,plaquettes:curlCount,curlRms:curlCount?Math.sqrt(curlEnergy/curlCount):null,maxCurl:curlCount?maxCurl:null,solver:'projected-pcg-sgs-tree-seed',automaticApplication:false,warning:'Experimental UV scalar reconstruction; not a physical relief, lighting or native authorization.'};
 if(!edges)return {...base,converged:false,reason:'no-constraints',floatPreview:null,bytePreview:null};
 // A spanning-tree integration is an initial guess only; all edges still
 // participate in the solve and residual validation. Project out each nullspace.
 const sums0=new Float64Array(components.length);
 const project=v=>{sums0.fill(0);for(let i=0;i<n;i++)if(label[i]>=0)sums0[label[i]]+=v[i];for(let i=0;i<n;i++)if(label[i]>=0)v[i]-=sums0[label[i]]/components[label[i]].count;};
 project(rhs);project(seed);
 const apply=(x,y)=>{
  y.fill(0);
  for(let a=0;a<n;a++){
   if(validX[a]){const b=a+1,d=x[a]-x[b];y[a]+=d;y[b]-=d}
   if(validY[a]){const b=a+w,d=x[a]-x[b];y[a]+=d;y[b]-=d}
  }

 };
 const dot=(a,b)=>{let v=0;for(let i=0;i<n;i++)v+=a[i]*b[i];return v};
 const x=seed,r=rhs.slice(),z=new Float64Array(n),p=new Float64Array(n),ap=new Float64Array(n);
 // Symmetric Gauss-Seidel preconditioner, restricted to the zero-mean subspace.
 const precondition=()=>{
  for(let i=0;i<n;i++){if(!degree[i]){z[i]=0;continue}z[i]=(r[i]+(i%w&&validX[i-1]?z[i-1]:0)+(i>=w&&validY[i-w]?z[i-w]:0))/degree[i]}
  for(let i=n-1;i>=0;i--)if(degree[i])z[i]+=((validX[i]?z[i+1]:0)+(validY[i]?z[i+w]:0))/degree[i];
  project(z);
 };
 apply(x,ap);for(let i=0;i<n;i++)r[i]-=ap[i];project(r);precondition();p.set(z);
 let rz=dot(r,z),rr=dot(r,r),norm0=Math.sqrt(dot(rhs,rhs)),iterations=0;
 const threshold=Math.max(1e-10,norm0*1e-9);
 while(Math.sqrt(rr)>threshold&&iterations<iterationLimit){
  apply(p,ap);const denom=dot(p,ap);if(!(denom>0)||!Number.isFinite(denom))break;
  const alpha=rz/denom;
  for(let i=0;i<n;i++){x[i]+=alpha*p[i];r[i]-=alpha*ap[i]}
  project(r);rr=dot(r,r);iterations++;
  if(Math.sqrt(rr)<=threshold)break;
  precondition();
  const next=dot(r,z),beta=next/rz;for(let i=0;i<n;i++)p[i]=z[i]+beta*p[i];rz=next;
 }
 // Verify the residual directly, not only the recursive CG residual.
 apply(x,ap);for(let i=0;i<n;i++)ap[i]-=rhs[i];
 const equationResidual=Math.sqrt(dot(ap,ap)),converged=Number.isFinite(equationResidual)&&equationResidual<=threshold*2;
 const sums=new Float64Array(components.length);
 for(let i=0;i<n;i++)if(label[i]>=0)sums[label[i]]+=x[i];
 const shift=components.map((c,i)=>c.mean-sums[i]/c.count);
 // Opt-in diagnostic only: a constant shift does not change intra-component
 // gradients, but changes the absolute height and mean. Never scale or clip
 // to make an infeasible component pass. The default remains mean-preserving.
 let rangeAudit=null;
 if(rangeMode==='bounded-shift-preview'){
  const limit=.05,eps=1e-8,rows=components.map((c,i)=>({component:i,owner:c.owner,count:c.count,min:Infinity,max:-Infinity}));
  for(let i=0;i<n;i++){const id=label[i];if(id<0)continue;const v=x[i]+shift[id],row=rows[id];row.min=Math.min(row.min,v);row.max=Math.max(row.max,v)}
  for(const row of rows){
   const {min,max}=row,span=max-min,finite=Number.isFinite(min)&&Number.isFinite(max),within=finite&&min>=-eps&&max<=1+eps;
   const feasible=finite&&(within||span<=1),requiredShift=!feasible?null:within?0:Math.max(-min,Math.min(1-max,0));
   const admitted=feasible&&Math.abs(requiredShift)<=limit;
   Object.assign(row,{span,requiredShift,admitted,appliedShift:0,reason:!finite?'nonfinite':!feasible?'span-exceeds-range':!admitted?'mean-shift-budget':null});
  }
  const allAdmitted=rows.every(r=>r.admitted);
  // All-or-nothing: do not hide impossible islands by partially shifting.
  if(converged&&allAdmitted)for(const row of rows){shift[row.component]+=row.requiredShift;row.appliedShift=row.requiredShift}
  rangeAudit={mode:rangeMode,maxAllowedShift:limit,allAdmitted,shiftedComponents:rows.filter(r=>r.appliedShift!==0).length,rejectedComponents:rows.filter(r=>!r.admitted).length,maxRequiredShift:rows.reduce((m,r)=>r.requiredShift===null?m:Math.max(m,Math.abs(r.requiredShift)),0),components:rows,automaticApplication:false,warning:'Constant component offsets alter absolute Height and are diagnostic only. No scaling, clipping, native writeback or PBR composition approval.'};
 }
 let min=Infinity,max=-Infinity,rangeValid=true;const result=initial.slice(),bytes=new Uint8Array(n);
 for(let i=0;i<n;i++){if(label[i]<0)continue;const v=x[i]+shift[label[i]];min=Math.min(min,v);max=Math.max(max,v);if(!Number.isFinite(v)||v< -1e-8||v>1+1e-8)rangeValid=false;result[i]=Math.max(0,Math.min(1,v));bytes[i]=Math.round(result[i]*255)}
 let energy=0,err=0,byteErr=0;
 const stats=components.map(c=>({owner:c.owner,count:c.count,edges:0,energy:0,error:0,byteError:0}));
 const accumulate=(a,b,g)=>{const e=(result[b]-result[a]-g)**2,be=((bytes[b]-bytes[a])/255-g)**2,t=stats[label[a]];energy+=g*g;err+=e;byteErr+=be;t.edges++;t.energy+=g*g;t.error+=e;t.byteError+=be};
 for(let a=0;a<n;a++){if(validX[a])accumulate(a,a+1,gx[a]);if(validY[a])accumulate(a,a+w,gy[a])}
 const rms=Math.sqrt(err/edges),byteRms=Math.sqrt(byteErr/edges),residual=energy>1e-20?Math.sqrt(err/energy):null,byteResidual=energy>1e-20?Math.sqrt(byteErr/energy):null;
 const passes=(relative,absolute)=>relative===null?absolute<=1e-8:relative<=.10;
 const componentChecks=stats.map(({energy,error,byteError,...s})=>{
  const relative=energy>1e-20?Math.sqrt(error/energy):null,byteRelative=energy>1e-20?Math.sqrt(byteError/energy):null;
  const rms=s.edges?Math.sqrt(error/s.edges):0,byteRms=s.edges?Math.sqrt(byteError/s.edges):0;
  return {...s,residual:relative,rms,byteResidual:byteRelative,byteRms,passes:passes(relative,rms),bytePasses:passes(byteRelative,byteRms)};
 });
 const reason=!converged?'iteration-budget-or-solver-residual':!rangeValid?'height-out-of-range':!passes(residual,rms)||componentChecks.some(c=>!c.passes)?'inconsistent-gradient-field':null;
 const byteReason=reason||(!passes(byteResidual,byteRms)||componentChecks.some(c=>!c.bytePasses)?'byte-quantization':null);
 return {...base,...(rangeAudit?{rangeAudit}:{}),componentChecks,iterations,converged,equationResidual,min,max,rangeValid,residual,rms,byteResidual,byteRms,reason,byteReason,coverage,floatPreview:reason?null:result,bytePreview:byteReason?null:bytes};
}
module.exports={reconstructHeight};
