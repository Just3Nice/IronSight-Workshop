'use strict';
// Diagnostic in comparable UV axes only; never writes materials or establishes physical relief.
const {fitHeightStrength}=require('./relief-strength-fit.cjs'),Q=require('./texture-quality.cjs');
function auditPartGradients(source,target,plan,geo,height,normal,input,strength,filter='nearest',frameMode='aligned',stencilMode='central',captureField=false,options={}){
 const check=(v,m)=>{if(!v)throw Error(m)},w=height.width,h=height.height,n=w*h,c=geo.correspondence;
 check(['aligned','rotated','deformed'].includes(frameMode),'gradient audit frame mode');
 check(['central','one-sided'].includes(stencilMode),'gradient audit stencil mode');
 check(typeof captureField==='boolean'&&(!captureField||(frameMode==='deformed'&&filter==='bilinear')),'gradient capture requires deformed bilinear diagnostic');
 const {resolutionLimit=256,compact=false,chartGuard=null,globalGrid=null}=options;
 check(chartGuard===null||(captureField&&typeof chartGuard.same==='function'&&typeof chartGuard.sample==='function'),'gradient chart guard');
 check([256,512].includes(resolutionLimit)&&typeof compact==='boolean'&&(!compact||captureField),'gradient review options');
 check(resolutionLimit===256||compact,'large gradient audit requires compact capture');
 const sourceColumns=normal.metadata?.sourceColumns??1,targetColumns=normal.metadata?.targetColumns??1,dual=sourceColumns===2||targetColumns===2;
 check([1,2].includes(sourceColumns)&&[1,2].includes(targetColumns),'gradient audit UV columns');
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>=3&&h>=3&&h<=resolutionLimit&&(dual?w===h*targetColumns:w<=resolutionLimit),'gradient audit dimensions');
 // A crop retains original UV pixel spacing. Its dimensions only index buffers.
 if(globalGrid!==null){const q=geo.report?.crop;check(captureField&&compact&&chartGuard&&!dual&&q&&q.width===w&&q.height===h&&Number.isInteger(globalGrid)&&globalGrid>=Math.max(w,h)&&globalGrid<=2048&&geo.report.width===globalGrid&&geo.report.height===globalGrid&&q.x>=0&&q.y>=0&&q.x+w<=globalGrid&&q.y+h<=globalGrid,'gradient global grid');}
 const sw=globalGrid??(dual?h*sourceColumns:w),sh=globalGrid??h,colWidth=targetColumns===2?h:w;
 check(height.kind==='height'&&normal.kind==='workshopNormal'&&normal.width===w&&normal.height===h&&input.kind==='height'&&['r','g','b','a'].includes(input.component)&&['nearest','bilinear'].includes(filter),'gradient audit channels');
 check(Number.isInteger(input.width)&&input.width>=1&&input.width<=4096&&Number.isInteger(input.height)&&input.height>=1&&input.height<=4096&&input.data instanceof Uint8Array&&input.data.length===input.width*input.height*4,'gradient source texture');
 check(height.data instanceof Uint8Array&&height.data.length===4*n&&geo.coverage instanceof Uint8Array&&geo.coverage.length===n&&geo.confidence instanceof Uint8Array&&geo.confidence.length===n&&c?.uv instanceof Float32Array&&c.uv.length===2*n&&c.part instanceof Int32Array&&c.part.length===n&&[height,normal].every(o=>o.coverage instanceof Uint8Array&&o.coverage.length===n),'gradient audit buffers');
 check(sourceColumns!==2||input.width%2===0,'two-column source Height width');
 const field=captureField?{width:w,height:h,...(resolutionLimit>256?{resolutionLimit}:{}),...(targetColumns===2?{columns:2}:{}),owners:new Int32Array(n).fill(-1),initial:new Float64Array(n),gx:new Float64Array(n),gy:new Float64Array(n),validX:new Uint8Array(n),validY:new Uint8Array(n)}:null;
 const desired=field?new Float64Array(n*2):null,links=field?new Uint8Array(n):null;
 const rows=new Map(),component='rgba'.indexOf(input.component);
 for(const p of plan.pairs)rows.set(p.targetPart,{targetPart:p.targetPart,sourceParts:p.sourceParts||[p.sourcePart],candidates:0,centralAccepted:0,oneSidedAccepted:0,rejected:{coverage:0,confidence:0,discontinuity:0,axes:0,boundary:0,provenance:0},reference:[],observed:[],deformationStats:{samples:0,anisotropic:0,minScale:Infinity,maxScale:0,maxCondition:0,referenceEnergy:0,rawError:0,correctedError:0,floatEnergy:0,floatRawError:0,floatCorrectedError:0,roundingError:0}});
 const mapped=target.parts.map(p=>rows.get(p.id)),sample=(u,v)=>Q.sample(input,u,v,filter)[component],valid=(u,v)=>Number.isFinite(u)&&Number.isFinite(v)&&u>=0&&v>=0&&u<=1&&v<=1;
 // Match scalar bilinear sampling before final byte rounding. This does not
 // recover precision absent from the source image or alter actual baked bytes.
 const unrounded=(u,v)=>{
  if(filter==='nearest')return sample(u,v);
  const x=u*input.width-.5,y=v*input.height-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
  const clamp=(i,n)=>Math.max(0,Math.min(n-1,i));
  const at=(x,y)=>input.data[(clamp(y,input.height)*input.width+clamp(x,input.width))*4+component];
  return at(ix,iy)*(1-a)*(1-b)+at(ix+1,iy)*a*(1-b)+at(ix,iy+1)*(1-a)*b+at(ix+1,iy+1)*a*b;
 };
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;if(!geo.coverage[i])continue;const row=mapped[c.part[i]];if(!row)continue;row.candidates++;
  const reject=k=>row.rejected[k]++,covered=j=>geo.coverage[j]===1&&height.coverage[j]===1&&normal.coverage[j]===1&&c.part[j]===c.part[i]&&(!chartGuard||chartGuard.same(i,j));
  // Select by coverage only. Never choose an alternative to hide a failed
  // confidence, provenance, or continuity check. Do not cross a missing texel.
  const stencil=(stride,k,length)=>{
   const at=o=>i+o*stride,ok=o=>k+o>=0&&k+o<length&&covered(at(o));
   if(ok(-1)&&ok(1))return {offsets:[-1,1],weights:[-1,1],indices:[at(-1),at(1)],edge:false};
   if(stencilMode==='central')return null;
   if(!ok(-1)&&ok(1)&&ok(2))return {offsets:[0,1,2],weights:[-3,4,-1],indices:[i,at(1),at(2)],edge:true};
   if(!ok(1)&&ok(-1)&&ok(-2))return {offsets:[0,-1,-2],weights:[3,-4,1],indices:[i,at(-1),at(-2)],edge:true};
   return null;
  };
  const xs=stencil(1,x%colWidth,colWidth),ys=stencil(w,y,h);
  if(!covered(i)||!xs||!ys){reject('coverage');continue}
  const at=[...new Set([i,...xs.indices,...ys.indices])];
  if(!at.every(j=>geo.confidence[j]>=128)){reject('confidence');continue}
  const getUV=j=>[c.uv[2*j],c.uv[2*j+1]],uv=at.map(getUV),p=getUV(i);
  // A source stencil and all its contributing bilinear taps must stay in
  // one source column. This does not modify the original bake sampler.
  const sc=p[0]<.5?0:1,sourceLocal=(u,v)=>{
   if(!valid(u,v)||chartGuard&&!chartGuard.sample(i,u,v))return false;
   if(sourceColumns!==2)return true;
   const lo=sc*input.width/2,hi=lo+input.width/2;
   if((u<.5?0:1)!==sc)return false;
   if(filter==='nearest')return true;
   const q=u*input.width-.5,a=Math.floor(q),b=q-a,clamp=i=>Math.max(0,Math.min(input.width-1,i));
   return clamp(a)>=lo&&clamp(a)<hi&&(b===0||(clamp(a+1)>=lo&&clamp(a+1)<hi));
  };
  if(!uv.every(v=>sourceLocal(...v))){reject('boundary');continue}
  const vector=(s)=>[0,1].map(k=>s.indices.reduce((v,j,a)=>v+s.weights[a]*getUV(j)[k],0)*(k?sh:sw)/2);
  // The optional rotated frame compares directional finite differences in a
  // proper orthonormal pixel-space frame. A scalar cannot repair shear or reflection.
  const dx=vector(xs),dy=vector(ys);
  let step,ex=[1,0],ey=[0,1],deformation=null;
  if(frameMode==='aligned'){
   step=Math.min(dx[0],dy[1]);const max=Math.max(dx[0],dy[1]);
   if(step<.25||max>4||max>step*1.10||Math.abs(dx[1])>step*.10||Math.abs(dy[0])>step*.10){reject('axes');continue}
  }else{
   const sx=Math.hypot(...dx),sy=Math.hypot(...dy),det=dx[0]*dy[1]-dx[1]*dy[0];step=Math.min(sx,sy);
   if(frameMode==='rotated'){
    if(step<.25||Math.max(sx,sy)>4||Math.max(sx,sy)>step*1.10||det<=0||Math.abs(dx[0]*dy[0]+dx[1]*dy[1])>sx*sy*.10){reject('axes');continue}
   }else{
    // Singular values of J (columns dx,dy); det/smax avoids cancellation.
    const dot=dx[0]*dy[0]+dx[1]*dy[1],hi=Math.sqrt((sx*sx+sy*sy+Math.hypot(sx*sx-sy*sy,2*dot))/2),lo=det/hi;
    if(!Number.isFinite(lo)||lo<.25||hi>4||hi/lo>4){reject('axes');continue}
    step=lo;deformation={lo,hi,condition:hi/lo,det};
   }
   const angle=Math.atan2(dx[1]-dy[0],dx[0]+dy[1]);ex=[Math.cos(angle),Math.sin(angle)];ey=[-ex[1],ex[0]];
  }
  const continuity=s=>{
   const [a,b]=s.indices.slice(-2).map(getUV);
   return Math.hypot(((s.edge?2*a[0]-b[0]:(a[0]+b[0])/2)-p[0])*sw,((s.edge?2*a[1]-b[1]:(a[1]+b[1])/2)-p[1])*sh);
  };
  if(continuity(xs)>step*.15||continuity(ys)>step*.15){reject('discontinuity');continue}
  const referenceUV=(s,v)=>s.offsets.map(o=>[p[0]+o*v[0]/sw,p[1]+o*v[1]/sh]),rx=referenceUV(xs,ex),ry=referenceUV(ys,ey),refUV=[...rx,...ry];
  if(!refUV.every(v=>sourceLocal(...v))){reject('boundary');continue}
  // Refuse output that does not match the declared source sampler at the exact hits.
  if(!at.every((j,k)=>height.data[j*4+3]===255&&height.data[j*4]===height.data[j*4+1]&&height.data[j*4]===height.data[j*4+2]&&height.data[j*4]===sample(...uv[k]))){reject('provenance');continue}
  const diff=(s,values)=>values.reduce((sum,v,k)=>sum+s.weights[k]*v,0)/510;
  const ref=[diff(xs,rx.map(v=>sample(...v))),diff(ys,ry.map(v=>sample(...v)))],obs=[diff(xs,xs.indices.map(j=>height.data[j*4])),diff(ys,ys.indices.map(j=>height.data[j*4]))];
  if(!compact){row.reference.push(ref);row.observed.push(obs)}
  if(deformation){
   // J = R S, and target gradient = S^T R^T source gradient.
   // Undo S^T only for diagnostic comparison. This is NOT a Height texture edit.
   const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],a=dot(ex,dx),b=dot(ex,dy),c=dot(ey,dx),d=dot(ey,dy);
   const corrected=[(d*obs[0]-c*obs[1])/deformation.det,(-b*obs[0]+a*obs[1])/deformation.det],stat=row.deformationStats;
   stat.samples++;if(deformation.condition>1.10)stat.anisotropic++;
   stat.minScale=Math.min(stat.minScale,deformation.lo);stat.maxScale=Math.max(stat.maxScale,deformation.hi);stat.maxCondition=Math.max(stat.maxCondition,deformation.condition);
   stat.referenceEnergy+=dot(ref,ref);stat.rawError+=(obs[0]-ref[0])**2+(obs[1]-ref[1])**2;stat.correctedError+=(corrected[0]-ref[0])**2+(corrected[1]-ref[1])**2;
   const fr=[diff(xs,rx.map(v=>unrounded(...v))),diff(ys,ry.map(v=>unrounded(...v)))],fo=[diff(xs,xs.indices.map(j=>unrounded(...getUV(j)))),diff(ys,ys.indices.map(j=>unrounded(...getUV(j))))];
   const fc=[(d*fo[0]-c*fo[1])/deformation.det,(-b*fo[0]+a*fo[1])/deformation.det];
   const err=(u,v)=>(u[0]-v[0])**2+(u[1]-v[1])**2;
   stat.floatEnergy+=dot(fr,fr);stat.floatRawError+=err(fo,fr);stat.floatCorrectedError+=err(fc,fr);stat.roundingError+=err(fo,obs);
   if(field){
    field.owners[i]=geo.correspondence.part[i];field.initial[i]=height.data[i*4]/255;
    // Desired gradient is the unrounded reference in the proper rotated target
    // frame, not the observed field after inverse stretch (a diagnostic only).
    desired[2*i]=fr[0];desired[2*i+1]=fr[1];
    links[i]=(xs.offsets.includes(-1)?1:0)|(xs.offsets.includes(1)?2:0)|(ys.offsets.includes(-1)?4:0)|(ys.offsets.includes(1)?8:0);
   }
  }
  if(xs.edge||ys.edge)row.oneSidedAccepted++;else row.centralAccepted++;
 }
 if(field)for(let i=0;i<n;i++){
  if(field.owners[i]<0)continue;
  // Require mutual stencil adjacency and same owner. No padding or extrapolation.
  if(i%colWidth<colWidth-1&&(!chartGuard||chartGuard.same(i,i+1))&&field.owners[i+1]===field.owners[i]&&(links[i]&2)&&(links[i+1]&1)){field.validX[i]=1;field.gx[i]=(desired[2*i]+desired[2*(i+1)])/2}
  if(i+w<n&&(!chartGuard||chartGuard.same(i,i+w))&&field.owners[i+w]===field.owners[i]&&(links[i]&8)&&(links[i+w]&4)){field.validY[i]=1;field.gy[i]=(desired[2*i+1]+desired[2*(i+w)+1])/2}
 }
 return {...(field?{field}:{}),strength,filter,frameMode,stencilMode,width:w,height:h,method:'same-resolution UV '+(stencilMode==='central'?'central':'central or second-order one-sided')+' differences at matched source positions; '+(frameMode==='deformed'?'proper bounded deformation':frameMode==='rotated'?'proper rotated near-isotropic':'axis-aligned near-isotropic')+' neighborhoods only',automaticApplication:false,parts:Array.from(rows.values(),({reference,observed,deformationStats:s,...r})=>{
  const accepted=compact?r.centralAccepted+r.oneSidedAccepted:reference.length;
  const scalarFit=compact?{suggestion:null,reason:'preview-only-no-scalar-fit'}:fitHeightStrength(reference,observed,strength);
  if(frameMode!=='deformed')return {...r,accepted,fit:scalarFit};
  const enough=s.samples>=8&&s.referenceEnergy/s.samples>=1e-10;
  const residual=enough?Math.sqrt(s.correctedError/s.referenceEnergy):null;
  const floatEnough=s.samples>=8&&s.floatEnergy/s.samples>=1e-10;
  return {...r,accepted,fit:s.anisotropic?{suggestion:null,reason:'anisotropic-deformation'}:scalarFit,deformation:{samples:s.samples,anisotropic:s.anisotropic,minScale:s.samples?s.minScale:null,maxScale:s.samples?s.maxScale:null,maxCondition:s.samples?s.maxCondition:null,rawResidual:enough?Math.sqrt(s.rawError/s.referenceEnergy):null,correctedResidual:residual,withinExperimentalTolerance:residual!==null&&residual<=.10,scalarFit,precision:{samples:s.samples,unroundedRawResidual:floatEnough?Math.sqrt(s.floatRawError/s.floatEnergy):null,unroundedCorrectedResidual:floatEnough?Math.sqrt(s.floatCorrectedError/s.floatEnergy):null,observedRoundingRms:s.samples?Math.sqrt(s.roundingError/s.samples):null,warning:'Unrounded source interpolation is a counterfactual diagnostic, not actual output quality or authorization.'},warning:'Local inverse stretch is a gradient diagnostic only; no integrability, physical relief or material writeback claim.'}};
 })};
}
module.exports={auditPartGradients};
