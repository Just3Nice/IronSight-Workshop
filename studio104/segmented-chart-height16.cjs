'use strict';
// Assemble one globally indexed graph before reconstruction. No independent
// tile means, blending, invented seam links, or material writeback.
const {planChartSegments}=require('./local-adaptive-raster.cjs'),{previewChartMaterials}=require('./confirmed-chart-material-preview.cjs'),{selectReliefPreview}=require('./corrected-relief-preview.cjs'),{packHeight16}=require('./height16-preview.cjs');
function assembleSegmentFields(plan,capture){
 const {bounds:b,coreSize,segments}=plan,w=b.width,h=b.height,n=w*h;
 const field={width:w,height:h,resolutionLimit:1024,owners:new Int32Array(n).fill(-1),initial:new Float64Array(n),gx:new Float64Array(n),gy:new Float64Array(n),validX:new Uint8Array(n),validY:new Uint8Array(n)};
 const seen=new Uint8Array(n),seenX=new Uint8Array(n),seenY=new Uint8Array(n);
 const report={segments:segments.length,verticesCompared:0,edgesCompared:0,conflicts:0,seamLinks:0,assembledEdges:0,automaticApplication:false};
 const fail=reason=>({reason,report,field:null});
 const same=(a,b)=>Math.abs(a-b)<=1e-12;
 for(const segment of segments){
  const q=segment.crop,sw=q.width,sh=q.height,f=capture(segment);
  if(!f||f.width!==sw||f.height!==sh||['owners','initial','gx','gy','validX','validY'].some(k=>f[k]?.length!==sw*sh))return fail('segment field shape');
  const trusted=(x,y)=>x>=0&&y>=0&&x<sw&&y<sh&&(q.x===b.x||x>=2)&&(q.y===b.y||y>=2)&&(q.x+sw===b.x+w||x<sw-2)&&(q.y+sh===b.y+h||y<sh-2);
  const edge=(i,j,mask,values,marks)=>{
   const v=f[mask][i],g=f[values][i];if(v>1||v<0||!Number.isFinite(g))return false;
   if(marks[j]){report.edgesCompared++;return field[mask][j]===v&&(!v||same(field[values][j],g))}
   marks[j]=1;field[mask][j]=v;field[values][j]=v?g:0;return true;
  };
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
   if(!trusted(x,y))continue;
   const i=y*sw+x,X=q.x-b.x+x,Y=q.y-b.y+y,j=Y*w+X,o=f.owners[i],v=f.initial[i];
   if(!Number.isInteger(o)||o< -1||!Number.isFinite(v)||v<0||v>1)return fail('segment vertex invalid');
   if(seen[j]){report.verticesCompared++;if(field.owners[j]!==o||!same(field.initial[j],v))report.conflicts++}
   else{seen[j]=1;field.owners[j]=o;field.initial[j]=v}
   if(X<w-1&&trusted(x+1,y)&&!edge(i,j,'validX','gx',seenX))report.conflicts++;
   if(Y<h-1&&trusted(x,y+1)&&!edge(i,j,'validY','gy',seenY))report.conflicts++;
  }
  if(report.conflicts)return fail('overlap disagreement');
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  if(!seen[i]||(x<w-1&&!seenX[i])||(y<h-1&&!seenY[i]))return fail('incomplete segment graph');
  for(const [valid,j,seam] of [[field.validX[i],i+1,(x+1)%coreSize===0],[field.validY[i],i+w,(y+1)%coreSize===0]]){
   if(!valid)continue;if(j>=n||field.owners[i]<0||field.owners[i]!==field.owners[j])return fail('invalid assembled owner link');
   report.assembledEdges++;if(seam)report.seamLinks++;
  }
 }
 return {reason:null,report,field};
}
function previewSegmentedChartHeight({source,target,plan,channels,size,selection,sharedAtlas=null,coreSize=256,includePbr=false,reliefMode='strict',quantizationMode='nearest',geometryCache=null,spatialBytes=8*1048576,additionalRetainedBytes=0}){
 if(!Number.isInteger(additionalRetainedBytes)||additionalRetainedBytes<0||additionalRetainedBytes>16*1048576+1048576)throw Error('additional retained budget');
 if(!Number.isInteger(spatialBytes)||spatialBytes<0||spatialBytes>16*1048576)throw Error('segmented spatial budget');
 if(!['nearest','component-phase','hybrid24'].includes(quantizationMode))throw Error('segmented quantization mode');
 if(!['strict','corrected-preview'].includes(reliefMode))throw Error('segmented relief mode');
 if(typeof includePbr!=='boolean')throw Error('segmented PBR option');
 if(includePbr&&(!Array.isArray(channels)||channels.length!==6||!['baseColor','height','workshopNormal','roughness','metallic','ao'].every(k=>channels.filter(c=>c.kind===k).length===1)))throw Error('six segmented PBR channels');
 if(!Array.isArray(selection)||selection.length!==1)throw Error('one segmented chart selection');
 const segmentation=planChartSegments(target,selection[0].targetChart,size,coreSize);
 const report={segmentation,reliefMode,quantizationMode,automaticApplication:false,warning:'Segmented Height16 preview; strict default, explicit correction only; single global solve; optional unified rectangular PBR payload; no writeback.'};
 const refuse=reason=>({reason,report,packed:null,mask:null});
 if(segmentation.reason)return refuse(segmentation.reason);
 const maxTile=Math.max(...segmentation.segments.map(t=>t.pixels)),sourceBytes=channels.reduce((a,c)=>a+(c.data?.byteLength??0),0);
 const cacheModule=require('./confirmed-chart-material-preview.cjs'),cacheBudget=geometryCache===null?0:cacheModule.chartCacheStats(geometryCache).maxBytes;
 report.estimatedBytes=additionalRetainedBytes+cacheBudget+32*1048576+segmentation.pixels*(128+(includePbr?24:0)+(reliefMode==='corrected-preview'?208:0)+(quantizationMode==='hybrid24'?64:quantizationMode==='component-phase'?32:0))+maxTile*(96+12*channels.length+112)+sourceBytes;
 if(report.estimatedBytes>128*1048576)return refuse('assembled memory budget');
 const spatial=require('./surface-reprojection.cjs'),reserve=report.estimatedBytes+spatialBytes<=128*1048576?spatialBytes:0,workspace=reserve?spatial.createCropWorkspace(reserve):null;
 report.estimatedBytes+=reserve;
 const collector=includePbr?require('./segmented-chart-pbr.cjs').createSegmentMaterialCollector(segmentation):null,material=[];
 let assembly;
 try{assembly=assembleSegmentFields(segmentation,t=>{
  const r=previewChartMaterials(source,target,plan,channels,size,selection,'bilinear',true,false,sharedAtlas,true,false,false,{index:t.segmentIndex,coreSize},geometryCache,workspace);
  if(collector)collector.capture(t,r.outputs);
  material.push({index:t.segmentIndex,eligible:r.report.eligible,diagnostics:r.relief.report.diagnostics});return r.relief.field;
 });}finally{if(workspace){report.spatialWorkspace=spatial.cropWorkspaceStats(workspace);spatial.clearCropWorkspace(workspace)}else report.spatialWorkspace={maxBytes:0,bypassed:spatialBytes>0};}
 report.assembly=assembly.report;report.material=material;if(geometryCache!==null)report.geometryCache=cacheModule.chartCacheStats(geometryCache);
 if(assembly.reason)return refuse(assembly.reason);
 if(collector){report.pbr=collector.report;if(collector.report.conflicts)return refuse('segmented material overlap disagreement');}
 const field=assembly.field,selectionResult=selectReliefPreview(field,{diagnose:reliefMode==='corrected-preview',allowCorrection:reliefMode==='corrected-preview',phase:quantizationMode!=='nearest'}),{solved,q}=selectionResult;
 report.reliefSelection=selectionResult.report;
 if(reliefMode==='corrected-preview'){report.gradientConsensus=selectionResult.sparse;report.weightedGradientClusters=selectionResult.weighted;}
 const checks=q.componentChecks??[];
 report.quantizationAudit={mode:q.mode??'unavailable',phaseTrials:q.phaseTrials??0,changedComponents:q.changedComponents??0,nearestFailedComponents:q.nearest16?q.components-q.nearest16.passedComponents:checks.filter(c=>!c.high.passes).length,nearestResidual:q.nearest16?.residual??q.high16?.residual??null,components:checks.length,failedComponents:checks.filter(c=>!c.high.passes).length,worst:checks.map((c,index)=>({index,owner:c.owner,pixels:c.pixels,phase:c.phase??0,nearestResidual:c.nearest?.relative??null,edges:c.high.edges,residual:c.high.relative,rms:c.high.rms,meanError:c.high.meanError,passed:c.high.passes})).filter(c=>!c.passed).sort((a,b)=>(b.residual??0)-(a.residual??0)||a.index-b.index).slice(0,16),automaticApplication:false};
 Object.assign(report,{edges:solved.edges,components:solved.components,high16Residual:q.high16?.residual??null,strictReason:selectionResult.report.strictReason,selectedReason:solved.reason,comparable:0,seamComparable:0});
 if(solved.reason===null&&!q.high16?.allPassed&&quantizationMode==='component-phase'){
  const audit=require('./height-quantization-audit.cjs').auditQuantization;
  const p24=audit(selectionResult.usedField,solved,'height24-only'),p32=audit(selectionResult.usedField,solved,'height32-only');
  report.precisionReference={height24:p24.highPrecision,height32:p32.highPrecision,automaticApplication:false,warning:'CPU-only; no high-precision PBR payload'};
 }
 let hybrid=null;
 if(quantizationMode==='hybrid24'&&solved.reason===null&&!q.high16?.allPassed){hybrid=require('./hybrid-height24.cjs').packHybridHeight(selectionResult.usedField,solved,q);report.hybrid=hybrid.report;if(hybrid.reason)return refuse(hybrid.reason);}
 if(solved.reason||(!q.high16?.allPassed&&!hybrid))return refuse(solved.reason||'16-bit gradient tolerance not met');
 const w=field.width,h=field.height,encoded=q.codes?Float64Array.from(q.codes,v=>v/65535):solved.floatPreview,packed=hybrid?hybrid.packed:packHeight16(w,h,encoded,solved.coverage,1,1024),mask=new Uint8Array(w*h);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;if(!field.validX[i-1]||!field.validX[i]||!field.validY[i-w]||!field.validY[i])continue;
  mask[i]=1;report.comparable++;if(x%coreSize===0||(x+1)%coreSize===0||y%coreSize===0||(y+1)%coreSize===0)report.seamComparable++;
 }
 if(!report.comparable)return refuse('no complete comparison stencils');
 if(collector){const p=collector.compose(packed,mask);report.pbr=p.report;if(p.reason)return refuse(p.reason);
  return {reason:null,width:w,height:h,columns:1,tile:{atlasSize:size,crop:segmentation.bounds,admitted:true,segmented:true},report,packed,mask,rgba:p.rgba,pbr:p.pbr,support:p.support};}
 return {reason:null,report,packed,mask};
}
module.exports={assembleSegmentFields,previewSegmentedChartHeight};
