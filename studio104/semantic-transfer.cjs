'use strict';
function createSemanticTransfer104(){
 const assert=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function describe(model,surface=false){assert(model&&Array.isArray(model.parts)&&model.parts.length>0&&model.parts.length<=512,'model parts');const seen=new Set();let triangles=0;
  return model.parts.map(p=>{assert(typeof p.id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(p.id)&&!seen.has(p.id),'part ID');seen.add(p.id);assert(['main','accent','detail','extra','unknown'].includes(p.role),'role');const n=p.pos?.length/3;assert(Number.isInteger(n)&&n>0&&n<=65536&&Array.isArray(p.pos)&&p.pos.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e4),'positions');assert(Array.isArray(p.idx)&&p.idx.length>0&&p.idx.length%3===0&&p.idx.every(i=>Number.isInteger(i)&&i>=0&&i<n),'indices');triangles+=p.idx.length/3;assert(triangles<=250000,'triangle budget');
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.pos.length;i++){const k=i%3;lo[k]=Math.min(lo[k],p.pos[i]);hi[k]=Math.max(hi[k],p.pos[i])}
   const extent=sub(hi,lo),center=lo.map((v,k)=>(v+hi[k])/2),size=Math.max(...extent,1e-8),shape=extent.map(v=>v/size),hist=[0,0,0];let area=0,degenerate=0;const first=[0,0,0],second=[0,0,0];for(let i=0;i<p.idx.length;i+=3){const [a,b,c]=p.idx.slice(i,i+3).map(j=>p.pos.slice(j*3,j*3+3)),v=cross(sub(b,a),sub(c,a)),l=len(v);if(l<1e-12){degenerate++;continue}area+=l/2;for(let k=0;k<3;k++){hist[k]+=Math.abs(v[k])/2;if(surface){const x=a[k]-center[k],y=b[k]-center[k],z=c[k]-center[k];first[k]+=l/2*(x+y+z)/3;second[k]+=l/2*(x*x+y*y+z*z+x*y+x*z+y*z)/6}}}
   const mean=first.map(v=>area?v/area:0);return {id:p.id,role:p.role,center,extent,size,shape,area,...(surface?{surfaceCenter:center.map((v,k)=>v+mean[k]),surfaceSpread:second.map((v,k)=>area?Math.sqrt(Math.max(0,v/area-mean[k]**2))/size:0)}:{}),normalHistogram:hist.map(v=>area?v/area:0),triangles:p.idx.length/3,degenerate}
  })
 }
 function rank(source,target,options={}){const strategy=options.strategy??'bounds';assert(['bounds','surface'].includes(strategy),'ranking strategy');const enhanced=strategy==='surface',s=describe(source,enhanced),t=describe(target,enhanced),top=options.top??5;assert(Number.isInteger(top)&&top>=1&&top<=10,'top limit');assert(s.length*t.length<=262144,'pair budget');
  function score(a,b){const known=a.role!=='unknown'&&b.role!=='unknown';if(known&&a.role!==b.role)return null;if(a.area<=1e-12||b.area<=1e-12)return null;
   const position=clamp(1-len(sub(a.center,b.center))/.65,0,1),size=Math.exp(-Math.abs(Math.log(a.size/b.size))),shape=clamp(1-len(sub(a.shape,b.shape))/Math.sqrt(3),0,1),normals=clamp(1-len(sub(a.normalHistogram,b.normalHistogram))/Math.sqrt(3),0,1),area=Math.exp(-Math.abs(Math.log(a.area/b.area))/2);
   const baseline=.36*position+.20*size+.18*shape+.14*normals+.12*area;const centroid=enhanced?clamp(1-len(sub(a.surfaceCenter,b.surfaceCenter))/.65,0,1):0,spread=enhanced?clamp(1-len(sub(a.surfaceSpread,b.surfaceSpread))/.5,0,1):0,total=enhanced?.60*baseline+.25*centroid+.15*spread:baseline;
   return {sourcePart:a.id,score:total,features:{position,size,shape,normals,area,...(enhanced?{centroid,spread}:{})},roleEvidence:known?'same-explicit-role':'unknown-role',suggestedScale:clamp(a.size/b.size,.01,100),suggestedTranslation:a.center.map((v,k)=>v-b.center[k]*clamp(a.size/b.size,.01,100))}
  }
  const reverse=new Map();const results=t.map(b=>{const all=s.map(a=>score(a,b)).filter(Boolean).sort((a,b)=>b.score-a.score||a.sourcePart.localeCompare(b.sourcePart));if(enhanced)for(const c of all){const prev=reverse.get(c.sourcePart);if(!prev||c.score>prev.score+1e-12)reverse.set(c.sourcePart,{score:c.score,ids:[b.id]});else if(Math.abs(c.score-prev.score)<=1e-12)prev.ids.push(b.id)}const best=all[0],gap=best?best.score-(all[1]?.score??0):0;
   return {targetPart:b.id,targetRole:b.role,status:!best||best.score<.45?'unmatched':gap<.08?'ambiguous':'review-required',gap,candidates:all.slice(0,top)}
  });
  // Multiple target groups can legitimately use the same source. Flag, never enforce a fabricated one-to-one mapping.
  const owners=new Map();for(const r of results)if(r.status!=='unmatched'){const k=r.candidates[0].sourcePart;owners.set(k,(owners.get(k)||0)+1)}
  for(const r of results){r.sharedTopCandidate=r.status!=='unmatched'&&owners.get(r.candidates[0].sourcePart)>1;if(r.sharedTopCandidate&&r.status==='review-required')r.status='ambiguous'}
  if(enhanced)for(const r of results){for(const c of r.candidates){const v=reverse.get(c.sourcePart);c.reciprocalUnique=!!v&&v.ids.length===1&&v.ids[0]===r.targetPart}if(r.status==='review-required'&&!r.candidates[0]?.reciprocalUnique)r.status='ambiguous'}
  return {method:enhanced?'surface-moment-ranking-v2':'geometry-descriptor-ranking-v1',sourceId:source.id,targetId:target.id,results,warnings:['scores are heuristic, not semantic labels or probabilities','no mapping is confirmed automatically','relative coordinates require comparable object frames','many-to-one detail grouping not implemented']}
 }
 return {describe,rank}
}
const SemanticTransfer104=createSemanticTransfer104();
if(typeof module!=='undefined')module.exports=SemanticTransfer104;
