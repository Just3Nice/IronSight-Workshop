'use strict';
// Dedicated persistent worker protocol, no layer-application or export command.
const R=require('./surface-reprojection.cjs'),C=require('./confirmed-chart-material-preview.cjs'),{describeIslands}=require('./uv-island-correspondence-audit.cjs'),{createChartPreviewBatch}=require('./chart-preview-batch.cjs');
function createChartPreviewProtocol(){
 let batch=null;
 return function dispatch(message){
  const {command,args}=message;
  if(command==='inspect'){
   const {source,target,plan,targetPart}=args,p=R.plan(source,target,plan),pair=p.pairs.find(e=>e.targetPart===targetPart);
   if(!pair)throw Error('Confirm part mapping first');
   const ids=pair.sourceParts||[pair.sourcePart],rows=(model,parts)=>describeIslands(model).parts.flatMap(p=>p.islands).filter(r=>parts.includes(r.part));
   const sources=rows(source,ids),targets=rows(target,[targetPart]);
   if(sources.length>4096||targets.length>4096)throw Error('Chart list budget; choose a smaller part');
   return {binding:C.chartSelectionBinding(source,target,p),sources,targets};
  }
  if(command==='start'){
   if(batch&&!batch.status().closed)throw Error('Batch already active');
   batch=createChartPreviewBatch(args);return {status:batch.status(),current:batch.current()};
  }
  if(!batch)throw Error('Start batch first');
  if(command==='cancel'){batch.cancel();return {status:batch.status(),current:null}}
  if(command==='skip'){batch.skip(args.id);return {status:batch.status(),current:batch.current()}}
  if(command==='read'){
   const r=batch.read(args.id,args.channels),status=batch.status(),current=batch.current();
   // Only one displayed result crosses the worker boundary. Keep diagnostics
   // but drop the duplicate reconstruction/mask buffers from the UI payload.
   const preview=r.reason?null:{reason:null,width:r.width,height:r.height,columns:r.columns,tile:r.tile,rgba:r.rgba,pbr:r.pbr};
   return {status,current,reason:r.reason,report:r.report,preview};
  }
  throw Error('Unknown chart preview command');
 };
}
module.exports={createChartPreviewProtocol};
