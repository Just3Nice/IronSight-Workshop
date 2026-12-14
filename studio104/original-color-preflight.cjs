'use strict';
// Read-only native color representability audit. Never stage, encode IRC2,
// interpret auxiliary maps, or infer native UV-column metadata.
const {layerPayload}=require('./transfer-snapshot.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function summarizeMap(data,width,height){
 check(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=512&&height<=512&&data instanceof Uint8Array&&data.length===width*height*4,'original map buffer');
 const min=[255,255,255,255],max=[0,0,0,0],sums=[0,0,0,0],n=width*height;
 let transparent=0,partial=0,opaque=0,gray=0;
 for(let i=0;i<n;i++){
  const j=4*i,a=data[j+3];if(a===0)transparent++;else if(a===255)opaque++;else partial++;
  if(data[j]===data[j+1]&&data[j]===data[j+2])gray++;
  for(let k=0;k<4;k++){const v=data[j+k];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);sums[k]+=v}
 }
 return {width,height,pixels:n,min,max,mean:sums.map(s=>s/n),transparent,partial,opaque,gray};
}
function auditNativeColorCandidate({output,target,targetColumns,atlasSize,crop=null}){
 const refuse=reason=>({reason,representable:false,automaticApplication:false,irc2Encoded:false});
 if(![1,2].includes(targetColumns))return refuse('native UV columns not confirmed');
 if(!Number.isInteger(atlasSize)||atlasSize<1||atlasSize>1024)return refuse('native atlas resolution limit');
 if(crop!==null)return refuse('cropped preview is not a native full atlas');
 if(!output||output.kind!=='baseColor'||output.width!==atlasSize*targetColumns||output.height!==atlasSize)return refuse('native full atlas required');
 if(!target?.id||output.targetId!==target.id)return refuse('wrong target');
 const n=output.width*output.height;
 if(!(output.data instanceof Uint8Array)||output.data.length!==4*n||!(output.coverage instanceof Uint8Array)||output.coverage.length!==n)return refuse('invalid color buffers');
 if(output.coverage.some(v=>v!==0&&v!==1))return refuse('invalid coverage');
 for(let i=0;i<n;i++)if(!output.coverage[i]&&output.data.subarray(4*i,4*i+4).some(Boolean))return refuse('nonempty pixels outside admitted coverage');
 try{
  const r=layerPayload(output,{model:target,meta:{uvColumns:targetColumns}});
  return {reason:null,representable:true,width:r.width,height:r.height,accepted:r.accepted,visible:r.visible,columns:r.columns,automaticApplication:false,irc2Encoded:false,warning:'Color raster shape and existing native folding gate only; no skin application or serialization.'};
 }catch(e){return refuse(e.message)}
}
module.exports={summarizeMap,auditNativeColorCandidate};
