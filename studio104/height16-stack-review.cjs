'use strict';
const Budget=require('./height16-review-budget.cjs');
const R=require('./surface-reprojection.cjs'),{auditPartGradients}=require('./part-height-gradient-audit.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs'),{composeHeight16}=require('./height16-layer-compositor.cjs'),{composeReviewMaterial}=require('./height16-review-material.cjs');
// Diagnostic UV lighting mapped onto the actual target mesh. Not native PBR.
function reviewHeightStack({source,target,plan,outputs,channels,manifest,columns,sourceColumns=1,filter,padding,seamBlend,pbr=false}){
 const check=(v,m)=>{if(!v)throw Error(m)},first=outputs?.[0],w=first?.width,h=first?.height,n=w*h;
 check([1,2].includes(columns)&&[1,2].includes(sourceColumns)&&filter==='bilinear'&&padding===0&&seamBlend===false&&Number.isInteger(h)&&w===h*columns&&h>=3&&h<=512,'unsupported stack preview configuration');
 check(Array.isArray(manifest)&&manifest.length>=1&&manifest.length<=3&&Array.isArray(outputs)&&outputs.length<=9&&Array.isArray(channels),'stack budget');
 const budget=Budget.estimate({requested:h,columns,layers:manifest.length,maps:outputs.length,sourceBytes:Budget.sourceBytes(channels),mode:'stack'});
 check(budget.admitted,'Height16 stack budget: '+budget.reason);
 const resolutionLimit=h>256?512:256;
 const byId=new Map(outputs.map(o=>[o.id,o]));check(byId.size===outputs.length,'duplicate output');
 const get=(id,kind)=>{const o=byId.get(id);check(o?.kind===kind&&o.width===w&&o.height===h&&o.data instanceof Uint8Array&&o.data.length===4*n&&o.coverage instanceof Uint8Array&&o.coverage.length===n&&o.coverage.every(v=>v<=1),'invalid stack map '+id);return o};
 const geo=R.correspondence(source,target,plan,w,h,{mode:'workshop-cotangent-v1',sourceColumns,targetColumns:columns});
 const layers=[],fields=[],report={budget,layers:manifest.length,reconstructed:0,accepted:0,comparable:0,automaticApplication:false},valid=geo.coverage.slice(),pbrValid=pbr?geo.coverage.slice():null;
 for(const l of manifest){
  const visible=l.visible??true,opacity=l.opacity??100,m=l.material;
  check(typeof visible==='boolean'&&Number.isFinite(opacity)&&opacity>=0&&opacity<=100,'layer properties');
  if(!visible||!opacity||!m?.enabled)continue;
  const color=get(l.id,'baseColor'),mask=l.maskId&&!l.bypass?get(l.maskId,'mask'):null,height=m.maps?.Height?get(m.maps.Height,'height'):null;
  // Conservative shared domain: never interpret missing baked values as valid.
  for(let i=0;i<n;i++)if(!color.coverage[i]||(mask&&!mask.coverage[i])||(height&&!height.coverage[i]))valid[i]=0;
  // Baked mask is grayscale RGB + opaque validity, whereas native mask uses alpha.
  let nativeMask=null;if(mask){nativeMask=new Uint8Array(n*4);for(let i=0;i<n;i++){const j=i*4;if(mask.coverage[i]){check(mask.data[j]===mask.data[j+1]&&mask.data[j]===mask.data[j+2]&&mask.data[j+3]===255,'invalid scalar mask');nativeMask[j+3]=mask.data[j]}}}
  const entry={visible,opacity,canvas:color.data,mask:nativeMask,inverted:!!l.inverted,bypass:!!l.bypass,mat:{enabled:true,clip:m.clip,levels:m.levels,maps:height?{Height:height.data}:{}}};
  if(pbr)for(const [key,kind] of [['Roughness','roughness'],['Metallic','metallic'],['AO','ao'],['Normal','workshopNormal']]){
   if(!m.maps?.[key])continue;
   const map=get(m.maps[key],kind);
   if(kind==='workshopNormal')check(map.metadata?.convention==='workshop-cotangent-v1'&&map.metadata.sourceColumns===sourceColumns&&map.metadata.targetColumns===columns,'PBR Normal convention');
   for(let i=0;i<n;i++)if(!map.coverage[i]||(kind==='workshopNormal'&&(map.data[i*4+3]!==255||map.data[i*4+2]<153)))pbrValid[i]=0;
   entry.mat.maps[key]=map.data;
  }
  if(height&&m.maps.Normal&&m.levels[4]>0){
   const normal=get(m.maps.Normal,'workshopNormal'),input=channels.find(c=>c.id===m.maps.Height);
   check(normal.metadata?.convention==='workshop-cotangent-v1'&&normal.metadata.sourceColumns===sourceColumns&&normal.metadata.targetColumns===columns,'Normal convention');
   const {field}=auditPartGradients(source,target,plan,geo,height,normal,input,m.levels[4],filter,'deformed','one-sided',true,{resolutionLimit,compact:true});
   const solved=reconstructHeight(field),quant=auditQuantization(field,solved,'height16-only');
   // Refuse the entire experimental stack if a requested reconstruction fails.
   if(!solved.floatPreview||!quant.high16?.allPassed)return {width:w,height:h,report,reason:'layer '+l.id+': '+(solved.reason||quant.reason||'16-bit tolerance')};
   entry.height16={values:solved.floatPreview,coverage:solved.coverage};fields.push({validX:field.validX,validY:field.validY});report.reconstructed++;
  }
  layers.push(entry);
 }
 if(!fields.length)return {width:w,height:h,report,reason:'no eligible reconstructed layers'};
 const stack=composeHeight16(w,h,layers,columns,resolutionLimit),old=new Float32Array(n*2),restored=new Float32Array(n*2),mask=new Uint8Array(n);
 const effective=(i,v)=>.5+(v-.5)*stack.alpha[i]/255;
 const legacy=i=>effective(i,stack.legacy[i]/255),high=i=>effective(i,(stack.packed.data[i*4]*256+stack.packed.data[i*4+1])/65535);
 const usable=i=>valid[i]===1&&stack.coverage[i]===1;
 for(let i=0;i<n;i++)if(usable(i))report.accepted++;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  if(x%h===0||x%h===h-1)continue;
  const i=y*w+x,near=[i-1,i+1,i-w,i+w];
  if(!usable(i)||!near.every(j=>usable(j)&&geo.correspondence.part[j]===geo.correspondence.part[i]))continue;
  if(!fields.every(f=>f.validX[i-1]&&f.validX[i]&&f.validY[i-w]&&f.validY[i]))continue;
  mask[i]=1;report.comparable++;
  for(const [a,read] of [[old,legacy],[restored,high]]){a[2*i]=read(i+1)-read(i-1);a[2*i+1]=read(i+w)-read(i-w)}
 }
 const result={width:w,height:h,columns,report,reason:report.comparable?null:'no shared stack stencils',original:old,restored,mask};
 if(pbr&&!result.reason){
  const atlas=composeReviewMaterial(w,h,layers,columns,resolutionLimit),sidecar=stack.packed.data.slice();
  let pixels=0;
  for(let i=0;i<n;i++){const a=(Math.floor(i/w)*w*2+i%w)*4,b=a+w*4;
   check(atlas[a+3]===stack.alpha[i]&&atlas[b+3]===stack.legacy[i],'composed Height/alpha mismatch');
   // B stores only the common diagnostic center mask, not a native texture.
   sidecar[i*4+2]=mask[i]&&pbrValid[i]?255:0;if(sidecar[i*4+2])pixels++;
  }
  result.pbr={atlas,sidecar,pixels};report.pbrComparable=pixels;
 }
 return result;
}
module.exports={reviewHeightStack};
