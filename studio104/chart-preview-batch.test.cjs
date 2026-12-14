'use strict';
const R=require('./surface-reprojection.cjs'),C=require('./confirmed-chart-material-preview.cjs'),{createChartPreviewBatch}=require('./chart-preview-batch.cjs');
function queueSuite(f,previewFactory=createChartPreviewBatch){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},bad=(fn,msg)=>{let e;try{fn()}catch(x){e=x}ok(e?.message.includes(msg),'expected '+msg+', got '+e?.message)};
 const job=id=>({id,size:1024,coreSize:64,selection:f.selection}),jobs=['first','second','third'].map(job),q=previewFactory({...f,jobs});
 const original=JSON.stringify(jobs);ok(q.status().next===0&&q.current().id==='first'&&!q.status().automaticApplication,'initial explicit order');
 const exposed=q.current();exposed.selection[0].confirmed=false;ok(q.current().selection[0].confirmed&&JSON.stringify(jobs)===original,'descriptor isolation');
 bad(()=>q.read('second',f.channels),'batch job order');bad(()=>q.skip('first'),'batch skip requires refused job');
 const a=q.read('first',f.channels);ok(!a.reason&&q.current().id==='second'&&q.status().completed[0].status==='previewed','successful preview advances');
 const before=q.status().cache,transparent=f.channels.map(c=>c.kind==='baseColor'?{...c,data:Uint8Array.from(c.data,(v,i)=>i%4===3?127:v)}:c);
 const b=q.read('second',transparent);ok(!!b.reason&&q.current().id==='second'&&q.status().last.id==='second','refusal does not advance');
 const c=q.read('second',f.channels);ok(!c.reason&&q.current().id==='third'&&q.status().last===null,'retry advances exactly once');
 ok(q.status().cache.hits>before.hits,'cached geometry reused between jobs');
 q.read('third',transparent);q.skip('third');const end=q.status();
 ok(end.done&&end.closed&&!end.cancelled&&end.completed.map(x=>x.status).join(',')==='previewed,previewed,skipped','explicit skip completes order');
 ok(end.cache.retainedBytes===0&&end.cache.entries===0&&q.current()===null,'completion releases geometry cache');bad(()=>q.read('third',f.channels),'batch inactive');
 const cancelled=previewFactory({...f,jobs});cancelled.read('first',f.channels);cancelled.cancel();cancelled.cancel();ok(cancelled.status().cancelled&&cancelled.status().completed.length===1&&cancelled.status().cache.retainedBytes===0,'cancel preserves completed count and releases cache');
 const revised=previewFactory({...f,jobs}),part=f.target.parts[0],old=part.pos[0];try{part.pos[0]=old+.0001;bad(()=>revised.read('first',f.channels),'batch geometry revision changed')}finally{part.pos[0]=old}
 ok(revised.status().next===0,'revision rejection does not advance');revised.cancel();
 bad(()=>previewFactory({...f,jobs:[jobs[0],jobs[0]]}),'batch job identity');
 bad(()=>previewFactory({...f,jobs:[{...jobs[0],selection:[{...f.selection[0],binding:'stale'}]}]}),'batch chart confirmation');
 bad(()=>previewFactory({...f,jobs,cacheBytes:25*1048576}),'batch cache budget');
 return {assertions,completed:end.completed,cacheBeforeClose:before,cacheAtClose:end.cache};
}
function suite(){
 const {fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
 const f=fixture(),base=queueSuite(f),job={id:'one',size:1024,coreSize:64,selection:f.selection},q=createChartPreviewBatch({...f,jobs:[job,{...job,id:'two'}]});
 const a=q.read('one',f.channels),b=q.read('two',f.channels),ref=previewSegmentedChartHeight({...f,...job,includePbr:true});
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 if(a.reason||b.reason||ref.reason||!same(a.rgba,b.rgba)||!same(a.pbr.sidecar,b.pbr.sidecar)||!same(b.pbr.atlas,ref.pbr.atlas)||!same(b.pbr.sidecar,ref.pbr.sidecar))throw Error('batch PBR parity');
 return {...base,assertions:base.assertions+1,parity:true,final:q.status()};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.queueSuite=queueSuite;
