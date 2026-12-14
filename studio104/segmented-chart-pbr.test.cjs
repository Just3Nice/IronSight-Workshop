'use strict';
const {createSegmentMaterialCollector}=require('./segmented-chart-pbr.cjs');
function collectorSuite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const w=12,h=8,bounds={x:10,y:20,width:w,height:h},segmentation={bounds,coreSize:6},segments=[{crop:{x:10,y:20,width:8,height:8}},{crop:{x:14,y:20,width:8,height:8}}];
 const kinds=['baseColor','height','workshopNormal','roughness','metallic','ao'],values=[[220,30,10,255],[100,0,0,255],[128,128,255,255],[190,0,0,255],[150,0,0,255],[180,0,0,255]];
 const outputs=t=>kinds.map((kind,k)=>({kind,width:t.crop.width,height:t.crop.height,coverage:new Uint8Array(t.crop.width*t.crop.height).fill(1),data:Uint8Array.from({length:t.crop.width*t.crop.height*4},(_,i)=>values[k][i%4])}));
 const packed={width:w,height:h,data:Uint8Array.from({length:w*h*4},(_,i)=>[128,42,0,255][i%4])},mask=new Uint8Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)mask[y*w+x]=1;
 const c=createSegmentMaterialCollector(segmentation);for(const t of segments)c.capture(t,outputs(t));const r=c.compose(packed,mask);
 ok(!r.reason&&r.report.conflicts===0&&r.report.comparedPixels===32,'overlap byte parity');
 ok(r.pbr.pixels===60&&r.report.seamCenters>0,'seam centers retained');
 ok(r.pbr.sidecar.every((v,i)=>i%4!==2||v===(mask[i>>2]?255:0)),'global center mask');
 ok(r.support.every((v,i)=>v||r.rgba.subarray(4*i,4*i+4).every(x=>x===0)),'zero outside support');
 ok(r.pbr.atlas.length===w*h*8&&Array.from(r.pbr.atlas.subarray((2*w+1)*4,(2*w+1)*4+4)).join(',')==='190,150,180,255'&&Array.from(r.pbr.atlas.subarray((3*w+1)*4,(3*w+1)*4+4)).join(',')==='128,128,255,100','bounded atlas and exact material bytes');
 const reverse=createSegmentMaterialCollector(segmentation);for(const t of segments.slice().reverse())reverse.capture(t,outputs(t));const z=reverse.compose(packed,mask);ok(!z.reason&&z.pbr.atlas.every((v,i)=>v===r.pbr.atlas[i]),'order invariant');
 const conflict=createSegmentMaterialCollector(segmentation);conflict.capture(segments[0],outputs(segments[0]));const bad=outputs(segments[1]);bad[2].data[0]=129;conflict.capture(segments[1],bad);ok(conflict.compose(packed,mask).reason==='segmented material overlap disagreement','normal mismatch refused');
 const missing=createSegmentMaterialCollector(segmentation);missing.capture(segments[0],outputs(segments[0]));ok(missing.compose(packed,mask).reason==='incomplete segmented material','missing segment refused');
 const alpha=createSegmentMaterialCollector(segmentation);for(const t of segments){const maps=outputs(t);for(let i=3;i<maps[0].data.length;i+=4)maps[0].data[i]=127;alpha.capture(t,maps)}ok(alpha.compose(packed,mask).reason==='no complete segmented PBR stencils','transparent maps refused');
 return {assertions,report:r.report};
}
function integrationSuite(){
 const {fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewAdaptiveTilePbr}=require('./adaptive-tile-pbr.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const f=fixture(),args={...f,size:1024,coreSize:64},a=previewSegmentedChartHeight({...args,includePbr:true}),b=previewAdaptiveTilePbr(args);
 ok(!a.reason&&!b.reason,'segmented and single PBR accepted '+a.reason+' '+b.reason);
 ok(a.report.segmentation.segments.length>1&&a.report.pbr.seamCenters>0,'real segment boundary coverage');
 ok(a.pbr.pixels===b.pbr.pixels&&a.report.pbr.supportPixels===b.report.supportPixels,'PBR center parity');
 ok(['rgba','support'].every(k=>a[k].length===b[k].length&&a[k].every((v,i)=>v===b[k][i]))&&['atlas','sidecar'].every(k=>a.pbr[k].length===b.pbr[k].length&&a.pbr[k].every((v,i)=>v===b.pbr[k][i])),'all six channels and Height16 exact parity');
 ok(!a.report.automaticApplication&&!a.report.pbr.automaticApplication&&a.tile.segmented===true,'read-only segmented payload');
 const opt=previewSegmentedChartHeight({...args,includePbr:true,reliefMode:'corrected-preview'});
 ok(!opt.reason&&opt.report.reliefSelection.selected==='strict','valid strict field remains preferred');
 ok(opt.pbr.sidecar.every((v,i)=>v===a.pbr.sidecar[i])&&opt.pbr.atlas.every((v,i)=>v===a.pbr.atlas[i]),'explicit mode clean PBR parity');
 ok(a.report.quantizationAudit.failedComponents===0&&a.report.quantizationAudit.components===a.report.components,'component quantization audit');
 let invalid=false;try{previewSegmentedChartHeight({...args,reliefMode:'automatic'})}catch(e){invalid=e.message.includes('segmented relief mode')}ok(invalid,'automatic mode refused');
 const phase=previewSegmentedChartHeight({...args,includePbr:true,quantizationMode:'component-phase'});
 ok(!phase.reason&&phase.report.quantizationAudit.phaseTrials===0,'already valid nearest packing retained');
 ok(phase.pbr.sidecar.every((v,i)=>v===a.pbr.sidecar[i]),'opt-in phase preserves valid packed bytes');
 const combined=previewSegmentedChartHeight({...args,includePbr:true,reliefMode:'corrected-preview',quantizationMode:'component-phase'});
 ok(!combined.reason&&combined.report.reliefSelection.selected==='strict'&&combined.pbr.sidecar.every((v,i)=>v===a.pbr.sidecar[i]),'combined mode preserves clean strict bytes');
 const hybrid=previewSegmentedChartHeight({...args,includePbr:true,quantizationMode:'hybrid24'});
 ok(!hybrid.reason&&!hybrid.pbr.encoding&&hybrid.pbr.sidecar.every((v,i)=>v===a.pbr.sidecar[i]),'hybrid mode preserves passing Height16 bytes');
 return {assertions,pbr:a.report.pbr};
}
function suite(){return {collector:collectorSuite(),integration:integrationSuite()}}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.collectorSuite=collectorSuite;
