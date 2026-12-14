'use strict';
const {assembleSegmentFields,previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs'),{planChartSegments,planChartTile}=require('./local-adaptive-raster.cjs'),{reconstructHeight}=require('./height-poisson-preview.cjs'),{packHeight16}=require('./height16-preview.cjs');
function graphSuite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const w=130,h=70,coreSize=64,bounds={x:20,y:30,width:w,height:h},segments=[];
 for(let y=0;y<h;y+=coreSize)for(let x=0;x<w;x+=coreSize){const l=Math.max(0,x-4),t=Math.max(0,y-4),r=Math.min(w,x+coreSize+4),b=Math.min(h,y+coreSize+4);segments.push({segmentIndex:segments.length,crop:{x:bounds.x+l,y:bounds.y+t,width:r-l,height:b-t}})}
 const plan={bounds,coreSize,segments},n=w*h,owner=(x,y)=>x===90||x>110&&y>50?-1:x<90?0:1,H=(x,y)=>.3+.001*x+.0015*y+.002*(x%2),capture=t=>{
  const q=t.crop,sw=q.width,sh=q.height,m=sw*sh,f={width:sw,height:sh,owners:new Int32Array(m).fill(-1),initial:new Float64Array(m),gx:new Float64Array(m),gy:new Float64Array(m),validX:new Uint8Array(m),validY:new Uint8Array(m)};
  const X=x=>x+q.x-bounds.x,Y=y=>y+q.y-bounds.y;
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const i=y*sw+x,o=owner(X(x),Y(y));f.owners[i]=o;f.initial[i]=o<0?0:H(X(x),Y(y));if(o<0)continue;if(x+1<sw&&owner(X(x)+1,Y(y))===o){f.validX[i]=1;f.gx[i]=H(X(x)+1,Y(y))-H(X(x),Y(y))}if(y+1<sh&&owner(X(x),Y(y)+1)===o){f.validY[i]=1;f.gy[i]=H(X(x),Y(y)+1)-H(X(x),Y(y))}}
  return f;
 };
 const a=assembleSegmentFields(plan,capture),full=capture({crop:bounds});
 ok(!a.reason&&a.report.verticesCompared>0&&a.report.edgesCompared>0,'overlap audited');
 ok(a.report.seamLinks>0,'valid seam links reconstructed');
 ok(['owners','initial','validX','validY','gx','gy'].every(k=>a.field[k].every((v,i)=>v===full[k][i])),'global graph exact parity');
 const reversed=assembleSegmentFields({...plan,segments:segments.slice().reverse()},capture);
 ok(!reversed.reason&&reversed.field.gx.every((v,i)=>v===a.field.gx[i]),'order independent');
 const s=reconstructHeight(a.field);ok(s.reason===null&&s.components===2,'one global solve with two independent components');
 ok(s.floatPreview.every((v,i)=>Math.abs(v-full.initial[i])<1e-8),'global height exact');
 const corrupt=assembleSegmentFields(plan,t=>{const f=capture(t);if(t.segmentIndex===1){const i=10*f.width+2;f.initial[i]+=.01}return f});
 ok(corrupt.reason==='overlap disagreement'&&!corrupt.field,'conflicting overlap refused');
 const missing=assembleSegmentFields({...plan,segments:segments.slice(1)},capture);
 ok(missing.reason==='incomplete segment graph'&&!missing.field,'missing segment refused');
 const invalid=assembleSegmentFields(plan,t=>{const f=capture(t);if(t.segmentIndex===0)f.validX[0]=2;return f});
 ok(invalid.reason!==null&&!invalid.field,'invalid edge refused');
 return {assertions,assembly:a.report,components:s.components};
}
function integrationSuite(){
 const {fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewChartMaterials}=require('./confirmed-chart-material-preview.cjs');
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const f=fixture(),size=1024,channels=f.channels.filter(c=>['baseColor','height','workshopNormal'].includes(c.kind));
 const args={...f,channels,size,coreSize:64},a=previewSegmentedChartHeight(args),b=previewChartMaterials(f.source,f.target,f.plan,channels,size,f.selection,'bilinear',true,false,null,true);
 ok(a.reason===null&&b.relief.reason===null,'segmented and strict accepted '+a.reason);
 ok(a.report.segmentation.segments.length>1&&a.report.assembly.seamLinks>0,'actual chart split with seam edges');
 ok(a.report.edges===b.relief.report.edges&&a.report.components===b.relief.report.components,'global graph count parity');
 ok(a.packed.data.every((v,i)=>v===b.relief.packed.data[i])&&a.mask.every((v,i)=>v===b.relief.mask[i]),'Height16 and stencil exact parity');
 ok(!a.report.automaticApplication&&a.report.assembly.conflicts===0,'read-only overlap');
 const larger=fixture(),chart=larger.selection[0].targetChart,wide={...larger.target,parts:larger.target.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i<8&&i%2===0?.1+(v-.25)*5:v)}))};
 const p=planChartSegments(wide,chart,2048),tile=planChartTile(wide,chart,2048);
 ok(!tile.admitted&&!p.reason&&p.segments.length>1&&p.segments.every(t=>t.admitted),'oversized chart segmented under budget');
 return {assertions,segmented:a.report,wide:{bounds:p.bounds,segments:p.segments.length}};
}
function suite(){return {graph:graphSuite(),integration:integrationSuite()}}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.graphSuite=graphSuite;
