'use strict';
// Opaque single-layer experimental PBR. Baseline is supplied explicitly at
// target resolution; no native material mutation, alpha compositing or export.
const {previewChartMaterials}=require('./confirmed-chart-material-preview.cjs'),{composeReviewMaterial}=require('./height16-review-material.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function previewLocalChartPbr({source,target,plan,channels,size,selection,baseline,sharedAtlas=null}){
 check(Number.isInteger(size)&&size>=3&&size<=512,'local PBR dimensions');const n=size*size;
 check(baseline?.width===size&&baseline.height===size&&baseline.rgba instanceof Uint8Array&&baseline.rgba.length===4*n&&baseline.atlas instanceof Uint8Array&&baseline.atlas.length===8*n,'explicit target baseline buffers');
 const kinds=['baseColor','workshopNormal','height','roughness','metallic','ao'];
 check(Array.isArray(channels)&&channels.length===kinds.length&&kinds.every(k=>channels.filter(c=>c.kind===k).length===1),'local PBR requires exactly six explicit channels');
 const estimate=32*1048576+n*(96+12*channels.length+112+48)+channels.reduce((s,c)=>s+(c.data?.byteLength??0),0);
 check(estimate<=128*1048576,'local PBR buffer budget');
 const local=previewChartMaterials(source,target,plan,channels,size,selection,'bilinear',true,false,sharedAtlas),r=local.relief;
 const report={estimatedBytes:estimate,eligible:local.report.eligible,materialOverlap:r.report.materialOverlap,reliefComparable:r.report.comparable,complete:0,supportPixels:0,pbrComparable:0,automaticApplication:false,warning:'Opaque local PBR preview only. Baseline color and atlas bytes retained outside stencil support. Existing shader renders baseline color without PBR lighting outside the diagnostic mask.'};
 const refuse=reason=>({width:size,height:size,columns:1,reason,report,material:local.report,relief:r.report});
 if(r.reason||!r.packed)return refuse(r.reason||'local Height16 unavailable');
 const byKind=new Map(local.outputs.map(o=>[o.kind,o])),color=byKind.get('baseColor'),normal=byKind.get('workshopNormal'),height=byKind.get('height'),rough=byKind.get('roughness'),metal=byKind.get('metallic'),ao=byKind.get('ao'),complete=new Uint8Array(n),support=new Uint8Array(n),centers=new Uint8Array(n),packed=r.packed.data;
 for(let i=0;i<n;i++)if(packed[i*4+3]===255&&color.data[i*4+3]===255&&local.outputs.every(o=>o.coverage[i]===1)){complete[i]=1;report.complete++}
 // Only replace the union of complete, independently validated central stencils.
 // All five material texels must be valid. The existing shader uses the four
 // neighbors for Height; merely masking its center would be unsafe.
 for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const i=y*size+x;if(!r.mask[i])continue;const stencil=[i,i-1,i+1,i-size,i+size];if(!stencil.every(j=>complete[j]))continue;centers[i]=1;report.pbrComparable++;for(const j of stencil)support[j]=1}
 if(!report.pbrComparable)return refuse('no complete local PBR stencils');
 const composed=composeReviewMaterial(size,size,[{visible:true,opacity:100,canvas:color.data,mat:{enabled:true,clip:true,levels:[100,100,100,100,100],maps:{Roughness:rough.data,Metallic:metal.data,AO:ao.data,Normal:normal.data,Height:height.data}}}],1,size>256?512:256);
 const rgba=baseline.rgba.slice(),atlas=baseline.atlas.slice(),sidecar=new Uint8Array(n*4);
 for(let i=0;i<n;i++){if(!support[i])continue;report.supportPixels++;const j=i*4,a=(Math.floor(i/size)*2*size+i%size)*4,b=a+size*4;
  check(composed[a+3]===255&&composed[b+3]===height.data[j],'opaque local atlas parity');
  rgba.set(color.data.subarray(j,j+4),j);atlas.set(composed.subarray(a,a+4),a);atlas.set(composed.subarray(b,b+4),b);
  sidecar.set(packed.subarray(j,j+4),j);sidecar[j+2]=centers[i]?255:0;
 }
 return {width:size,height:size,columns:1,reason:null,report,material:local.report,relief:r.report,rgba,pbr:{atlas,sidecar,pixels:report.pbrComparable},support};
}
module.exports={previewLocalChartPbr};
