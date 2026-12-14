'use strict';
const R=require('./surface-reprojection.cjs'),F=require('./surface-reprojection-fixture.cjs'),{isolateChartField}=require('./height16-exact-chart-field.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const {source,target,plan}=F(R),cfg={mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1},w=8,n=w*w;
 const ordinary=R.correspondence(source,target,plan,w,w,cfg),exact=R.correspondence(source,target,plan,w,w,{...cfg,provenance:true}),c=exact.correspondence;
 ok(!ordinary.correspondence.sourceTriangle&&c.sourceTriangle instanceof Int32Array,'opt-in only');
 ok(['coverage','confidence','status','pixels'].every(k=>eq(ordinary[k],exact[k]))&&['part','uv','basis','basisValid'].every(k=>eq(ordinary.correspondence[k],c[k])),'ordinary bake parity');
 ok(c.sourcePart.some(v=>v===0)&&c.sourceTriangle.every(v=>v===-1||v===0||v===1),'local source triangle indices');
 ok(c.targetTriangle.some(v=>v===-1)&&c.targetTriangle.some(v=>v>=0),'ambiguous raster writes unresolved');
 const grouped={...source,parts:[{...source.parts[0],id:'far',pos:source.parts[0].pos.map((v,i)=>i%3===2?v+1:v)},source.parts[0]]};
 const gp={...plan,pairs:[{...plan.pairs[0],sourcePart:'far',sourceParts:['far',source.parts[0].id]}]};
 const g=R.correspondence(grouped,target,gp,w,w,{...cfg,provenance:true}).correspondence;
 ok(g.sourcePart.some(v=>v===1)&&g.sourcePart.every(v=>v===-1||v===1)&&g.sourceTriangle.every(v=>v===-1||v===0||v===1),'group source identity and local triangle offset');
 const owners=new Int32Array(n),initial=new Float64Array(n).fill(.5),gx=new Float64Array(n),gy=new Float64Array(n),validX=Uint8Array.from({length:n},(_,i)=>i%w<w-1?1:0),validY=Uint8Array.from({length:n},(_,i)=>i+w<n?1:0);
 const field={width:w,height:w,owners,initial,gx,gy,validX,validY};
 const snapshot=JSON.stringify(field),out=isolateChartField(source,target,exact,field);
 ok(out.report.retainedCenters<64&&out.report.retainedCenters>0&&out.report.unresolvedEdges>0,'unresolved provenance cannot retain centers or edges');
 ok(out.field.validX.every((v,i)=>v<=validX[i])&&out.field.validY.every((v,i)=>v<=validY[i]),'only removes edges');
 ok(JSON.stringify(field)===snapshot&&!out.report.automaticApplication,'read only');
 const part={id:'p',pos:[0,0,0,1,0,0,0,1,0,2,0,0,3,0,0,2,1,0],uv:[0,0,.4,0,0,1,.6,0,1,0,.6,1],idx:[0,1,2,3,4,5]},a={id:'a',parts:[part]},b={id:'b',parts:[part]};
 const f={width:4,height:1,owners:new Int32Array(4),initial:Float64Array.of(.2,.3,.6,.7),gx:Float64Array.of(.1,.3,.1,0),gy:new Float64Array(4),validX:Uint8Array.of(1,1,1,0),validY:new Uint8Array(4)};
 const geo={coverage:new Uint8Array(4).fill(1),correspondence:{part:new Int32Array(4),sourcePart:new Int32Array(4),sourceTriangle:Int32Array.of(0,0,1,1),targetTriangle:Int32Array.of(0,0,1,1)}};
 const isolated=isolateChartField(a,b,geo,f),solved=reconstructHeight(isolated.field);
 ok(isolated.report.crossBothEdges===1&&isolated.report.retainedEdges===2&&isolated.report.retainedCenters===4,'chart barrier');
 ok(solved.reason===null&&solved.components===2&&solved.floatPreview.every((v,i)=>Math.abs(v-f.initial[i])<1e-10),'independent chart means and gradients');
 const different=isolateChartField(a,b,{...geo,correspondence:{...geo.correspondence,targetTriangle:new Int32Array(4)}},f);
 ok(different.report.crossSourceEdges===1&&different.report.crossTargetEdges===0,'source-only barrier');
 const diffTarget=isolateChartField(a,b,{...geo,correspondence:{...geo.correspondence,sourceTriangle:new Int32Array(4)}},f);
 ok(diffTarget.report.crossTargetEdges===1&&diffTarget.report.crossSourceEdges===0,'target-only barrier');
 let refused=false;try{isolateChartField(source,target,ordinary,field)}catch(e){refused=e.message==='exact chart buffers'}ok(refused,'missing provenance refused');
 const {describeIslands}=require('./uv-island-correspondence-audit.cjs');
 const labels=(s,t)=>({source:describeIslands(s).parts.map(p=>p.labels),target:describeIslands(t).parts.map(p=>p.labels)});
 const consensusGeo=R.correspondence(source,target,plan,w,w,{...cfg,provenance:true,chartLabels:labels(source,target)}),cc=consensusGeo.correspondence;
 ok(['coverage','confidence','status','pixels'].every(k=>eq(exact[k],consensusGeo[k]))&&['sourcePart','sourceTriangle','targetTriangle','basis','basisValid','uv','part'].every(k=>eq(c[k],cc[k])),'consensus keeps strict IDs and ordinary bake identical');
 const restored=isolateChartField(source,target,consensusGeo,field,'chart-consensus');
 ok(restored.report.resolvedGeometry===64&&restored.report.recoveredGeometry===16&&restored.report.retainedCenters===64&&restored.report.comparable===36,'compatible shared edges recovered');
 ok(restored.report.retainedEdges===112&&restored.report.unresolvedEdges===0,'complete planar graph retained');
 // Two copies of the same triangle in a single chart have coincident UV interiors,
 // not an opposite-side shared edge. No consensus may be inferred.
 const duplicate={...target,parts:[{...target.parts[0],idx:[0,1,4,0,1,4]}]};
 const dg=R.correspondence(source,duplicate,plan,w,w,{...cfg,provenance:true,chartLabels:labels(source,duplicate)});
 ok(dg.coverage.some(v=>v===1)&&dg.correspondence.targetChart.every(v=>v===-1),'coincident interior overlap refused');
 // Two neighboring triangles with a UV seam remain separate even if they touch.
 const broken={...geo,correspondence:{...geo.correspondence,sourceChart:Int32Array.of(0,0,1,1),targetChart:Int32Array.of(0,0,1,1)}};
 const barrier=isolateChartField(a,b,broken,f,'chart-consensus');
 ok(barrier.report.crossBothEdges===1&&barrier.report.retainedEdges===2,'chart consensus keeps cross-island barrier');
 let invalid=false;try{R.correspondence(source,target,plan,w,w,{...cfg,chartLabels:labels(source,target)})}catch(e){invalid=e.message==='chart labels require provenance'}ok(invalid,'explicit provenance required');
 return {assertions,plane:out.report,consensus:restored.report,isolated:isolated.report};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
