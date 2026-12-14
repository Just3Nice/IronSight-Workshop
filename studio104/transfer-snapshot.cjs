'use strict';
// A read-only snapshot of the decoded renderer geometry. No inferred semantic roles.
function createTransferSnapshot104(){
 const check=(v,m)=>{if(!v)throw Error(m)},LIMIT=32*1024*1024;
 function model(id,parts,div=1024){
  check(typeof id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(id),'asset ID');check(Array.isArray(parts)&&parts.length&&parts.length<=512&&div===1024,'mesh/UV convention');
  const result=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let triangles=0,vertices=0,mixed=0,unclassified=0,columns=1;for(const p of parts){check(p.uv instanceof Uint16Array&&p.uv.length%2===0,'UV channel');for(let i=0;i<p.uv.length;i+=2){check(p.uv[i]<=2*div&&p.uv[i+1]<=div,'UV outside supported two-column atlas');if(p.uv[i]>div)columns=2}}
  for(const [mi,p] of parts.entries()){
   const {pos,nrm,uv,idx,pid}=p,n=pos?.length/3;
   check(pos instanceof Float32Array&&nrm instanceof Int8Array&&uv instanceof Uint16Array&&idx instanceof Uint16Array,'decoded geometry types');check(Number.isInteger(n)&&n>0&&n<=65536&&nrm.length===3*n&&uv.length===2*n&&idx.length>0&&idx.length%3===0&&(!pid||pid instanceof Uint8Array&&pid.length===n),'geometry channels');
   triangles+=idx.length/3;vertices+=n;check(triangles<=250000&&vertices<=500000,'snapshot geometry budget');
   for(const x of pos)check(Number.isFinite(x)&&Math.abs(x)<=1e9,'position');
   const groups=new Map();
   for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];check(Math.max(a,b,c)<n,'triangle index');let key='unclassified';if(!pid)unclassified++;else if(pid[a]===pid[b]&&pid[a]===pid[c])key='piece-'+pid[a];else{key='mixed';mixed++}
    let group=groups.get(key);if(!group){group={id:'mesh-'+mi+'-'+key,role:'unknown',pos:[],nrm:[],uv:[],idx:[],remap:new Map()};groups.set(key,group);check(result.length+groups.size<=512,'part limit')}
    for(const j of [a,b,c]){if(!group.remap.has(j)){group.remap.set(j,group.remap.size);for(let k=0;k<3;k++){const x=pos[j*3+k];group.pos.push(x);group.nrm.push(Math.max(-1,nrm[j*3+k]/127));lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)}group.uv.push(uv[j*2]/(div*columns),uv[j*2+1]/div)}group.idx.push(group.remap.get(j))}
   }for(const {remap,...g} of groups.values())result.push(g);
  }
  const span=Math.max(...hi.map((v,k)=>v-lo[k])),center=hi.map((v,k)=>(v+lo[k])/2);check(Number.isFinite(span)&&span>0,'degenerate geometry');for(const p of result)for(let i=0;i<p.pos.length;i++)p.pos[i]=(p.pos[i]-center[i%3])/span;
  return {model:{id,parts:result},meta:{uvColumns:columns,uvDivisor:div,triangles,parts:result.length,mixedPieceTriangles:mixed,unclassifiedTriangles:unclassified,normalization:{center,maxExtent:span}}}
 }
 function bundle(source,target){check(source?.model&&target?.model&&source.texture,'capture both models');const t=source.texture;check(Number.isInteger(t.width)&&Number.isInteger(t.height)&&t.width>0&&t.height>0&&t.width<=512&&t.height<=512&&typeof t.base64==='string'&&t.base64.length===4*Math.ceil(t.width*t.height*4/3),'source texture');const b={source:source.model,target:target.model,texture:t,meta:{source:source.meta,target:target.meta,textureMode:source.textureMode||'original',warnings:['Color atlas only; no separate PBR maps or editable source layers','Two-column atlas keeps repeated U domains distinct; do not directly import it as a square native texture','Independent bounds normalization; unknown roles; explicit review','Local game-derived data: do not redistribute']}};const json=JSON.stringify(b);check(json.length<=LIMIT,'bundle size');return json}
 // Only a single native square U domain can be written back losslessly.
 // Preserve source alpha, discard all rejected and padding-only pixels.
 function layerPayload(p,target){
  check(target?.meta?.uvColumns===1,'Native layer requires single-column target UVs');
  check(p?.targetId===target.model.id&&p.kind==='baseColor','Wrong target or channel');
  const {width:w,height:h,data,coverage}=p;check(Number.isInteger(w)&&w===h&&w>=1&&w<=1024,'Native layer resolution must be square, at most 1024');
  const n=w*h;check(data instanceof Uint8Array&&data.length===n*4&&coverage instanceof Uint8Array&&coverage.length===n,'Invalid layer buffers');
  const pixels=new Uint8ClampedArray(n*4);let accepted=0,visible=0;
  for(let i=0;i<n;i++){check(coverage[i]===0||coverage[i]===1,'Invalid coverage');if(!coverage[i])continue;accepted++;if(data[i*4+3]){visible++;pixels.set(data.subarray(i*4,i*4+4),i*4)}}
  check(visible>0,'No visible accepted pixels');return {width:w,height:h,pixels,accepted,visible,targetId:p.targetId}
 }
 return {model,bundle,layerPayload}
}
const TransferSnapshot104=createTransferSnapshot104();
if(typeof module!=='undefined')module.exports=TransferSnapshot104;
