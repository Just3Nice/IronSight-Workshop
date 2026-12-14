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
 // Capture one explicitly selected native raster layer, never the composite.
 // Active masks require an independently verified renderer and are rejected.
 function selectedRaster(surface){
  check(surface&&Array.isArray(surface.layers)&&Number.isInteger(surface.selected)&&surface.selected>=0&&surface.selected<surface.layers.length,'Select an existing raster layer');
  const l=surface.layers[surface.selected],c=l?.canvas;check(c&&Number.isInteger(c.width)&&c.width===c.height&&c.width>0&&c.width<=4096,'Unsupported source raster dimensions');
  check(l.visible===true&&Number.isFinite(l.opacity)&&l.opacity>0&&l.opacity<=100,'Selected source layer must be visible with positive opacity');
  check(!l.mask||l.bypass===true,'Active layer mask unsupported; use composed color or bypass the mask explicitly');
  return {canvas:c,meta:{name:String(l.name||'Layer').slice(0,96),opacity:l.opacity,maskBypassed:!!l.mask&&l.bypass===true,sourceSize:c.width,selectedIndex:surface.selected}}
 }
 function bundle(source,target){check(source?.model&&target?.model&&source.texture,'capture both models');const t=source.texture;check(Number.isInteger(t.width)&&Number.isInteger(t.height)&&t.width>0&&t.height>0&&t.width<=512&&t.height<=512&&typeof t.base64==='string'&&t.base64.length===4*Math.ceil(t.width*t.height*4/3),'source texture');const b={source:source.model,target:target.model,texture:t,meta:{source:source.meta,target:target.meta,textureMode:source.textureMode||'original',...(source.textureMode==='layer'?{sourceLayer:source.layerMeta}:{}),warnings:['Color atlas only; selected layer is a flattened raster snapshot, not an editable source stack','Two-column native apply requires exact identical accepted RGBA overlays; otherwise export PNG','Independent bounds normalization; unknown roles; explicit review','Local game-derived data: do not redistribute']}};const json=JSON.stringify(b);check(json.length<=LIMIT,'bundle size');return json}
 // Native Paint stores one repeated square texture. Two columns can be
 // represented only when their complete accepted RGBA overlays are identical.
 // Coverage holes and padding are transparent; never infer missing pixels.
 function layerPayload(p,target){
  const columns=target?.meta?.uvColumns;
  check(columns===1||columns===2,'Unsupported native UV columns');
  check(p?.targetId===target.model.id&&p.kind==='baseColor','Wrong target or channel');
  const {width:w,height:h,data,coverage}=p;check(Number.isInteger(h)&&h>=1&&h<=1024&&w===h*columns,'Native layer resolution must match UV columns, at most 1024 per column');
  const n=w*h;check(data instanceof Uint8Array&&data.length===n*4&&coverage instanceof Uint8Array&&coverage.length===n,'Invalid layer buffers');
  for(const v of coverage)check(v===0||v===1,'Invalid coverage');
  const pixels=new Uint8ClampedArray(h*h*4);let accepted=0,visible=0,conflicts=0;
  for(let y=0;y<h;y++)for(let x=0;x<h;x++){
   const a=y*w+x,b=a+h,j=(y*h+x)*4,va=coverage[a]===1&&data[a*4+3]!==0,vb=columns===2&&coverage[b]===1&&data[b*4+3]!==0;
   accepted+=coverage[a]+(columns===2?coverage[b]:0);
   if(columns===2&&(va!==vb||(va&&[0,1,2,3].some(k=>data[a*4+k]!==data[b*4+k])))){conflicts++;continue}
   if(va){visible++;pixels.set(data.subarray(a*4,a*4+4),j)}
  }
  check(conflicts===0,'Shared UV conflict: '+conflicts+' texels differ between columns; export PNG instead');
  check(visible>0,'No visible accepted pixels');return {width:h,height:h,pixels,accepted,visible,columns,targetId:p.targetId}
 }
 return {model,bundle,layerPayload,selectedRaster}
}
const TransferSnapshot104=createTransferSnapshot104();
if(typeof module!=='undefined')module.exports=TransferSnapshot104;
