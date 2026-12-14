'use strict';
const R=require('./surface-reprojection.cjs'),M=require('./material-transfer.cjs'),F=require('./surface-reprojection-fixture.cjs'),{describeIslands}=require('./uv-island-correspondence-audit.cjs'),{previewChartMaterials,tapsBelong,chartSelectionBinding}=require('./confirmed-chart-material-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const {source,target,plan,texture}=F(R),channels=[{...texture,id:'color',kind:'baseColor'},{...texture,id:'height',kind:'height',component:'r'},{id:'normal',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)}],selection=[{sourcePart:'s-main',targetPart:'t-main',sourceChart:0,targetChart:0,sourceFirstTriangle:0,targetFirstTriangle:0,binding:chartSelectionBinding(source,target,plan),confirmed:true,evidence:'synthetic plane'}];
 const snap=JSON.stringify({source,target,plan,channels,selection}),ordinary=M.bake(source,target,plan,channels,32,32,{filter:'bilinear'}),full=previewChartMaterials(source,target,plan,channels,32,selection);
 ok(full.report.eligible===1024&&full.report.channels.every(x=>x.acceptedTexels===1024),'full chart coverage');
 ok(full.outputs.every((o,i)=>eq(o.data,ordinary.outputs[i].data)&&eq(o.coverage,ordinary.outputs[i].coverage)),'unchanged renderer bytes');
 ok(!full.report.automaticApplication&&JSON.stringify({source,target,plan,channels,selection})===snap,'immutable inputs');
 const refuse=(s,m)=>{let e;try{previewChartMaterials(source,target,plan,channels,32,s)}catch(x){e=x}ok(e?.message.includes(m),'expected '+m)};
 refuse([{...selection[0],binding:'stale'}],'confirmation');refuse([{...selection[0],confirmed:false}],'confirmation');refuse([{...selection[0],sourceFirstTriangle:1}],'confirmation');refuse([...selection,...selection],'duplicate target');
 const changed={...target,parts:target.parts.map(q=>({...q,uv:q.uv.map((v,i)=>i%2===0?v*.9:v)}))};
 let stale=false;try{previewChartMaterials(source,changed,plan,channels,32,selection)}catch(e){stale=e.message==='explicit chart confirmation'}ok(stale,'changed UV invalidates confirmation');
 const changedPlan={...plan,pairs:[{...plan.pairs[0],settings:{...plan.pairs[0].settings,scale:.95}}]};
 stale=false;try{previewChartMaterials(source,target,changedPlan,channels,32,selection)}catch(e){stale=e.message==='explicit chart confirmation'}ok(stale,'changed mapping invalidates confirmation');
 const labels=Int32Array.of(0,1,0,1);
 ok(tapsBelong(labels,2,2,.25,.25,0,'bilinear'),'zero-weight adjacent sample ignored');
 ok(!tapsBelong(labels,2,2,.49,.25,0,'bilinear')&&tapsBelong(labels,2,2,.49,.25,0,'nearest'),'bilinear crossing refused');
 ok(!tapsBelong(Int32Array.of(-2),1,1,.5,.5,0,'nearest'),'overlapping atlas refused');
 // Two separate charts in one part, with adjacent UV rectangles and physical gap.
 const part=id=>({id,role:'main',pos:[0,0,0,1,0,0,1,1,0,0,1,0,2,0,0,3,0,0,3,1,0,2,1,0],nrm:Array.from({length:8},()=>[0,0,1]).flat(),uv:[0,0,.5,0,.5,1,0,1,.5,0,1,0,1,1,.5,1],idx:[0,1,2,0,2,3,4,5,6,4,6,7]});
 const a={id:'a',parts:[part('s')]},b={id:'b',parts:[part('t')]},p={...plan,sourceId:'a',targetId:'b',pairs:[{...plan.pairs[0],sourcePart:'s',targetPart:'t'}]},s=[{...selection[0],sourcePart:'s',targetPart:'t',binding:chartSelectionBinding(a,b,p)}];
 const c={id:'color',kind:'baseColor',width:8,height:8,data:Uint8Array.from({length:256},(_,i)=>i%4===3?255:i%4===0?((i>>2)%8<4?230:10):20)};
 const nn={...channels[2],width:8,height:8,data:Uint8Array.from({length:256},(_,i)=>[160,144,230,255][i%4])};
 const local=previewChartMaterials(a,b,p,[c,nn],32,s),nearest=previewChartMaterials(a,b,p,[c],32,s,'nearest');
 ok(describeIslands(a).islands===2&&local.report.eligible===512&&local.report.unselected===512,'explicit left chart only');
 ok(local.outputs.every(o=>o.coverage.every((v,i)=>!v||i%32<16)),'unselected chart stays empty');
 ok(local.outputs[0].report.sampleRejected===64&&local.outputs[0].report.acceptedTexels===448&&nearest.outputs[0].report.acceptedTexels===512,'bilinear border tap guard');
 ok(local.outputs[0].data.every((v,i)=>i%4!==0||v===0||v===230),'no neighboring color contamination');
 ok(local.outputs[1].report.acceptedTexels===448,'Normal uses same chart sampling barrier');
 const extras=['roughness','metallic','ao','mask'].map((kind,i)=>({...texture,id:kind,kind,component:['r','g','b','a'][i]}));
 const extra=previewChartMaterials(source,target,plan,extras,32,selection),baseline=M.bake(source,target,plan,extras,32,32,{filter:'bilinear'});
 ok(extra.outputs.every((o,i)=>o.report.acceptedTexels===1024&&eq(o.data,baseline.outputs[i].data)),'scalar channel parity');
 const invalid={...nn,data:Uint8Array.from({length:256},(_,i)=>[128,128,127,255][i%4])},badNormal=previewChartMaterials(a,b,p,[invalid],32,s).outputs[0];
 ok(badNormal.report.acceptedTexels===0&&badNormal.report.invalidNormal===448&&badNormal.report.sampleRejected===64&&badNormal.data.every(v=>v===0),'invalid coefficients refused after sampling guard');
 return {assertions,full:full.report.channels,local:local.report.channels,nearest:nearest.report.channels};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
