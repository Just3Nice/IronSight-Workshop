'use strict';
const {previewChartMaterials}=require('./confirmed-chart-material-preview.cjs');
function previewAdaptiveTilePbr({source,target,plan,channels,size,selection,sharedAtlas=null,reliefMode='strict',geometryCache=null}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(['strict','corrected-preview'].includes(reliefMode),'adaptive PBR relief mode');
 const kinds=['baseColor','workshopNormal','height','roughness','metallic','ao'];
 check(Number.isInteger(size)&&size>=16&&size<=2048&&selection?.length===1,'adaptive PBR dimensions/selection');
 check(Array.isArray(channels)&&channels.length===6&&kinds.every(k=>channels.filter(c=>c.kind===k).length===1),'adaptive PBR requires six explicit channels');
 const local=previewChartMaterials(source,target,plan,channels,size,selection,'bilinear',true,false,sharedAtlas,true,reliefMode==='corrected-preview',reliefMode==='corrected-preview',null,geometryCache),r=local.relief,tile=local.tile,{width:w,height:h}=tile.crop,n=w*h;
 const estimatedBytes=local.report.estimatedBytes+n*24;
 check(estimatedBytes<=128*1048576,'adaptive PBR buffer budget');
 const report={estimatedBytes,globalGrid:size,tilePixels:n,allocationRatio:tile.allocationRatio,complete:0,supportPixels:0,pbrComparable:0,reliefMode,reliefSelection:r.report.reliefSelection??{selected:'strict'},automaticApplication:false,warning:'Explicit preview only; rectangular crop, global UV derivatives; no writeback or native export.'};
 const refuse=reason=>({width:w,height:h,columns:1,tile,reason,report,material:local.report,relief:r.report});
 if(r.reason||!r.packed)return refuse(r.reason||'local Height16 unavailable');
 const by=new Map(local.outputs.map(o=>[o.kind,o])),color=by.get('baseColor'),normal=by.get('workshopNormal'),height=by.get('height'),rough=by.get('roughness'),metal=by.get('metallic'),ao=by.get('ao'),packed=r.packed.data,complete=new Uint8Array(n),support=new Uint8Array(n),centers=new Uint8Array(n);
 for(let i=0;i<n;i++)if(packed[i*4+3]===255&&color.data[i*4+3]===255&&local.outputs.every(o=>o.coverage[i]===1)){complete[i]=1;report.complete++}
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!r.mask[i])continue;const stencil=[i,i-1,i+1,i-w,i+w];if(!stencil.every(j=>complete[j]))continue;centers[i]=1;report.pbrComparable++;for(const j of stencil)support[j]=1}
 if(!report.pbrComparable)return refuse('no complete local PBR stencils');
 const rgba=new Uint8Array(n*4),atlas=new Uint8Array(n*8),sidecar=new Uint8Array(n*4);
 for(let i=0;i<n;i++){if(!support[i])continue;report.supportPixels++;const j=i*4,a=(Math.floor(i/w)*2*w+i%w)*4,b=a+w*4;
  rgba.set(color.data.subarray(j,j+4),j);atlas.set([rough.data[j],metal.data[j],ao.data[j],255],a);atlas.set([normal.data[j],normal.data[j+1],normal.data[j+2],height.data[j]],b);
  sidecar.set(packed.subarray(j,j+4),j);sidecar[j+2]=centers[i]?255:0;
 }
 return {width:w,height:h,columns:1,tile,reason:null,report,material:local.report,relief:r.report,rgba,pbr:{atlas,sidecar,pixels:report.pbrComparable},support};
}
module.exports={previewAdaptiveTilePbr};
