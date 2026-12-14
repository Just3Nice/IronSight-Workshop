'use strict';
// Assemble exactly matching channel samples on the same chart lattice.
// A single rectangular payload keeps shader derivatives continuous at core seams.
const kinds=['baseColor','height','workshopNormal','roughness','metallic','ao'];
function createSegmentMaterialCollector(segmentation){
 const b=segmentation.bounds,w=b.width,h=b.height,n=w*h;
 const seen=new Uint8Array(n),complete=new Uint8Array(n),color=new Uint8Array(n*4),atlas=new Uint8Array(n*8);
 const report={comparedPixels:0,conflicts:0,completePixels:0,automaticApplication:false};
 function capture(t,outputs){
  if(!Array.isArray(outputs)||outputs.length!==6||!kinds.every(k=>outputs.filter(o=>o.kind===k).length===1))throw Error('six segmented PBR channels');
  const q=t.crop,sw=q.width,sh=q.height,m=sw*sh,by=new Map(outputs.map(o=>[o.kind,o]));
  for(const o of outputs)if(o.width!==sw||o.height!==sh||!(o.data instanceof Uint8Array)||o.data.length!==4*m||!(o.coverage instanceof Uint8Array)||o.coverage.length!==m)throw Error('segmented material buffers');
  const c=by.get('baseColor'),r=by.get('roughness'),metal=by.get('metallic'),ao=by.get('ao'),normal=by.get('workshopNormal'),height=by.get('height');
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
   const i=y*sw+x,j=(q.y-b.y+y)*w+q.x-b.x+x,a=i*4,d=j*4,k=(Math.floor(j/w)*2*w+j%w)*4,l=k+w*4;
   if(j<0||j>=n)throw Error('segmented material bounds');
   const status=outputs.every(o=>o.coverage[i]===1)&&c.data[a+3]===255?1:0;
   const rgb=status?c.data.subarray(a,a+4):[0,0,0,0],rm=status?[r.data[a],metal.data[a],ao.data[a],255]:[0,0,0,0],nh=status?[normal.data[a],normal.data[a+1],normal.data[a+2],height.data[a]]:[0,0,0,0];
   if(seen[j]){
    report.comparedPixels++;
    if(complete[j]!==status||rgb.some((v,z)=>v!==color[d+z])||rm.some((v,z)=>v!==atlas[k+z])||nh.some((v,z)=>v!==atlas[l+z]))report.conflicts++;
   }else{seen[j]=1;complete[j]=status;report.completePixels+=status;color.set(rgb,d);atlas.set(rm,k);atlas.set(nh,l)}
  }
 }
 function compose(packed,mask){
  const refuse=reason=>({reason,report,rgba:null,pbr:null,support:null});
  if(report.conflicts)return refuse('segmented material overlap disagreement');
  if(seen.some(v=>!v))return refuse('incomplete segmented material');
  if(packed.width!==w||packed.height!==h||packed.data.length!==4*n||mask.length!==n)throw Error('segmented relief dimensions');
  const hybrid=packed.encoding==='height16-24-hybrid-preview-v1',support=new Uint8Array(n),centers=new Uint8Array(n);let count=0,seamCenters=0,supportPixels=0,high24Centers=0,high24Support=0;
  const covered=j=>packed.data[4*j+3]===255||(hybrid&&packed.data[4*j+3]===128);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x;if(!mask[i])continue;
   const stencil=[i,i-1,i+1,i-w,i+w];if(!stencil.every(j=>complete[j]&&covered(j)))continue;
   if(hybrid&&!stencil.every(j=>packed.data[4*j+3]===packed.data[4*i+3]))return refuse('hybrid stencil crosses precision component');
   centers[i]=1;count++;if(packed.data[4*i+3]===128)high24Centers++;if(x%segmentation.coreSize===0||(x+1)%segmentation.coreSize===0||y%segmentation.coreSize===0||(y+1)%segmentation.coreSize===0)seamCenters++;
   for(const j of stencil)support[j]=1;
  }
  if(!count)return refuse('no complete segmented PBR stencils');
  const sidecar=new Uint8Array(4*n);
  for(let i=0;i<n;i++){
   const j=i*4,a=(Math.floor(i/w)*2*w+i%w)*4,d=a+w*4;
   if(!support[i]){color.fill(0,j,j+4);atlas.fill(0,a,a+4);atlas.fill(0,d,d+4);continue}
   supportPixels++;sidecar.set(packed.data.subarray(j,j+4),j);if(hybrid&&sidecar[j+3]===128){high24Support++;sidecar[j+3]=centers[i]?129:128}else sidecar[j+2]=centers[i]?255:0;
  }
  Object.assign(report,{pbrComparable:count,seamCenters,supportPixels,high24Centers,high24Support});
  return {reason:null,report,rgba:color,pbr:{atlas,sidecar,pixels:count,...(hybrid?{encoding:packed.encoding}:{})},support};
 }
 return {capture,compose,report};
}
module.exports={createSegmentMaterialCollector};
