'use strict';
const Budget=require('./height16-review-budget.cjs');
const R=require('./surface-reprojection.cjs'),{auditPartGradients}=require('./part-height-gradient-audit.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs'),{auditQuantization}=require('./height-quantization-audit.cjs'),{packHeight16}=require('./height16-preview.cjs');
// Single raw layer, UV-space comparison only. Never uses the composed PBR adapter.
function reviewHeight16({source,target,plan,height,normal,input,strength,columns,sourceColumns=1,filter,padding,seamBlend}){
 const w=height?.width,h=height?.height;
 if(![1,2].includes(columns)||![1,2].includes(sourceColumns)||filter!=='bilinear'||padding!==0||seamBlend!==false||!Number.isInteger(h)||w!==h*columns||h<3||h>512)throw Error('Height16 review requires one or two UV columns, bilinear, no padding or seam blend, up to 512 per column');
 if(normal?.metadata?.sourceColumns!==sourceColumns||normal?.metadata?.targetColumns!==columns||normal?.metadata?.convention!=='workshop-cotangent-v1')throw Error('Height16 review requires matching Workshop Normal UV columns');
 const budget=Budget.estimate({requested:h,columns,maps:2,sourceBytes:Budget.sourceBytes([input]),mode:'raw'});
 if(!budget.admitted)throw Error('Height16 review budget: '+budget.reason);
 const resolutionLimit=h>256?512:256;
 const geo=R.correspondence(source,target,plan,w,h,{mode:'workshop-cotangent-v1',sourceColumns,targetColumns:columns});
 const audit=auditPartGradients(source,target,plan,geo,height,normal,input,strength,'bilinear','deformed','one-sided',true,{resolutionLimit,compact:true}),field=audit.field;
 const solved=reconstructHeight(field),quant=auditQuantization(field,solved,'height16-only');
 const report={budget,accepted:audit.parts.reduce((s,p)=>s+p.accepted,0),edges:solved.edges,components:solved.components,residual:solved.residual??null,high16Residual:quant.high16?.residual??null,automaticApplication:false};
 if(!solved.floatPreview||!quant.high16?.allPassed)return {width:w,height:h,report,reason:solved.reason||quant.reason||'16-bit gradient tolerance not met'};
 const packed=packHeight16(w,h,solved.floatPreview,solved.coverage,columns,resolutionLimit),n=w*h,original=new Float32Array(n*2),restored=new Float32Array(n*2),mask=new Uint8Array(n);
 const old=i=>height.data[i*4]/255,next=i=>(packed.data[i*4]*256+packed.data[i*4+1])/65535;
 let comparable=0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;
  // Both images use identical, mutually validated complete central stencils.
  if(x%h===0||x%h===h-1)continue;
  if(!field.validX[i-1]||!field.validX[i]||!field.validY[i-w]||!field.validY[i])continue;
  mask[i]=1;comparable++;
  for(const [a,read] of [[original,old],[restored,next]]){a[i*2]=read(i+1)-read(i-1);a[i*2+1]=read(i+w)-read(i-w)}
 }
 return {width:w,height:h,report:{...report,comparable},reason:comparable?null:'no complete comparison stencils',original,restored,mask};
}
module.exports={reviewHeight16};
