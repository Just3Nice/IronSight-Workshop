'use strict';
const {fixture}=require('./local-chart-pbr.test.cjs'),{chartSelectionBinding}=require('./confirmed-chart-material-preview.cjs'),{compareLocalChartResolution,compareRows}=require('./narrow-chart-resolution-audit.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const f=fixture(),resize=model=>({...model,parts:model.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?v:v<.5?v*.25:v===.5?.125:.25)}))});
 // Use a narrow isolated first chart, preserving its physical geometry and
 // applying the same UV coordinates to source and target.
 const narrow=model=>({...model,parts:model.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?v:i<8?.25+v*.125:.6+(v-.5)*.5)}))});
 const source=narrow(f.source),target=narrow(f.target),selection=f.selection.map(e=>({...e,binding:chartSelectionBinding(source,target,f.plan)}));
 const baseline=size=>({width:size,height:size,rgba:new Uint8Array(size*size*4),atlas:new Uint8Array(size*size*8)});
 const map=c=>({...c,width:64,height:64,data:Uint8Array.from({length:64*64*4},(_,i)=>c.kind==='height'?(i%4===3?255:Math.floor((i>>2)%64)*3):c.data[i%4])});
 const args={...f,source,target,selection,channels:f.channels.map(map),baseline:baseline(32),largerBaseline:baseline(64)};
 const before=JSON.stringify(args),r=compareLocalChartResolution(args),[a,b]=r.rows;
 ok(a.pbrComparable===0&&a.reason!==null,'narrow coarse chart refuses incomplete stencils');
 ok(b.reason===null&&b.pbrComparable>0,'finer grid restores valid narrow chart stencils');
 ok(b.diagnostics.completeGraphStencils===b.pbrComparable,'graph and PBR parity');
 ok(r.recommendation?.size===64&&!r.automaticApplication,'manual recommendation only');
 ok(JSON.stringify(args)===before,'read only resolution comparison');
 for(const q of r.rows){const d=q.diagnostics;ok(d.candidates===d.centralAccepted+d.oneSidedAccepted+Object.values(d.rejected).reduce((s,v)=>s+v,0),'rejection accounting')}
 const base={size:32,reason:null,pbrComparable:100,pbrShare:.5,normalizedPbrArea:100/1024},worse={size:64,reason:null,pbrComparable:200,pbrShare:.5,normalizedPbrArea:200/4096};
 ok(compareRows([base,worse]).recommendation===null,'raw pixel growth is not area growth');
 ok(compareRows([base,{...worse,pbrComparable:500,pbrShare:.4,normalizedPbrArea:500/4096}]).recommendation===null,'coverage share regression');
 ok(compareRows([base,{...worse,reason:'height-out-of-range',pbrComparable:0,pbrShare:0,normalizedPbrArea:0}]).recommendation===null,'refusal cannot be recommended');
 return {assertions,rows:r.rows,recommendation:r.recommendation};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
