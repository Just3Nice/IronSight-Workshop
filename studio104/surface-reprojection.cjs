'use strict';
function createReprojection104({partition='sah',localRegions=false}={}){if(!['sah','median'].includes(partition)||typeof localRegions!=='boolean')throw Error('BVH configuration');
 const assert=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>{const l=len(a);return l>1e-12?mul(a,1/l):null},mix=(a,w)=>a[0].map((_,i)=>a.reduce((s,v,j)=>s+v[i]*w[j],0)),d2=(a,b)=>dot(sub(a,b),sub(a,b));
 const id=x=>{assert(typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x),'invalid ID');return x},num=(x,a,b)=>{assert(typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,'invalid number');return x},vec=(x,n,a,b)=>{assert(Array.isArray(x)&&x.length===n,'invalid vector');return Array.from(x,v=>num(v,a,b))};
 function mesh(m){id(m.id);assert(Array.isArray(m.parts)&&m.parts.length&&m.parts.length<=512,'part limit');let count=0;const seen=new Set();for(const p of m.parts){id(p.id);assert(!seen.has(p.id),'duplicate part');seen.add(p.id);assert(['main','accent','detail','extra','unknown'].includes(p.role),'role');const n=p.pos?.length/3;assert(Number.isInteger(n)&&n>0&&n<=65536,'vertices');for(const [k,l,a,b] of [['pos',n*3,-1e4,1e4],['nrm',n*3,-1e4,1e4],['uv',n*2,0,1]]){assert(Array.isArray(p[k])&&p[k].length===l,'channel '+k);for(const v of p[k])num(v,a,b)}assert(Array.isArray(p.idx)&&p.idx.length&&p.idx.length%3===0,'indices');for(const v of p.idx)assert(Number.isInteger(v)&&v>=0&&v<n,'index');count+=p.idx.length/3;assert(count<=250000,'triangle budget')}return m}
 const defaults=()=>({scale:1,translation:[0,0,0],rotation:[0,0,0],maxDistance:.08,minNormalDot:.5,ambiguityDistance:.003,uvOffset:[0,0],uvScale:[1,1]});
 function settings(v){const d=defaults();assert(v&&Object.keys(v).length===Object.keys(d).length&&Object.keys(d).every(k=>Object.hasOwn(v,k)),'settings fields');return {scale:num(v.scale,.01,100),translation:vec(v.translation,3,-100,100),rotation:vec(v.rotation,3,-Math.PI,Math.PI),maxDistance:num(v.maxDistance,.000001,100),minNormalDot:num(v.minNormalDot,0,1),ambiguityDistance:num(v.ambiguityDistance,0,v.maxDistance),uvOffset:vec(v.uvOffset,2,-1,1),uvScale:vec(v.uvScale,2,.01,4)}}
 function plan(source,target,input){mesh(source);mesh(target);assert(input&&input.format==='workshop-reprojection'&&input.version===1&&input.sourceId===source.id&&input.targetId===target.id,'sidecar identity');assert(Array.isArray(input.pairs)&&input.pairs.length<=512&&Array.isArray(input.exclusions)&&input.exclusions.length<=128,'plan limits');const sm=new Map(source.parts.map(p=>[p.id,p])),tm=new Map(target.parts.map(p=>[p.id,p])),used=new Set();
 const pairs=input.pairs.map(e=>{const ids=e.sourceParts===undefined?[e.sourcePart]:e.sourceParts;assert(Array.isArray(ids)&&ids.length>=1&&ids.length<=32&&new Set(ids).size===ids.length&&ids[0]===e.sourcePart,'source group');const ss=ids.map(k=>sm.get(k)),s=ss[0],t=tm.get(e.targetPart);assert(ss.every(Boolean)&&t&&!used.has(t.id),'part mapping');used.add(t.id);assert(e.confirmed===true&&typeof e.evidence==='string'&&e.evidence.trim().length>0&&e.evidence.length<=512,'explicit mapping evidence');assert(ss.every(s=>s.role===t.role&&s.role!=='unknown')||e.crossRoleConfirmed===true,'role confirmation');return {sourcePart:s.id,...(ids.length>1?{sourceParts:ids.slice()}:{}),targetPart:t.id,confirmed:true,crossRoleConfirmed:e.crossRoleConfirmed===true,evidence:e.evidence,settings:settings(e.settings),...(e.region===undefined?{}:{region:region(source,target,ids,t.id,e.region,settings(e.settings))})}});
 const exclusions=input.exclusions.map(e=>{assert(e&&tm.has(e.targetPart),'exclusion part');const bounds=vec(e.bounds,4,0,1);assert(bounds[0]<bounds[2]&&bounds[1]<bounds[3],'empty exclusion');return {targetPart:e.targetPart,bounds}});
 return {format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs,exclusions}}
 function parse(source,target,s){assert(typeof s==='string'&&s.length<=1048576,'sidecar size');return plan(source,target,JSON.parse(s))}
 function transform(q,p,isNormal=false){let [x,y,z]=p;for(const [axis,a] of q.rotation.entries()){const c=Math.cos(a),s=Math.sin(a);if(axis===0)[y,z]=[c*y-s*z,s*y+c*z];if(axis===1)[x,z]=[c*x+s*z,-s*x+c*z];if(axis===2)[x,y]=[c*x-s*y,s*x+c*y]}const v=[x,y,z];return isNormal?v:add(mul(v,q.scale),q.translation)}
 // Three explicitly paired non-collinear mesh vertices define an oriented frame.
 // Additional anchors constrain scale and translation and report residuals.
 function anchors(source,target,ids,targetId,raw){
  assert(Array.isArray(raw)&&raw.length>=3&&raw.length<=12,'anchor count');
  const s=new Map(source.parts.map(p=>[p.id,p])),t=target.parts.find(p=>p.id===targetId);assert(t&&ids.every(k=>s.has(k)),'anchor parts');
  const seenS=new Set(),seenT=new Set(),pairs=[],sp=[],tp=[];
  for(const a of raw){assert(a&&ids.includes(a.sourcePart),'anchor source outside group');const p=s.get(a.sourcePart),i=a.sourceVertex,j=a.targetVertex;assert(Number.isInteger(i)&&i>=0&&i<p.pos.length/3&&Number.isInteger(j)&&j>=0&&j<t.pos.length/3,'anchor vertex');const key=a.sourcePart+':'+i;assert(!seenS.has(key)&&!seenT.has(j),'duplicate anchor');seenS.add(key);seenT.add(j);pairs.push({sourcePart:a.sourcePart,sourceVertex:i,targetVertex:j});sp.push(p.pos.slice(i*3,i*3+3));tp.push(t.pos.slice(j*3,j*3+3))}
  return {pairs,sp,tp}
 }
 function residual(a,q){const ds=a.tp.map((v,i)=>len(sub(transform(q,v),a.sp[i])));return {rms:Math.sqrt(ds.reduce((s,v)=>s+v*v,0)/ds.length),max:Math.max(...ds),count:ds.length}}
 function region(source,target,ids,targetId,input,q){assert(input&&typeof input.label==='string'&&input.label.trim().length>0&&input.label.length<=96,'region label');const a=anchors(source,target,ids,targetId,input.anchors),limit=num(input.maxResidual,1e-6,100),err=residual(a,q);assert(err.max<=limit+1e-9,'anchor residual exceeds confirmed tolerance');return {label:input.label,anchors:a.pairs,maxResidual:limit}}
 function fitAnchors(source,target,ids,targetId,raw,maxResidual=.01){
  mesh(source);mesh(target);assert(Array.isArray(ids)&&ids.length>=1&&ids.length<=32&&new Set(ids).size===ids.length,'anchor group');num(maxResidual,1e-6,100);const a=anchors(source,target,ids,targetId,raw);
  const frame=p=>{const u=sub(p[1],p[0]),v=sub(p[2],p[0]),x=unit(u);assert(x&&len(v)>1e-10,'coincident anchors');const z=unit(cross(x,v));assert(z&&len(cross(x,v))/len(v)>1e-4,'collinear anchors');return [x,cross(z,x),z]};
  const sf=frame(a.sp),tf=frame(a.tp),R=[0,1,2].map(i=>[0,1,2].map(j=>sf.reduce((s,v,k)=>s+v[i]*tf[k][j],0)));
  const ry=Math.asin(clamp(-R[2][0],-1,1)),rx=Math.abs(Math.cos(ry))>1e-8?Math.atan2(R[2][1],R[2][2]):0,rz=Math.abs(Math.cos(ry))>1e-8?Math.atan2(R[1][0],R[0][0]):Math.atan2(-R[0][1],R[1][1]),rotation=[rx,ry,rz];
  const mean=p=>p[0].map((_,k)=>p.reduce((s,v)=>s+v[k],0)/p.length),s=mean(a.sp),t=mean(a.tp),rot=p=>transform({rotation},p,true);let den=0,nom=0;for(let i=0;i<a.tp.length;i++){const v=rot(sub(a.tp[i],t));den+=dot(v,v);nom+=dot(v,sub(a.sp[i],s))}assert(den>1e-12,'anchor span');const scale=num(nom/den,.01,100),translation=sub(s,mul(rot(t),scale)),q=settings({...defaults(),scale,translation,rotation}),err=residual(a,q);assert(err.max<=maxResidual+1e-9,'anchor residual exceeds tolerance');return {settings:q,residual:err,anchors:a.pairs,confirmed:false}
 }
 function closest(p,a,b,c){ // Ericson triangle regions; barycentric weights.
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2a=dot(ac,ap);
  if(d1<=0&&d2a<=0)return [1,0,0];
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return [0,1,0];
  const vc=d1*d4-d3*d2a;if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);return [1-v,v,0]}
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return [0,0,1];
  const vb=d5*d2a-d1*d6;if(vb<=0&&d2a>=0&&d6<=0){const w=d2a/(d2a-d6);return [1-w,0,w]}
  const va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return [0,1-w,w]}
  const v=vb/(va+vb+vc),w=vc/(va+vb+vc);return [1-v-w,v,w]
 }
 const get=(p,k,i,n)=>p[k].slice(i*n,i*n+n);
 function tris(p){const out=[];let degenerate=0;for(let i=0;i<p.idx.length;i+=3){const ix=p.idx.slice(i,i+3),pos=ix.map(j=>get(p,'pos',j,3)),nrm=ix.map(j=>get(p,'nrm',j,3)),uv=ix.map(j=>get(p,'uv',j,2)),normal=unit(cross(sub(pos[1],pos[0]),sub(pos[2],pos[0])));if(!normal){degenerate++;continue}const lo=[0,1,2].map(k=>Math.min(...pos.map(v=>v[k]))),hi=[0,1,2].map(k=>Math.max(...pos.map(v=>v[k])));out.push({ix,pos,nrm,uv,normal,lo,hi,center:lo.map((v,k)=>(v+hi[k])/2),id:i/3})}return {out,degenerate}}
 // Deterministic 12-bin surface-area heuristic. Balanced median fallback
 // bounds recursion even for collapsed centroids or highly skewed data.
 function bvh(ts,depth=0){if(!ts.length)return null;const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const t of ts)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t.lo[k]);hi[k]=Math.max(hi[k],t.hi[k])}if(ts.length<=8)return {lo,hi,ts};
  const area=(l,h)=>{const x=h[0]-l[0],y=h[1]-l[1],z=h[2]-l[2];return x*y+y*z+z*x},empty=()=>({n:0,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]}),extend=(a,b)=>{a.n+=b.n??1;for(let k=0;k<3;k++){a.lo[k]=Math.min(a.lo[k],b.lo[k]);a.hi[k]=Math.max(a.hi[k],b.hi[k])}};
  let best=null;
  if(partition==='sah'&&depth<32&&ts.length>=16){for(let axis=0;axis<3;axis++){let min=Infinity,max=-Infinity;for(const t of ts){min=Math.min(min,t.center[axis]);max=Math.max(max,t.center[axis])}if(max-min<1e-12)continue;const bucket=t=>Math.min(11,Math.floor((t.center[axis]-min)/(max-min)*12)),bins=Array.from({length:12},empty);for(const t of ts)extend(bins[bucket(t)],t);const prefix=[],suffix=[];let a=empty();for(let i=0;i<12;i++){extend(a,bins[i]);prefix.push({n:a.n,area:a.n?area(a.lo,a.hi):0})}a=empty();for(let i=11;i>=0;i--){extend(a,bins[i]);suffix[i]={n:a.n,area:a.n?area(a.lo,a.hi):0}}for(let i=0;i<11;i++){const l=prefix[i],r=suffix[i+1];if(Math.min(l.n,r.n)<Math.max(1,Math.floor(ts.length/16)))continue;const cost=l.area*l.n+r.area*r.n;if(!best||cost<best.cost)best={cost,bucket,cut:i}}}}
  let left,right;if(best){left=[];right=[];for(const t of ts)(best.bucket(t)<=best.cut?left:right).push(t)}else{const span=sub(hi,lo),axis=span.indexOf(Math.max(...span));ts.sort((a,b)=>a.center[axis]-b.center[axis]||a.id-b.id);const mid=ts.length>>1;left=ts.slice(0,mid);right=ts.slice(mid)}
  return {lo,hi,left:bvh(left,depth+1),right:bvh(right,depth+1)}
 }
 const boxDist=(p,node)=>p.reduce((s,v,k)=>s+Math.max(node.lo[k]-v,0,v-node.hi[k])**2,0);
 // Conservative per-target-triangle broad phase, with bounded retained references.
 // Bounds include the small extrapolation permitted by raster barycentrics.
 function localRegion(t,q,tree,state,budget){
  if(!tree||tree.ts)return null;
  if(state.entries.has(t))return state.entries.get(t);
  if(state.entries.size>=50000||state.refs>=500000||state.probes>=1000000)return null;
  const vertices=t.pos.map(v=>transform(q,v)),magnitude=Math.max(1,...vertices.flat().map(Math.abs)),margin=magnitude*1e-7+1e-8;
  const lo=[0,1,2].map(k=>Math.min(...vertices.map(v=>v[k]))-margin),hi=[0,1,2].map(k=>Math.max(...vertices.map(v=>v[k]))+margin),radius=q.maxDistance+margin,limit=radius*radius+1e-14;
  const separation=n=>[0,1,2].reduce((s,k)=>s+Math.max(lo[k]-n.hi[k],0,n.lo[k]-hi[k])**2,0);
  const list=[];let probes=0,aborted=false;
  function visit(n){if(!n||aborted)return;
   if(probes>=2048||state.probes>=1000000||budget.visits>=budget.maxVisits||budget.boundsChecks>=budget.maxBounds){aborted=true;return}
   probes++;state.probes++;budget.visits++;budget.prefilterVisits++;
   if(separation(n)>limit)return;
   if(n.ts){for(const s of n.ts){if(budget.boundsChecks>=budget.maxBounds){aborted=true;return}budget.boundsChecks++;if(separation(s)<=limit){if(list.length>=128||state.refs+list.length>=500000){aborted=true;return}list.push(s)}}}
   else{visit(n.left);visit(n.right)}
  }
  visit(tree);let result=null;
  if(!aborted){state.refs+=list.length;result={lo,hi,tree:list.length?{lo:tree.lo,hi:tree.hi,ts:list}:null};budget.regionBuilds++}
  else budget.regionRefusals++;
  state.entries.set(t,result);return result
 }
 function query(tree,p,n,q,budget){let best=null;const max=q.maxDistance,ambiguity=q.ambiguityDistance;let near=false,normalRejected=false,ambiguous=false,overflow=false;const candidates=[];budget.queries++;
  // Search the monotonically shrinking ambiguity envelope in one pass.
  // Retain up to 64 eligible candidates; on overflow run a complete competition pass.
  function continuousEdge(best,c){
   const shared=c.t.ix.filter(i=>best.t.ix.includes(i));
   return shared.length===2&&c.w.every((w,i)=>shared.includes(c.t.ix[i])||w<=1e-7);
  }
  function conflict(c){const bound=Math.min(max,Math.sqrt(best.d)+ambiguity);return c.t.id!==best.t.id&&boxDist(p,c.t)<=bound*bound+1e-14&&Math.sqrt(c.d)-Math.sqrt(best.d)<=ambiguity+1e-10&&d2(best.uv,c.uv)>1e-6&&!continuousEdge(best,c)}
  function visit(node,compete){if(!node||ambiguous)return;const limit=best?Math.min(max,Math.sqrt(best.d)+ambiguity):max;if(boxDist(p,node)>limit*limit+1e-14)return;if(++budget.visits>(budget.maxVisits??12000000))throw Error('BVH visit budget');
   if(node.ts){for(const t of node.ts){if(++budget.boundsChecks>budget.maxBounds)throw Error('triangle bounds budget');const bound=best?Math.min(max,Math.sqrt(best.d)+ambiguity):max;if(boxDist(p,t)>bound*bound+1e-14){budget.pruned++;continue}if(++budget.tests>(budget.maxTests??20000000))throw Error('triangle test budget');const w=closest(p,...t.pos),d=d2(p,mix(t.pos,w));if(d>max*max+1e-14)continue;near=true;const sn=unit(mix(t.nrm,w))||t.normal,agreement=dot(n,sn);if(agreement<q.minNormalDot){normalRejected=true;continue}const c={d,uv:mix(t.uv,w),agreement,t,w};
    if(!compete){if(!best||d<best.d||(d===best.d&&t.id<best.t.id))best=c;if(!overflow){if(candidates.length<64)candidates.push(c);else{overflow=true;candidates.length=0}}}
    else if(conflict(c)){ambiguous=true;return}
   }return}const a=boxDist(p,node.left),b=boxDist(p,node.right);if(a<=b){visit(node.left,compete);visit(node.right,compete)}else{visit(node.right,compete);visit(node.left,compete)}
  }
  visit(tree,false);if(!best)return {reason:near&&normalRejected?'normal':'distance'};
  if(overflow){budget.fallbacks++;visit(tree,true)}else{budget.cachedQueries++;ambiguous=candidates.some(conflict)}if(ambiguous)return {reason:'ambiguous'};
  const uv=best.uv.map((v,i)=>v*q.uvScale[i]+q.uvOffset[i]);if(uv.some(v=>v< -1e-9||v>1+1e-9))return {reason:'uv'};
  return {uv:uv.map(v=>clamp(v,0,1)),confidence:clamp((1-Math.sqrt(best.d)/max)*Math.max(0,best.agreement),0,1),distance:Math.sqrt(best.d),triangle:best.t,weights:best.w}
 }
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function tangentFrame(t,w){
  const n=unit(mix(t.nrm,w))||t.normal,e1=sub(t.pos[1],t.pos[0]),e2=sub(t.pos[2],t.pos[0]),a=sub(t.uv[1],t.uv[0]),b=sub(t.uv[2],t.uv[0]),det=a[0]*b[1]-a[1]*b[0];if(Math.abs(det)<1e-12)return null;
  const raw=mul(sub(mul(e1,b[1]),mul(e2,a[1])),1/det),bit=mul(sub(mul(e2,a[0]),mul(e1,b[0])),1/det),T=unit(sub(raw,mul(n,dot(n,raw))));if(!T)return null;const B=unit(cross(n,T));if(!B||Math.abs(dot(B,bit))<1e-12)return null;return [T,mul(B,dot(B,bit)<0?-1:1),n]
 }
 // Workshop shader uses a derivative cotangent frame, with one shared
 // normalization of T/B. This is a front-facing local model, not full lighting.
 function nativeFrame(t,w,columns){
  const n=unit(mix(t.nrm,w))||t.normal,e1=sub(t.pos[1],t.pos[0]),e2=sub(t.pos[2],t.pos[0]),a=sub(t.uv[1],t.uv[0]),b=sub(t.uv[2],t.uv[0]),area=dot(cross(e1,e2),n);
  if(!Number.isFinite(area)||Math.abs(area)<1e-12||Math.abs(a[0]*b[1]-a[1]*b[0])<1e-12)return null;
  const d2=cross(e2,n),d1=cross(n,e1),T=add(mul(d2,a[0]*columns),mul(d1,b[0]*columns)),B=add(mul(d2,a[1]),mul(d1,b[1])),scale=Math.max(len(T),len(B));if(scale<1e-12)return null;
  const s=Math.sign(area)/scale,x=mul(T,s),y=mul(B,s),det=dot(x,cross(y,n));if(Math.abs(det)<.02)return null;
  return [x,y,n]
 }
 // An exact, explicitly mapped identity must not be re-projected onto a
 // spatially coincident but UV-distinct triangle. Names alone prove nothing.
 const identityMatrix=[1,0,0,0,1,0,0,0,1];
 function exactNativePair(source,target,p,t,e,c){
  if(!c||c.sourceColumns!==c.targetColumns||source.id!==target.id||!p||p.id!==t.id||e.sourceParts?.length>1||e.region)return false;
  const q=e.settings;if(q.scale!==1||q.translation.some(x=>x!==0)||q.rotation.some(x=>x!==0)||q.uvOffset.some(x=>x!==0)||q.uvScale.some(x=>x!==1))return false;
  return ['pos','nrm','uv','idx'].every(k=>p[k]===t[k]||(p[k].length===t[k].length&&p[k].every((v,i)=>v===t[k][i])));
 }
 function nativeFrameMatrix(hit,t,w,q,c){
  const sf=nativeFrame(hit.triangle,hit.weights,c.sourceColumns),tf=nativeFrame(t,w,c.targetColumns);if(!sf||!tf)return null;
  const [x,y,z]=tf,det=dot(x,cross(y,z)),inverse=[cross(y,z),cross(z,x),cross(x,y)].map(v=>mul(v,1/det));
  // Rotation in a confirmed pair maps target coordinates into source coordinates.
  return inverse.flatMap(v=>sf.map(s=>dot(transform(q,v,true),s)))
 }
 function basisOptions(c){if(c==null)return null;assert(c.mode==='workshop-cotangent-v1'&&[1,2].includes(c.sourceColumns)&&[1,2].includes(c.targetColumns),'native frame options');assert(c.provenance===undefined||typeof c.provenance==='boolean','provenance option');return {mode:c.mode,sourceColumns:c.sourceColumns,targetColumns:c.targetColumns,...(c.provenance?{provenance:true}:{}),...(c.chartLabels?{chartLabels:c.chartLabels}:{})}}
 function frameMatrix(hit,t,w,q){const sf=tangentFrame(hit.triangle,hit.weights),tf=tangentFrame(t,w);if(!sf||!tf)return null;return tf.flatMap(v=>sf.map(s=>dot(transform(q,v,true),s)))}

 // A crop workspace retains only spatial structures, never output/scratch arrays.
 // All caller geometry and normalized plan data are compared exactly before reuse.
 const cropWorkspaces=new WeakMap();
 function createCropWorkspace(maxBytes=8*1048576){
  assert(Number.isInteger(maxBytes)&&maxBytes>=0&&maxBytes<=16*1048576,'crop workspace budget');
  const token=Object.freeze({});cropWorkspaces.set(token,{maxBytes,signature:null,prepared:null,estimatedBytes:0,reads:0,treeBuilds:0,treeHits:0,targetBuilds:0,invalidations:0,bypasses:0});return token
 }
 function cropWorkspaceState(token){const state=cropWorkspaces.get(token);assert(state,'invalid crop workspace');return state}
 function cropWorkspaceStats(token){const s=cropWorkspaceState(token);return {maxBytes:s.maxBytes,estimatedBytes:s.estimatedBytes,reads:s.reads,treeBuilds:s.treeBuilds,treeHits:s.treeHits,targetBuilds:s.targetBuilds,invalidations:s.invalidations,bypasses:s.bypasses,retainedTrees:s.prepared?.trees.size??0}}
 function clearCropWorkspace(token){const s=cropWorkspaceState(token);s.prepared=null;s.signature=null;s.estimatedBytes=0}
 function prepareCropSpatial(token,source,target,p,config){
  const s=cropWorkspaceState(token);s.reads++;
  // Local region memoization has separate cumulative query budgets. Do not
  // retain its state or use this workspace for a different basis/provenance mode.
  if(localRegions||!config?.provenance){s.bypasses++;return null}
  const model=m=>[m.id,m.parts.map(q=>[q.id,q.role,q.pos,q.nrm,q.uv,q.idx])],signature=JSON.stringify([model(source),model(target),p]);
  if(signature!==s.signature){
   if(s.signature!==null)s.invalidations++;
   clearCropWorkspace(token);
   const by=new Map(source.parts.map(q=>[q.id,q])),groups=new Map();
   for(const pair of p.pairs){const ids=pair.sourceParts||[pair.sourcePart];groups.set(JSON.stringify(ids),ids)}
   const sourceTriangles=[...groups.values()].reduce((n,ids)=>n+ids.reduce((m,id)=>m+by.get(id).idx.length/3,0),0),targetTriangles=target.parts.reduce((n,q)=>n+q.idx.length/3,0);
   // Conservative accounting allowance, not a measurement of JS heap.
   const estimate=signature.length*2+2048*(sourceTriangles+targetTriangles)+65536;
   if(estimate>s.maxBytes){s.bypasses++;return null}
   s.signature=signature;s.estimatedBytes=estimate;s.prepared={trees:new Map(),targetTris:target.parts.map(tris),treeTriangles:0,sourceDegenerate:0,treeBuilds:0,workspaceState:s};s.targetBuilds++;
  }
  return s.prepared
 }
 function bake(source,target,input,texture,width,height,capture=false,band=null,basisConfig=null,crop=null,workspace=null){
  const p=band?.prepared?.plan||plan(source,target,input);assert(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=(band||crop?2048:1024)&&height<=(band||crop?2048:1024),'output budget');assert(texture&&Number.isInteger(texture.width)&&Number.isInteger(texture.height)&&texture.width>0&&texture.height>0&&texture.width<=4096&&texture.height<=4096&&texture.data instanceof Uint8Array&&texture.data.length===texture.width*texture.height*4,'texture');
  assert(!capture||band||crop||width<=1024&&height<=1024,'correspondence budget');
  assert(!crop||(capture&&!band&&[crop.x,crop.y,crop.width,crop.height].every(Number.isInteger)&&crop.x>=0&&crop.y>=0&&crop.width>0&&crop.height>0&&crop.x+crop.width<=width&&crop.y+crop.height<=height&&crop.width*crop.height<=262144),'crop dimensions');
  const left=crop?.x??0,right=crop?crop.x+crop.width:width,localWidth=right-left,first=crop?.y??(band?band.first:0),end=crop?crop.y+crop.height:band?band.end:height;assert(Number.isInteger(first)&&Number.isInteger(end)&&first>=0&&end<=height&&first<end&&(!band||(capture&&end-first<=128&&width*(end-first)<=262144)),'band dimensions');
  assert(workspace===null||crop&&capture&&!band,'crop workspace scope');
  const prepared=band?.prepared||(workspace===null?null:prepareCropSpatial(workspace,source,target,p,basisConfig));
  const size=localWidth*(end-first),scratch=band?.prepared?.scratch;const alloc=(k,Type,n)=>{if(!scratch)return new Type(n);let a=scratch[k];if(!a){a=scratch[k]=new Type(band.prepared.capacity*(n/size));band.prepared.allocations++;}assert(a instanceof Type&&a.length>=n,'scratch capacity');const v=a.subarray(0,n);v.fill(0);return v};const pixels=alloc('pixels',Uint8Array,size*4),coverage=alloc('coverage',Uint8Array,size),confidence=alloc('confidence',Uint8Array,size),status=alloc('status',Uint8Array,size),occupied=alloc('occupied',Uint8Array,size);
  // status 0 empty, 1 accepted, 2 distance, 3 normal, 4 ambiguous, 5 UV out, 6 excluded, 7 overlap, 8 unmatched.
  let treeTriangles=prepared?.treeTriangles||0;const correspondence=capture?{uv:alloc('uv',Float32Array,size*2),basis:alloc('basis',Float32Array,size*9),basisValid:alloc('basisValid',Uint8Array,size),part:alloc('part',Int32Array,size)}:null;
  const provenance=!!(capture&&basisConfig?.provenance);if(provenance){assert(!band&&size<=262144,'provenance budget');for(const k of ['sourcePart','sourceTriangle','targetTriangle'])correspondence[k]=new Int32Array(size).fill(-1)}
  const chartLabels=basisConfig?.chartLabels;let chartRepresentative=null;
  if(chartLabels){assert(provenance,'chart labels require provenance');for(const [model,labels] of [[source,chartLabels.source],[target,chartLabels.target]]){assert(Array.isArray(labels)&&labels.length===model.parts.length,'chart label parts');const seen=new Map();for(const [i,p] of model.parts.entries()){const a=labels[i];assert(a instanceof Int32Array&&a.length===p.idx.length/3,'chart label triangles');for(const v of a){assert(v>=-1&&v<250000,'chart label range');if(v>=0){assert(!seen.has(v)||seen.get(v)===i,'chart label part identity');seen.set(v,i)}}}}for(const k of ['sourceChart','targetChart'])correspondence[k]=new Int32Array(size).fill(-1);chartRepresentative=new Int32Array(size).fill(-1)}
  // Only an actual common position+UV edge, with opposite UV interiors,
  // can reconcile a repeated target raster write. Interior overlap is not a seam.
  function sharedChartEdge(p,a,b,uv){if(a===b)return true;const tri=i=>p.idx.slice(3*i,3*i+3).map(j=>({key:JSON.stringify([...p.pos.slice(3*j,3*j+3),...p.uv.slice(2*j,2*j+2)]),uv:p.uv.slice(2*j,2*j+2)}));const A=tri(a),B=tri(b),common=A.filter(x=>B.some(y=>x.key===y.key));if(common.length!==2)return false;const x=common[0].uv,y=common[1].uv,za=A.find(v=>!common.some(c=>c.key===v.key)),zb=B.find(v=>!common.some(c=>c.key===v.key));if(!za||!zb)return false;const da=area(x,y,za.uv),db=area(x,y,zb.uv),d=area(x,y,uv);return da*db<0&&Math.abs(d)<=1e-9*Math.min(Math.abs(da),Math.abs(db))+1e-15&&uv.every((v,k)=>v>=Math.min(x[k],y[k])-1e-9&&v<=Math.max(x[k],y[k])+1e-9)}
  const sourceIndices=provenance?new Map(source.parts.map((p,i)=>[p.id,i])):null;
  const codes={distance:2,normal:3,ambiguous:4,uv:5},trees=prepared?.trees||new Map(),by=band?.prepared?.by||new Map(source.parts.map(x=>[x.id,x])),mapping=band?.prepared?.mapping||new Map(p.pairs.map(x=>[x.targetPart,x])),regions=band?.prepared?.regions||{entries:new Map(),refs:0,probes:0},budget={visits:0,tests:0,pruned:0,queries:0,cachedQueries:0,fallbacks:0,regionBuilds:0,regionRefusals:0,regionQueries:0,emptyRegionQueries:0,prefilterVisits:0,boundsChecks:0,maxBounds:band?.maxBounds??96000000,maxVisits:band?.maxVisits??12000000,maxTests:band?.maxTests??20000000};let work=0,sourceDegenerate=prepared?.sourceDegenerate||0,targetDegenerate=0,exactIdentityPairs=0;const exactPairs=band?.prepared?.exactPairs||new Map();
  function raster(t,fn){const q=t.uv,da=area(...q);if(Math.abs(da)<1e-12){targetDegenerate++;return}const loX=Math.max(left,Math.ceil(Math.min(...q.map(v=>v[0]))*width-.5)),hiX=Math.min(right-1,Math.floor(Math.max(...q.map(v=>v[0]))*width-.5)),loY=Math.max(first,Math.ceil(Math.min(...q.map(v=>v[1]))*height-.5)),hiY=Math.min(end-1,Math.floor(Math.max(...q.map(v=>v[1]))*height-.5));work+=Math.max(0,hiX-loX+1)*Math.max(0,hiY-loY+1);assert(work<=(band?.maxWork??12000000),'raster budget');
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){const uv=[(x+.5)/width,(y+.5)/height],a=area(uv,q[1],q[2])/da,b=area(q[0],uv,q[2])/da,w=[a,b,1-a-b];if(Math.min(...w)>=-1e-9)fn((y-first)*localWidth+x-left,uv,w)}}
  for(const [partIndex,tp] of target.parts.entries()){const e=mapping.get(tp.id),tt=prepared?.targetTris[partIndex]||tris(tp);targetDegenerate+=tt.degenerate;let tree=null;if(e){const ids=e.sourceParts||[e.sourcePart],key=JSON.stringify(ids);if(!trees.has(key)){const all=[];let vertexOffset=0,triangleOffset=0;for(const id of ids){const p=by.get(id),s=tris(p);sourceDegenerate+=s.degenerate;for(const t of s.out){if(provenance){t.sourcePartIndex=sourceIndices.get(id);t.sourceTriangleIndex=t.id}t.ix=t.ix.map(i=>i+vertexOffset);t.id+=triangleOffset;all.push(t)}vertexOffset+=p.pos.length/3;triangleOffset+=p.idx.length/3}treeTriangles+=all.length;assert(treeTriangles<=500000,'group BVH budget');trees.set(key,bvh(all));if(prepared){prepared.treeTriangles=treeTriangles;prepared.sourceDegenerate=sourceDegenerate;prepared.treeBuilds++;if(prepared.workspaceState)prepared.workspaceState.treeBuilds++}}else if(prepared?.workspaceState)prepared.workspaceState.treeHits++;tree=trees.get(key)}
   if(basisConfig&&e&&!exactPairs.has(tp.id))exactPairs.set(tp.id,exactNativePair(source,target,by.get(e.sourcePart),tp,e,basisConfig));
   const exact=!!exactPairs.get(tp.id);if(exact)exactIdentityPairs++;
   const excludes=p.exclusions.filter(x=>x.targetPart===tp.id).map(x=>x.bounds);
   for(const t of tt.out)raster(t,(at,uv,w)=>{occupied[at]=1;if(status[at]===7)return;let code=0,color=null,conf=0,hitUV=null,basis=null,sp=-1,st=-1;
    if(excludes.some(b=>uv[0]>=b[0]&&uv[1]>=b[1]&&uv[0]<=b[2]&&uv[1]<=b[3]))code=6;
    else if(!e)code=8;
    else{let hit;if(exact)hit={uv,confidence:1,triangle:t,weights:w};else{const n=unit(transform(e.settings,mix(t.nrm,w),true))||unit(transform(e.settings,t.normal,true)),point=transform(e.settings,mix(t.pos,w)),region=localRegions?localRegion(t,e.settings,tree,regions,budget):null,local=region&&point.every((v,k)=>v>=region.lo[k]&&v<=region.hi[k]);if(local){budget.regionQueries++;if(!region.tree)budget.emptyRegionQueries++}hit=query(local?region.tree:tree,point,n,e.settings,budget)}if(hit.reason)code=codes[hit.reason];else{code=1;conf=Math.round(hit.confidence*255);if(capture){hitUV=hit.uv;if(provenance){sp=exact?sourceIndices.get(e.sourcePart):hit.triangle.sourcePartIndex;st=exact?t.id:hit.triangle.sourceTriangleIndex}basis=exact?(nativeFrame(t,w,basisConfig.targetColumns)?identityMatrix:null):basisConfig?nativeFrameMatrix(hit,t,w,e.settings,basisConfig):frameMatrix(hit,t,w,e.settings)}const sx=clamp(Math.floor(hit.uv[0]*texture.width),0,texture.width-1),sy=clamp(Math.floor(hit.uv[1]*texture.height),0,texture.height-1);color=texture.data.subarray((sy*texture.width+sx)*4,(sy*texture.width+sx)*4+4)}}
    if(status[at]!==0){
     const basisConflict=code===1&&capture&&(!!basis!==!!correspondence.basisValid[at]||(basis&&basis.some((v,k)=>Math.abs(v-correspondence.basis[at*9+k])>1e-3)));
     const geometryConflict=status[at]!==code||(code===1&&(color.some((v,k)=>v!==pixels[at*4+k])||(capture&&(correspondence.part[at]!==partIndex||hitUV.some((v,k)=>Math.abs(v-correspondence.uv[at*2+k])>1e-5)))));
     if(chartLabels&&(geometryConflict||basisConflict||code!==1||correspondence.sourceChart[at]<0||correspondence.targetChart[at]<0||correspondence.sourceChart[at]!==chartLabels.source[sp]?.[st]||correspondence.targetChart[at]!==chartLabels.target[partIndex]?.[t.id]||!sharedChartEdge(tp,chartRepresentative[at],t.id,uv))){correspondence.sourceChart[at]=correspondence.targetChart[at]=-1}
     if(provenance&&(geometryConflict||correspondence.sourcePart[at]!==sp||correspondence.sourceTriangle[at]!==st||correspondence.targetTriangle[at]!==t.id)){correspondence.sourcePart[at]=correspondence.sourceTriangle[at]=correspondence.targetTriangle[at]=-1}
     if(geometryConflict||(!basisConfig&&basisConflict)){status[at]=7;coverage[at]=0;confidence[at]=0;pixels.fill(0,at*4,at*4+4);if(capture){correspondence.basisValid[at]=0;correspondence.uv.fill(0,at*2,at*2+2);correspondence.basis.fill(0,at*9,at*9+9)}}
     else if(code===1){confidence[at]=Math.min(confidence[at],conf);if(basisConflict){correspondence.basisValid[at]=0;correspondence.basis.fill(0,at*9,at*9+9)}}
     return
    }
    status[at]=code;if(code===1){coverage[at]=1;confidence[at]=conf;pixels.set(color,at*4);if(capture){correspondence.uv.set(hitUV,at*2);correspondence.part[at]=partIndex;if(provenance){correspondence.sourcePart[at]=sp;correspondence.sourceTriangle[at]=st;correspondence.targetTriangle[at]=t.id}if(chartLabels){correspondence.sourceChart[at]=chartLabels.source[sp]?.[st]??-1;correspondence.targetChart[at]=chartLabels.target[partIndex]?.[t.id]??-1;chartRepresentative[at]=t.id}if(basis){correspondence.basis.set(basis,at*9);correspondence.basisValid[at]=1}}}
   })
  }
  const counts=Array(9).fill(0);let sum=0,used=0;for(let i=0;i<size;i++){counts[status[i]]++;used+=occupied[i];sum+=confidence[i]}
  return {pixels,coverage,confidence,status,occupied,...(capture?{correspondence}:{}),report:{method:'nearest-surface-BVH',partition,localRegions,...(basisConfig?{exactIdentityPairs}:{}),width,height,...(crop?{crop:{x:left,y:first,width:localWidth,height:end-first}}:{}),occupiedTexels:used,acceptedTexels:counts[1],coverageOfOccupied:used?counts[1]/used:0,meanConfidence:counts[1]?sum/(255*counts[1]):0,counts:{empty:counts[0],accepted:counts[1],distance:counts[2],normal:counts[3],ambiguous:counts[4],uv:counts[5],excluded:counts[6],overlap:counts[7],unmatched:counts[8]},sourceDegenerate,targetDegenerate,visits:budget.visits,triangleTests:budget.tests,triangleBoundsPruned:budget.pruned,queries:budget.queries,cachedQueries:budget.cachedQueries,fallbackQueries:budget.fallbacks,regionBuilds:budget.regionBuilds,regionRefusals:budget.regionRefusals,regionQueries:budget.regionQueries,emptyRegionQueries:budget.emptyRegionQueries,prefilterVisits:budget.prefilterVisits,boundsChecks:budget.boundsChecks,rasterWork:work,unmatchedTarget:target.parts.filter(x=>!mapping.has(x.id)).map(x=>x.id),warnings:['confidence is a geometric heuristic, not visual quality','nearest RGBA only; no normal-map tangent conversion, seam padding or decal/layer bake','overlapping differing results cleared']}}
 }
 function history(source,target,initial){let current=plan(source,target,initial),past=[],future=[];const clone=x=>JSON.parse(JSON.stringify(x));return {get:()=>clone(current),commit(v){const next=plan(source,target,v);if(JSON.stringify(next)===JSON.stringify(current))return false;past.push(current);if(past.length>32)past.shift();current=next;future=[];return true},undo(){if(!past.length)return false;future.push(current);current=past.pop();return true},redo(){if(!future.length)return false;past.push(current);current=future.pop();return true},state:()=>({undo:past.length,redo:future.length})}}
 function correspondence(source,target,input,width,height,basisConfig=null){return bake(source,target,input,{width:1,height:1,data:new Uint8Array([255,255,255,255])},width,height,true,null,basisOptions(basisConfig))}
 function correspondenceCrop(source,target,input,width,height,crop,basisConfig=null,workspace=null){assert(crop&&typeof crop==='object','crop required');return bake(source,target,input,{width:1,height:1,data:new Uint8Array([255,255,255,255])},width,height,true,null,basisOptions(basisConfig),crop,workspace)}
 function correspondenceBand(source,target,input,width,height,first,end,limits){assert(limits&&Number.isInteger(limits.maxVisits)&&limits.maxVisits>=0&&limits.maxVisits<=12000000&&Number.isInteger(limits.maxTests)&&limits.maxTests>=0&&limits.maxTests<=20000000&&Number.isInteger(limits.maxWork)&&limits.maxWork>=0&&limits.maxWork<=12000000,'band work limits');return bake(source,target,input,{width:1,height:1,data:new Uint8Array([255,255,255,255])},width,height,true,{first,end,...limits})}
 // One synchronous job owns the workspace. Returned band views are borrowed
 // until the next read; consumers must copy them before advancing.
 function prepareBands(source,target,input,width,height,rows=128,basisConfig=null){
  basisConfig=basisOptions(basisConfig);
  assert(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=2048&&height<=2048&&Number.isInteger(rows)&&rows>=1&&rows<=128,'band dimensions');
  const p=plan(source,target,input),prepared={plan:p,capacity:width*Math.min(rows,height),scratch:Object.create(null),allocations:0,trees:new Map(),by:new Map(source.parts.map(x=>[x.id,x])),mapping:new Map(p.pairs.map(x=>[x.targetPart,x])),targetTris:target.parts.map(tris),exactPairs:new Map(),regions:{entries:new Map(),refs:0,probes:0},treeTriangles:0,sourceDegenerate:0,treeBuilds:0};
  const limits={maxVisits:12000000,maxTests:20000000,maxWork:12000000,maxBounds:96000000};let next=0,closed=false;
  return {read(){assert(!closed&&next<height,'band session finished');const first=next,end=Math.min(height,first+rows);try{const result=bake(source,target,p,{width:1,height:1,data:new Uint8Array([255,255,255,255])},width,height,true,{first,end,...limits,prepared},basisConfig);limits.maxVisits-=result.report.visits;limits.maxTests-=result.report.triangleTests;limits.maxWork-=result.report.rasterWork;limits.maxBounds-=result.report.boundsChecks;next=end;return result}catch(e){closed=true;throw e}},stats(){return {treeBuilds:prepared.treeBuilds,scratchAllocations:prepared.allocations,scratchBytes:Object.values(prepared.scratch).reduce((n,a)=>n+a.byteLength,0),nextRow:next,regionEntries:prepared.regions.entries.size,regionReferences:prepared.regions.refs,regionProbes:prepared.regions.probes}},close(){closed=true;prepared.trees.clear();prepared.by.clear();prepared.mapping.clear();prepared.exactPairs.clear();prepared.targetTris.length=0;prepared.regions.entries.clear();prepared.regions.refs=0;prepared.scratch=Object.create(null)}}
 }
 return {defaults,plan,parse,bake,history,correspondence,correspondenceCrop,correspondenceBand,prepareBands,createCropWorkspace,cropWorkspaceStats,clearCropWorkspace,fitAnchors,nativeFrame,create:createReprojection104};
}
const Reprojection104=createReprojection104();
if(typeof module!=='undefined')module.exports=Reprojection104;
