'use strict';
const R=require('./surface-reprojection.cjs'),{describeIslands}=require('./uv-island-correspondence-audit.cjs');
function spatialSuite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const part=id=>({id,role:'main',pos:[0,0,0,1,0,0,1,1,0,0,1,0],nrm:[0,0,1,0,0,1,0,0,1,0,0,1],uv:[.1,.1,.9,.1,.9,.9,.1,.9],idx:[0,1,2,0,2,3]});
 const source={id:'a',parts:[part('s')]},target={id:'b',parts:[part('t')]},plan={format:'workshop-reprojection',version:1,sourceId:'a',targetId:'b',pairs:[{sourcePart:'s',targetPart:'t',confirmed:true,evidence:'crop test',settings:R.defaults()}],exclusions:[]};
 const config=()=>({mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,provenance:true,chartLabels:{source:describeIslands(source).parts.map(p=>p.labels),target:describeIslands(target).parts.map(p=>p.labels)}});
 const crops=[{x:0,y:0,width:64,height:64},{x:64,y:0,width:64,height:64},{x:0,y:64,width:64,height:64},{x:64,y:64,width:64,height:64}];
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const equal=(a,b)=>['pixels','coverage','confidence','status','occupied'].every(k=>same(a[k],b[k]))&&Object.keys(a.correspondence).every(k=>same(a.correspondence[k],b.correspondence[k]))&&JSON.stringify(a.report)===JSON.stringify(b.report);
 const workspace=R.createCropWorkspace(),cfg=config(),bake=(crop,token=null,opts=cfg)=>R.correspondenceCrop(source,target,plan,128,128,crop,opts,token);
 const a=crops.map(c=>bake(c)),b=crops.map(c=>bake(c,workspace));
 ok(a.every((v,i)=>equal(v,b[i])),'uncached/prepared exact bytes, provenance and reports');
 const stats=R.cropWorkspaceStats(workspace);
 ok(stats.reads===4&&stats.treeBuilds===1&&stats.treeHits===3&&stats.targetBuilds===1,'one BVH and target triangle build');
 ok(stats.estimatedBytes<=stats.maxBytes&&stats.retainedTrees===1,'bounded spatial estimate');
 ok(b[0].coverage.buffer!==b[1].coverage.buffer&&b[0].correspondence.uv.buffer!==b[1].correspondence.uv.buffer,'independent output buffers');
 b[0].coverage.fill(0);b[0].correspondence.uv.fill(0);
 ok(equal(bake(crops[0],workspace),a[0]),'output mutation cannot poison spatial structures');
 target.parts[0].pos[2]=.0001;const changed=config(),c=bake(crops[0],workspace,changed),ref=bake(crops[0],null,changed);
 ok(equal(c,ref)&&R.cropWorkspaceStats(workspace).invalidations===1&&R.cropWorkspaceStats(workspace).treeBuilds===2,'geometry revision invalidation');
 plan.pairs[0].settings.maxDistance=.09;
 ok(equal(bake(crops[0],workspace,changed),bake(crops[0],null,changed))&&R.cropWorkspaceStats(workspace).invalidations===2,'plan revision invalidation');
 const zero=R.createCropWorkspace(0);
 ok(equal(bake(crops[0],zero,changed),bake(crops[0],null,changed))&&R.cropWorkspaceStats(zero).bypasses===1&&R.cropWorkspaceStats(zero).retainedTrees===0,'budget bypass parity');
 let invalid=false;try{bake(crops[0],{},changed)}catch(e){invalid=e.message.includes('invalid crop workspace')}ok(invalid,'unknown workspace refused');
 R.clearCropWorkspace(workspace);ok(R.cropWorkspaceStats(workspace).retainedTrees===0&&R.cropWorkspaceStats(workspace).estimatedBytes===0,'workspace released');
 return {assertions,crops:crops.length,stats,afterClear:R.cropWorkspaceStats(workspace)};
}
function integrationSuite(){
 const {performance}=require('node:perf_hooks'),{fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const args={...fixture(),size:1024,coreSize:64,includePbr:true},run=spatialBytes=>{const start=performance.now(),r=previewSegmentedChartHeight({...args,spatialBytes});return {r,ms:performance.now()-start}};
 const a=run(0),b=run(8*1048576),same=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
 ok(!a.r.reason&&!b.r.reason&&same(a.r.rgba,b.r.rgba)&&same(a.r.pbr.atlas,b.r.pbr.atlas)&&same(a.r.pbr.sidecar,b.r.pbr.sidecar)&&same(a.r.mask,b.r.mask),'segmented full PBR parity');
 const stats=b.r.report.spatialWorkspace,segments=b.r.report.segmentation.segments.length;
 ok(stats.reads===segments&&stats.treeBuilds===1&&stats.treeHits===segments-1&&stats.targetBuilds===1,'one spatial build per segmented preview');
 ok(stats.estimatedBytes<=stats.maxBytes&&b.r.report.estimatedBytes<=128*1048576,'joint memory estimate bounded');
 const samples={uncached:[],prepared:[]};for(let i=0;i<3;i++){const first=i%2===0;for(const use of first?[0,8*1048576]:[8*1048576,0])samples[use?'prepared':'uncached'].push(run(use).ms)}
 const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
 return {assertions,segments,stats,timing:{samples,medianUncachedMs:median(samples.uncached),medianPreparedMs:median(samples.prepared)},memory:typeof process!=='undefined'&&process.memoryUsage?process.memoryUsage():null,warning:'Synthetic fixture, process memory snapshot (not peak RSS), no VRAM/FPS claim'};
}
function suite(){return {spatial:spatialSuite(),integration:integrationSuite()}}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.spatialSuite=spatialSuite;
