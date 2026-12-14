'use strict';
const R=require('./surface-reprojection.cjs'),F=require('./surface-reprojection-fixture.cjs'),{describeIslands,rasterIslands}=require('./uv-island-correspondence-audit.cjs'),{planChartTile,auditChartTile}=require('./local-adaptive-raster.cjs'),{fixture}=require('./local-chart-pbr.test.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},bad=(fn,m)=>{let e;try{fn()}catch(x){e=x}ok(e?.message.includes(m),'expected '+m)};
 const {source,target,plan}=F(R),cfg=(s,t)=>({mode:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,provenance:true,chartLabels:{source:describeIslands(s).parts.map(p=>p.labels),target:describeIslands(t).parts.map(p=>p.labels)}}),c=cfg(source,target);
 const compare=(s,t,p,w,h,crop)=>{
  const config=cfg(s,t),full=R.correspondence(s,t,p,w,h,config),local=R.correspondenceCrop(s,t,p,w,h,crop,config);
  const fields=['pixels','coverage','confidence','status','occupied'],keys=Object.keys(full.correspondence);
  for(const [a,b] of [...fields.map(k=>[full[k],local[k]]),...keys.map(k=>[full.correspondence[k],local.correspondence[k]])]){
   const stride=a.length/(w*h);
   if(b.length!==crop.width*crop.height*stride)throw Error('crop array length');
   for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++)for(let k=0;k<stride;k++){
    const i=((y+crop.y)*w+x+crop.x)*stride+k,j=(y*crop.width+x)*stride+k;if(a[i]!==b[j])throw Error('crop value mismatch');
   }
  }
  const d=describeIslands(t),ra=rasterIslands(t,d,w,h).labels,rb=rasterIslands(t,d,w,h,null,null,crop).labels;
  ok(rb.every((v,i)=>v===ra[(Math.floor(i/crop.width)+crop.y)*w+i%crop.width+crop.x]),'crop ownership parity');
  ok(local.report.acceptedTexels===local.coverage.reduce((n,v)=>n+v,0)&&local.report.crop.width===crop.width,'crop metrics');
  return local;
 };
 compare(source,target,plan,32,32,{x:7,y:3,width:17,height:19});
 compare(source,target,plan,35,29,{x:0,y:21,width:35,height:8});
 const overlap={...target,parts:[...target.parts,{...target.parts[0],id:'overlap'}]},o=compare(source,overlap,plan,32,32,{x:10,y:10,width:9,height:9});
 ok(o.report.counts.overlap===81,'unmapped overlapping geometry remains visible');
 const f=fixture(),narrow=m=>({...m,parts:m.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?.2+v*.1:i<8?.25+v*.125:.6+(v-.5)*.5)}))}),a=narrow(f.source),b=narrow(f.target),tile=planChartTile(b,0,2048);
 ok(tile.admitted&&tile.crop.width<=512&&tile.crop.height<=512&&tile.allocationRatio<.02,'high-resolution chart tile admission');
 const r=auditChartTile(a,b,f.plan,0,2048);
 ok(r.selected>0&&r.normalBasis===r.selected&&r.sourceCharts.length===1&&r.sourceCharts[0].chart===0,'selected high-resolution correspondence');
 ok(r.bufferBytes<r.fullPixels*10&&r.bufferBytes===r.pixels*77&&r.ownershipBytes===r.pixels*4,'bounded actual correspondence arrays');
 ok(!planChartTile(target,0,2048).admitted,'large full chart refused');
 bad(()=>R.correspondenceCrop(source,target,plan,32,32,{x:-1,y:0,width:1,height:1},c),'crop dimensions');
 bad(()=>R.correspondenceCrop(source,target,plan,2048,2048,{x:0,y:0,width:513,height:513},c),'crop dimensions');
 return {assertions,tile:r};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
