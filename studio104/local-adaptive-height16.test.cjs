'use strict';
const {fixture}=require('./local-chart-pbr.test.cjs'),{chartSelectionBinding,previewChartMaterials}=require('./confirmed-chart-material-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},bad=(fn,m)=>{let e;try{fn()}catch(x){e=x}ok(e?.message.includes(m),'expected '+m)};
 const f=fixture(),narrow=m=>({...m,parts:m.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?.25+v*.125:i<8?.25+v*.125:.6+(v-.5)*.5)}))}),source=narrow(f.source),target=narrow(f.target),selection=f.selection.map(e=>({...e,binding:chartSelectionBinding(source,target,f.plan)}));
 const channels=f.channels.filter(c=>c.kind==='height'||c.kind==='workshopNormal'||c.kind==='baseColor').map(c=>({...c,width:128,height:128,data:Uint8Array.from({length:128*128*4},(_,i)=>c.kind==='height'?(i%4===3?255:2*((i>>2)%128)):c.data[i%4])}));
 const run=(size,tile)=>previewChartMaterials(source,target,f.plan,channels,size,selection,'bilinear',true,false,null,tile);
 const full=run(128,false),local=run(128,true),q=local.tile.crop;
 ok(full.relief.reason===null&&local.relief.reason===null,'whole and cropped relief pass');
 ok(local.relief.report.globalGrid===128&&local.relief.width===q.width&&local.relief.height===q.height&&q.width!==q.height,'explicit rectangular global lattice');
 const compare=(a,b,stride)=>b.every((v,i)=>{const pixel=Math.floor(i/stride),y=Math.floor(pixel/q.width),x=pixel%q.width;return v===a[((y+q.y)*128+x+q.x)*stride+i%stride]});
 ok(local.outputs.every((o,i)=>compare(full.outputs[i].data,o.data,4)&&compare(full.outputs[i].coverage,o.coverage,1)),'material crop byte parity');
 ok(compare(full.relief.mask,local.relief.mask,1)&&compare(full.relief.original,local.relief.original,2)&&compare(full.relief.restored,local.relief.restored,2)&&compare(full.relief.packed.data,local.relief.packed.data,4),'quantized Height16 and gradient crop parity');
 ok(full.relief.report.comparable===local.relief.report.comparable&&full.relief.report.edges===local.relief.report.edges,'graph coverage parity');
 const hi=run(2048,true),r=hi.relief;
 ok(hi.tile.admitted&&hi.tile.allocationRatio<.02&&hi.tile.pixels<=262144,'bounded 2048 virtual atlas');
 ok(r.reason===null&&r.report.comparable>0&&r.report.high16Residual<=.1,'virtual atlas strict relief accepted');
 ok(r.mask.every((v,i)=>!v||hi.outputs.every(o=>o.coverage[i]===1)),'no fabricated coverage');
 ok(!hi.report.automaticApplication&&!r.report.automaticApplication,'read-only');
 bad(()=>run(2048,false),'chart material dimensions');
 bad(()=>previewChartMaterials(source,target,f.plan,channels,128,[...selection,...selection],'bilinear',true,false,null,true),'one selected chart');
 return {assertions,control:{crop:q,comparable:local.relief.report.comparable},high:{tile:hi.tile,report:r.report,reason:r.reason,estimate:hi.report.estimatedBytes}};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
