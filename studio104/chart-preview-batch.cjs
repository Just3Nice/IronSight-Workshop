'use strict';
// Read-only sequential preview queue. It is deliberately separate from the
// native layer-application queue. The caller supplies current material maps
// for one job at a time; the session never retains the returned payload.
const R=require('./surface-reprojection.cjs'),C=require('./confirmed-chart-material-preview.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function createChartPreviewBatch({source,target,plan,jobs,cacheBytes=16*1048576}){
 check(Number.isInteger(cacheBytes)&&cacheBytes>=0&&cacheBytes<=24*1048576,'batch cache budget');
 check(Array.isArray(jobs)&&jobs.length>0&&jobs.length<=32,'batch job count');
 const signature=()=>JSON.stringify([source.id,source.parts.map(q=>[q.id,q.role,q.pos,q.nrm,q.uv,q.idx]),target.id,target.parts.map(q=>[q.id,q.role,q.pos,q.nrm,q.uv,q.idx]),R.plan(source,target,plan)]);
 const initial=signature(),revisionBytes=initial.length*2;
 check(revisionBytes<=16*1048576,'batch revision budget');
 const binding=C.chartSelectionBinding(source,target,plan),ids=new Set();
 const list=jobs.map(j=>{
  check(j&&typeof j.id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(j.id)&&!ids.has(j.id),'batch job identity');ids.add(j.id);
  const {size,coreSize=256,reliefMode='strict',quantizationMode='nearest',selection,sharedAtlas=null}=j;
  check(Number.isInteger(size)&&size>=16&&size<=2048&&[64,128,256].includes(coreSize),'batch job dimensions');
  check(['strict','corrected-preview'].includes(reliefMode)&&['nearest','component-phase','hybrid24'].includes(quantizationMode),'batch job mode');
  check(Array.isArray(selection)&&selection.length===1&&selection[0].binding===binding&&selection[0].confirmed===true,'batch chart confirmation');
  return JSON.parse(JSON.stringify({id:j.id,size,coreSize,reliefMode,quantizationMode,selection,sharedAtlas}));
 });
 const descriptorBytes=JSON.stringify(list).length*2;
 check(descriptorBytes<=1048576,'batch descriptor budget');
 // Reserve retained revision/descriptor bytes in the existing 128 MiB gate.
 const overhead=revisionBytes+descriptorBytes;
 check(overhead+cacheBytes<=32*1048576,'batch retained budget');
 const geometryCache=C.createChartGeometryCache(cacheBytes);
 let next=0,closed=false,cancelled=false,busy=false,last=null;const completed=[];
 const release=()=>C.clearChartGeometryCache(geometryCache);
 const active=()=>{check(!closed&&!busy&&next<list.length,'batch inactive');check(signature()===initial,'batch geometry revision changed')};
 const finish=(row)=>{completed.push(row);next++;last=null;if(next===list.length){closed=true;release()}};
 return Object.freeze({
  current(){return closed?null:JSON.parse(JSON.stringify(list[next]))},
  status(){return {total:list.length,next,done:next===list.length,cancelled,closed,completed:completed.map(r=>({...r})),last:last&&{...last},cache:C.chartCacheStats(geometryCache),revisionBytes,descriptorBytes,automaticApplication:false}},
  read(id,channels){
   active();const job=list[next];check(job.id===id,'batch job order');
   busy=true;
   try{
    const result=previewSegmentedChartHeight({source,target,plan,channels,...job,includePbr:true,geometryCache,additionalRetainedBytes:overhead});
    if(result.reason){last={id,reason:result.reason};return result}
    finish({id,status:'previewed'});return result;
   }finally{busy=false}
  },
  skip(id){active();check(list[next].id===id&&last?.id===id,'batch skip requires refused job');finish({id,status:'skipped',reason:last.reason})},
  cancel(){check(!busy,'batch busy');if(!closed){cancelled=true;closed=true;last=null;release()}}
 });
}
module.exports={createChartPreviewBatch};
