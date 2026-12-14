'use strict';
const R=require('./surface-reprojection.cjs'),{chartSelectionBinding}=require('./confirmed-chart-material-preview.cjs'),{previewLocalChartPbr}=require('./local-chart-pbr.cjs');
function fixture(size=32){
 const part=id=>({id,role:'main',pos:[0,0,0,1,0,0,1,1,0,0,1,0,2,0,0,3,0,0,3,1,0,2,1,0],nrm:Array.from({length:8},()=>[0,0,1]).flat(),uv:[0,0,.5,0,.5,1,0,1,.5,0,1,0,1,1,.5,1],idx:[0,1,2,0,2,3,4,5,6,4,6,7]});
 const source={id:'a',parts:[part('s')]},target={id:'b',parts:[part('t')]},plan={format:'workshop-reprojection',version:1,sourceId:'a',targetId:'b',pairs:[{sourcePart:'s',targetPart:'t',confirmed:true,evidence:'synthetic control',settings:R.defaults()}],exclusions:[]};
 const selection=[{sourcePart:'s',targetPart:'t',sourceChart:0,targetChart:0,sourceFirstTriangle:0,targetFirstTriangle:0,binding:chartSelectionBinding(source,target,plan),confirmed:true,evidence:'synthetic left chart'}];
 const map=(id,kind,fn,extra={})=>({id,kind,width:8,height:8,data:Uint8Array.from({length:256},(_,i)=>fn(i>>2,i%4)),...extra});
 const scalar=(kind,v)=>map(kind,kind,(i,k)=>k===3?255:v,{component:'r'});
 const channels=[map('color','baseColor',(i,k)=>[230,30,20,255][k]),map('normal','workshopNormal',(i,k)=>[160,144,230,255][k],{convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1}),map('height','height',(i,k)=>k===3?255:((i%8<4)?60+i%8*20:240),{component:'r'}),scalar('roughness',187),scalar('metallic',149),scalar('ao',173)];
 const baseline={width:size,height:size,rgba:Uint8Array.from({length:size*size*4},(_,i)=>[30,80,170,255][i%4]),atlas:Uint8Array.from({length:size*size*8},(_,i)=>[12,34,56,78][i%4])};
 return {source,target,plan,channels,size,selection,baseline};
}
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const f=fixture(),snap=JSON.stringify(f),r=previewLocalChartPbr(f),w=f.size,n=w*w;
 ok(r.reason===null&&r.report.reliefComparable===308&&r.pbr.pixels===308,'local PBR center coverage');
 ok(r.report.supportPixels>r.pbr.pixels&&r.report.supportPixels<=r.report.complete,'complete stencil support');
 ok(r.support.every((v,i)=>!v||i%w<16),'selected island only');
 let changed=0;
 for(let i=0;i<n;i++){const j=i*4,a=(Math.floor(i/w)*2*w+i%w)*4,b=a+w*4;
  if(r.support[i]){if(!eq(r.rgba.subarray(j,j+4),[230,30,20,255])||!eq(r.pbr.atlas.subarray(a,a+4),[187,149,173,255])||!eq(r.pbr.atlas.subarray(b,b+3),[160,144,230]))throw Error('material byte parity');changed++}
  else if(!eq(r.rgba.subarray(j,j+4),f.baseline.rgba.subarray(j,j+4))||!eq(r.pbr.atlas.subarray(a,a+4),f.baseline.atlas.subarray(a,a+4))||!eq(r.pbr.atlas.subarray(b,b+4),f.baseline.atlas.subarray(b,b+4))||r.pbr.sidecar.subarray(j,j+4).some(Boolean))throw Error('baseline changed outside support');
  if(r.pbr.sidecar[j+2]){if(![i,i-1,i+1,i-w,i+w].every(k=>r.support[k]===1&&r.pbr.sidecar[k*4+3]===255))throw Error('incomplete shader stencil')}
 }
 ok(changed===r.report.supportPixels,'material and untouched baseline byte parity');
 ok(r.pbr.sidecar.filter((v,i)=>i%4===2&&v===255).length===r.pbr.pixels,'shader mask parity');
 ok(!r.report.automaticApplication&&JSON.stringify(f)===snap,'immutable baseline and inputs');
 const transparent={...f,channels:f.channels.map(c=>c.kind==='baseColor'?{...c,data:Uint8Array.from(c.data,(v,i)=>i%4===3?127:v)}:c)},t=previewLocalChartPbr(transparent);
 ok(t.reason==='no complete local PBR stencils'&&!t.pbr&&!t.rgba,'partial alpha refused');
 const bad={...f,channels:f.channels.map(c=>c.kind==='workshopNormal'?{...c,data:Uint8Array.from(c.data,(v,i)=>i%4===2?100:v)}:c)},b=previewLocalChartPbr(bad);
 ok(b.reason==='no-constraints'&&!b.pbr,'invalid Normal refuses PBR');
 const all=previewLocalChartPbr({...f,selection:[...f.selection,{...f.selection[0],sourceChart:1,targetChart:1,sourceFirstTriangle:2,targetFirstTriangle:2}]});
 ok(all.reason===null&&all.report.pbrComparable===616&&all.relief.components===2,'independent two-chart PBR');
 let refused=false;try{previewLocalChartPbr({...f,baseline:null})}catch(e){refused=e.message.includes('baseline')}ok(refused,'missing baseline refused');
 refused=false;try{previewLocalChartPbr({...f,channels:f.channels.slice(0,5)})}catch(e){refused=e.message.includes('six explicit channels')}ok(refused,'missing PBR channel refused');
 return {assertions,report:r.report,twoCharts:all.report};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.fixture=fixture;
