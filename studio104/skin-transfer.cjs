'use strict';
// Stage 6.1/6.2: conservative transfer for virtual skin meshes.
// Adapter contract: object-space positions, normals, normalized [0,1] UVs, explicit stable part IDs.
function createSkinTransfer104(){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const id=v=>{check(typeof v==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(v),'invalid ID');return v};
 const copy=v=>JSON.parse(JSON.stringify(v));
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const roles=new Set(['main','accent','detail','extra','unknown']);
 function part(p){
  check(p&&typeof p==='object','invalid part');id(p.id);check(roles.has(p.role),'invalid role');
  const {pos,nrm,uv,idx,pid}=p,n=pos?.length/3;
  check(Array.isArray(pos)&&Number.isInteger(n)&&n>0&&n<=65536&&pos.every(Number.isFinite),'invalid positions');
  check(Array.isArray(nrm)&&nrm.length===pos.length&&nrm.every(Number.isFinite),'invalid normals');
  check(Array.isArray(uv)&&uv.length===n*2&&uv.every(x=>Number.isFinite(x)&&x>=0&&x<=1),'UV outside supported atlas');
  check(Array.isArray(idx)&&idx.length>0&&idx.length%3===0&&idx.every(x=>Number.isInteger(x)&&x>=0&&x<n),'invalid topology');
  check(Array.isArray(pid)&&pid.length===n&&pid.every(x=>Number.isInteger(x)&&x>=0&&x<=255),'invalid piece IDs');
  return p;
 }
 function mesh(m){check(m&&typeof m==='object','invalid model');id(m.id);check(Array.isArray(m.parts)&&m.parts.length>0&&m.parts.length<=512,'part limit');const seen=new Set();let vertices=0,triangles=0;for(const p of m.parts){part(p);check(!seen.has(p.id),'duplicate part');seen.add(p.id);vertices+=p.pos.length/3;triangles+=p.idx.length/3}check(vertices<=1000000&&triangles<=1000000,'mesh budget');return m}
 function differences(a,b){const out=[];if(a.role!==b.role)out.push('role');for(const k of ['pos','nrm','uv','idx','pid'])if(!equal(a[k],b[k]))out.push(k);return out}
 function direct(source,target){
  mesh(source);mesh(target);const by=new Map(target.parts.map(p=>[p.id,p])),issues=[];
  for(const p of source.parts){const q=by.get(p.id);if(!q)issues.push({id:p.id,reason:'missing target part'});else for(const field of differences(p,q))issues.push({id:p.id,reason:field})}
  const sourceIds=new Set(source.parts.map(p=>p.id));for(const q of target.parts)if(!sourceIds.has(q.id))issues.push({id:q.id,reason:'unmatched target part'});
  return {compatible:issues.length===0,issues,sourceId:source.id,targetId:target.id}
 }
 function transferDirect(source,target,skin){const report=direct(source,target);check(report.compatible,'direct transfer refused: '+JSON.stringify(report.issues));check(skin&&skin.assetId===source.id&&skin.format==='transfer-skin-v1'&&Array.isArray(skin.layers)&&skin.layers.length<=128,'invalid skin');const ids=new Set(source.parts.map(p=>p.id));for(const l of skin.layers){check(l&&ids.has(l.partId)&&typeof l.textureId==='string','invalid layer');id(l.textureId)}return {skin:{...copy(skin),assetId:target.id},provenance:{...report,method:'exact-channel-match'}}}
 // Semantic suggestions use only an explicitly assigned role. A role is broad, not an automatic match.
 function suggest(source,target){mesh(source);mesh(target);return target.parts.map(t=>{const candidates=source.parts.filter(s=>t.role!=='unknown'&&s.role===t.role).map(s=>({sourceId:s.id,topologyCandidate:s.pos.length===t.pos.length&&equal(s.idx,t.idx)}));return {targetId:t.id,role:t.role,candidates,status:candidates.length===1?'review-required':candidates.length?'ambiguous':'unmatched'}})}
 // Manual correspondence is a bijection of target vertex -> source vertex. Verify all indexed
 // triangles in the given order (cyclic permutation accepted, reversed winding rejected).
 function sameTriangle(a,b){return [0,1,2].some(k=>a.every((v,i)=>v===b[(i+k)%3]))}
 function mapping(source,target,entries){
  mesh(source);mesh(target);check(Array.isArray(entries)&&entries.length<=512,'mapping limit');
  const sm=new Map(source.parts.map(p=>[p.id,p])),tm=new Map(target.parts.map(p=>[p.id,p])),usedS=new Set(),usedT=new Set(),pairs=[];
  for(const e of entries){check(e&&e.confirmed===true&&typeof e.evidence==='string'&&e.evidence.trim().length>0&&e.evidence.length<=512,'manual confirmation required');
   const s=sm.get(e.sourceId),t=tm.get(e.targetId);check(s&&t&&!usedS.has(s.id)&&!usedT.has(t.id),'invalid or duplicate mapping');
   check(s.role!=='unknown'&&s.role===t.role,'semantic role mismatch');
   const n=t.pos.length/3,v=e.targetToSource;check(n===s.pos.length/3&&Array.isArray(v)&&v.length===n&&v.every(x=>Number.isInteger(x)&&x>=0&&x<n)&&new Set(v).size===n,'not a vertex bijection');
   check(s.idx.length===t.idx.length,'different triangle count');
   for(let i=0;i<t.idx.length;i+=3)check(sameTriangle(t.idx.slice(i,i+3).map(x=>v[x]),s.idx.slice(i,i+3)),'unverified triangle correspondence');
   usedS.add(s.id);usedT.add(t.id);pairs.push({source:s,target:t,vertexMap:v.slice(),evidence:e.evidence})
  }
  return {pairs,unmatchedSource:source.parts.filter(p=>!usedS.has(p.id)).map(p=>p.id),unmatchedTarget:target.parts.filter(p=>!usedT.has(p.id)).map(p=>p.id)}
 }
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const point=(p,i)=>p.uv.slice(i*2,i*2+2);
 function bake(source,target,entries,texture,width,height){
  check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=1024&&height<=1024,'output budget');
  check(texture&&Number.isInteger(texture.width)&&Number.isInteger(texture.height)&&texture.width>0&&texture.height>0&&texture.width<=4096&&texture.height<=4096&&texture.data instanceof Uint8Array&&texture.data.length===4*texture.width*texture.height,'invalid RGBA texture');
  const plan=mapping(source,target,entries),pixels=new Uint8Array(width*height*4),coverage=new Uint8Array(width*height),conflicts=new Uint8Array(width*height);
  const quality=[];let work=0,degenerate=0,overlaps=0,filled=0;
  for(const {source:s,target:t,vertexMap,evidence} of plan.pairs){
   let minRatio=Infinity,maxRatio=0,mirrored=0,valid=0,skipped=0,sourceArea=0,targetArea=0;
   for(let i=0;i<t.idx.length;i+=3){
    const indices=t.idx.slice(i,i+3),q=indices.map(j=>point(t,j)),p=indices.map(j=>point(s,vertexMap[j]));
    const da=area(...q),sa=area(...p);if(Math.abs(da)<1e-10||Math.abs(sa)<1e-10){degenerate++;skipped++;continue}
    const ratio=Math.abs(da/sa);minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);mirrored+=Math.sign(da)!==Math.sign(sa)?1:0;valid++;sourceArea+=Math.abs(sa)/2;targetArea+=Math.abs(da)/2;
    const loX=Math.max(0,Math.ceil(Math.min(...q.map(v=>v[0]))*width-.5)),hiX=Math.min(width-1,Math.floor(Math.max(...q.map(v=>v[0]))*width-.5));
    const loY=Math.max(0,Math.ceil(Math.min(...q.map(v=>v[1]))*height-.5)),hiY=Math.min(height-1,Math.floor(Math.max(...q.map(v=>v[1]))*height-.5));
    work+=Math.max(0,hiX-loX+1)*Math.max(0,hiY-loY+1);check(work<=50000000,'raster work budget');
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
     const c=[(x+.5)/width,(y+.5)/height],a=area(c,q[1],q[2])/da,b=area(q[0],c,q[2])/da,d=1-a-b;if(Math.min(a,b,d)<-1e-9)continue;
     const u=a*p[0][0]+b*p[1][0]+d*p[2][0],v=a*p[0][1]+b*p[1][1]+d*p[2][1];
     const sx=Math.max(0,Math.min(texture.width-1,Math.floor(u*texture.width))),sy=Math.max(0,Math.min(texture.height-1,Math.floor(v*texture.height))),at=y*width+x,from=(sy*texture.width+sx)*4;
     if(coverage[at]){if(!conflicts[at]&&pixels.subarray(at*4,at*4+4).some((val,k)=>val!==texture.data[from+k])){conflicts[at]=1;overlaps++}continue}
     coverage[at]=1;filled++;pixels.set(texture.data.subarray(from,from+4),at*4)
    }
   }
   quality.push({sourceId:s.id,targetId:t.id,evidence,triangles:valid,degenerate:skipped,mirrored,minUVAreaRatio:valid?minRatio:null,maxUVAreaRatio:valid?maxRatio:null,sourceUVArea:sourceArea,targetUVArea:targetArea,texelDensityRatio:valid?Math.sqrt(targetArea*width*height/(sourceArea*texture.width*texture.height)):null})
  }
  // Conflicting atlas texels deliberately cleared; no guessed content.
  for(let i=0;i<conflicts.length;i++)if(conflicts[i]){pixels.fill(0,i*4,i*4+4);coverage[i]=0;filled--}
  return {pixels,coverage,conflicts,report:{method:'confirmed-topology-barycentric-nearest',sourceId:source.id,targetId:target.id,width,height,filledTexels:filled,atlasCoverage:filled/(width*height),conflictingTexels:overlaps,degenerateTriangles:degenerate,unmatchedSource:plan.unmatchedSource,unmatchedTarget:plan.unmatchedTarget,quality,warnings:['atlas occupancy is not surface coverage','no seam padding or layer conversion','normal maps require tangent-space conversion','manual correspondence is not proof of artistic match']}}
 }
 return {direct,transferDirect,suggest,mapping,bake};
}
const SkinTransfer104=createSkinTransfer104();
if(typeof module!=='undefined')module.exports=SkinTransfer104;
