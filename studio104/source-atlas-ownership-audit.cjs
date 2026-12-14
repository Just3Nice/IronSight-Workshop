'use strict';
// Read-only explanation of the existing full-atlas sampling barrier.
// Counterfactual per-part/chart results never authorize sampling.
const {rasterIslands}=require('./uv-island-correspondence-audit.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function weightedTaps(w,h,u,v,filter){
 check(Number.isFinite(u)&&Number.isFinite(v)&&u>=0&&u<=1&&v>=0&&v<=1&&['nearest','bilinear'].includes(filter),'sampling audit UV/filter');
 const clamp=(v,n)=>Math.max(0,Math.min(n-1,v)),index=(x,y)=>clamp(y,h)*w+clamp(x,w);
 if(filter==='nearest')return [index(Math.floor(u*w),Math.floor(v*h))];
 const x=u*w-.5,y=v*h-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
 return [...new Set([[ix,iy,(1-a)*(1-b)],[ix+1,iy,a*(1-b)],[ix,iy+1,(1-a)*b],[ix+1,iy+1,a*b]].filter(t=>t[2]>0).map(t=>index(t[0],t[1])))];
}
function classifyTap(full,part,only,chart){
 if(full===chart){check(part===chart&&only===chart,'inconsistent atlas audit');return 'valid'}
 if(only!==chart){
  check(only===-1,'invalid chart-only raster');
  return full===-1?'emptyAtlas':full===-2?'ambiguousOutsideChart':'otherChart';
 }
 if(part===-2){check(full===-2,'inconsistent part overlap');return 'samePartOverlap'}
 check(part===chart&&full===-2,'inconsistent cross-part overlap');
 return 'crossPartOverlap';
}
function auditSourceSampling({source,desc,width:w,height:h,full,allowed,correspondence:c,selection,filter}){
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=512&&h<=512&&full instanceof Int32Array&&full.length===w*h,'sampling audit raster');
 check(allowed instanceof Uint8Array&&allowed.length<=262144&&c?.sourceChart instanceof Int32Array&&c.targetChart instanceof Int32Array&&c.uv instanceof Float32Array&&c.sourceChart.length===allowed.length&&c.targetChart.length===allowed.length&&c.uv.length===allowed.length*2,'sampling audit correspondence');
 check(Array.isArray(selection)&&selection.length>=1&&selection.length<=4,'sampling audit selection budget');
 let work=0;const rows=[];
 const runRaster=(part,chart=null)=>{const r=rasterIslands(source,desc,w,h,part,chart);work+=r.work;check(work<=24000000,'sampling audit raster budget');return r.labels};
 for(const e of selection){
  const chart=e.sourceChart,part=runRaster(e.sourcePart),only=runRaster(e.sourcePart,chart);
  const reasons={valid:0,emptyAtlas:0,ambiguousOutsideChart:0,otherChart:0,samePartOverlap:0,crossPartOverlap:0,mixed:0},tapReasons={...reasons};
  let eligible=0,fullNearest=0,fullBilinear=0,partBilinear=0,chartBilinear=0,selectedPixels=0,globallyUniquePixels=0;
  for(let i=0;i<only.length;i++)if(only[i]===chart){selectedPixels++;if(full[i]===chart)globallyUniquePixels++}
  for(let i=0;i<allowed.length;i++){
   if(!allowed[i]||c.sourceChart[i]!==chart||c.targetChart[i]!==e.targetChart)continue;
   eligible++;const u=c.uv[2*i],v=c.uv[2*i+1],taps=weightedTaps(w,h,u,v,filter),bilinear=weightedTaps(w,h,u,v,'bilinear'),nearest=weightedTaps(w,h,u,v,'nearest');
   const all=(r,t)=>t.every(j=>r[j]===chart);
   if(all(full,nearest))fullNearest++;if(all(full,bilinear))fullBilinear++;if(all(part,bilinear))partBilinear++;if(all(only,bilinear))chartBilinear++;
   const bad=new Set();for(const j of taps){const reason=classifyTap(full[j],part[j],only[j],chart);tapReasons[reason]++;if(reason!=='valid')bad.add(reason)}
   reasons[bad.size===0?'valid':bad.size===1?[...bad][0]:'mixed']++;
  }
  check(Object.values(reasons).reduce((s,v)=>s+v,0)===eligible,'sampling reason accounting');
  check(fullBilinear<=partBilinear&&partBilinear<=chartBilinear&&globallyUniquePixels<=selectedPixels,'sampling counterfactual ordering');
  rows.push({sourcePart:e.sourcePart,targetPart:e.targetPart,sourceChart:chart,targetChart:e.targetChart,eligible,selectedPixels,globallyUniquePixels,reasons,tapReasons,fullNearest,fullBilinear,partBilinear,chartBilinear});
 }
 check(rows.reduce((s,r)=>s+r.eligible,0)===allowed.reduce((s,v)=>s+v,0),'sampling selection accounting');
 return {width:w,height:h,filter,rows,work,automaticApplication:false,warning:'Pixel-center raster ownership diagnostic, not continuous triangle overlap proof. Part-only and chart-only sampling are counterfactual; they cannot authorize transfer from a shared atlas.'};
}
module.exports={weightedTaps,classifyTap,auditSourceSampling};
