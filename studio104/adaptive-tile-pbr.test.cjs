'use strict';
const {fixture}=require('./local-chart-pbr.test.cjs'),{chartSelectionBinding}=require('./confirmed-chart-material-preview.cjs'),{previewLocalChartPbr}=require('./local-chart-pbr.cjs'),{previewAdaptiveTilePbr}=require('./adaptive-tile-pbr.cjs');
function make(size=128){
 const f=fixture(),narrow=m=>({...m,parts:m.parts.map(p=>({...p,uv:p.uv.map((v,i)=>i%2?.25+v*.125:i<8?.25+v*.125:.6+(v-.5)*.5)}))}),source=narrow(f.source),target=narrow(f.target),selection=f.selection.map(e=>({...e,binding:chartSelectionBinding(source,target,f.plan)}));
 const channels=f.channels.map(c=>({...c,width:128,height:128,data:Uint8Array.from({length:128*128*4},(_,i)=>c.kind==='height'?(i%4===3?255:2*((i>>2)%128)):c.data[i%4])}));
 const baseline={width:size,height:size,rgba:Uint8Array.from({length:size*size*4},(_,i)=>[30,80,170,255][i%4]),atlas:Uint8Array.from({length:size*size*8},(_,i)=>[12,34,56,78][i%4])};
 return {source,target,plan:f.plan,channels,size,selection,baseline};
}
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const f=make(),snap=JSON.stringify(f),a=previewAdaptiveTilePbr(f),b=previewLocalChartPbr(f),q=a.tile.crop,w=q.width,h=q.height;
 ok(a.reason===null&&b.reason===null,'full and tile accepted '+a.reason+' '+b.reason);
 ok(w!==h&&a.width===w&&a.height===h,'rectangular tile');
 ok(a.pbr.pixels===b.pbr.pixels&&a.report.supportPixels===b.report.supportPixels,'center and support parity');
 let parity=true,empty=true;
 for(let i=0;i<w*h;i++){const x=i%w,y=Math.floor(i/w),j=(y+q.y)*f.size+x+q.x,t=i*4,u=j*4;
  if(a.support[i]!==b.support[j])parity=false;
  for(let k=0;k<4;k++){
   if(a.pbr.sidecar[t+k]!==b.pbr.sidecar[u+k])parity=false;
   if(a.support[i]){if(a.rgba[t+k]!==b.rgba[u+k])parity=false;for(let z=0;z<2;z++)if(a.pbr.atlas[(y*2*w+x+z*w)*4+k]!==b.pbr.atlas[((y+q.y)*2*f.size+x+q.x+z*f.size)*4+k])parity=false}
   else if(a.rgba[t+k]||a.pbr.sidecar[t+k]||a.pbr.atlas[(y*2*w+x)*4+k]||a.pbr.atlas[(y*2*w+x+w)*4+k])empty=false;
  }
 }
 ok(parity,'crop exact six-channel and Height16 parity');ok(empty,'no payload outside support');
 ok(JSON.stringify(f)===snap&&!a.report.automaticApplication,'input immutable');
 ok(a.support.every((v,i)=>!a.pbr.sidecar[i*4+2]||[i,i-1,i+1,i-w,i+w].every(j=>a.support[j]===1)),'complete shader stencils');
 const opt=previewAdaptiveTilePbr({...f,reliefMode:'corrected-preview'});
 ok(opt.reason===null&&opt.report.reliefSelection.selected==='strict','explicit correction preserves valid strict result');
 ok(['rgba','support'].every(k=>opt[k].every((v,i)=>v===a[k][i]))&&['atlas','sidecar'].every(k=>opt.pbr[k].every((v,i)=>v===a.pbr[k][i])),'strict/opt-in material byte parity');
 let invalidMode=false;try{previewAdaptiveTilePbr({...f,reliefMode:'automatic'})}catch(e){invalidMode=e.message.includes('relief mode')}ok(invalidMode,'automatic mode refused');
 const hi=previewAdaptiveTilePbr({...f,size:2048,baseline:undefined});
 ok(hi.reason===null&&hi.pbr.pixels>0,'2048 strict tile '+hi.reason);
 ok(hi.tile.allocationRatio<.02&&hi.pbr.atlas.length===hi.width*hi.height*8&&hi.pbr.sidecar.length===hi.width*hi.height*4,'no full virtual atlas payload');
 const t=previewAdaptiveTilePbr({...f,channels:f.channels.map(c=>c.kind==='baseColor'?{...c,data:Uint8Array.from(c.data,(v,i)=>i%4===3?127:v)}:c)});
 ok(t.reason==='no complete local PBR stencils'&&!t.pbr&&!t.rgba,'transparent refuse');
 const bad=previewAdaptiveTilePbr({...f,channels:f.channels.map(c=>c.kind==='workshopNormal'?{...c,data:Uint8Array.from(c.data,(v,i)=>i%4===2?100:v)}:c)});
 ok(!!bad.reason&&!bad.pbr,'invalid normal refuse');
 let refused=false;try{previewAdaptiveTilePbr({...f,channels:f.channels.slice(0,5)})}catch(e){refused=e.message.includes('six explicit')}ok(refused,'missing channel');
 return {assertions,control:a.report,high:hi.report,highCrop:hi.tile.crop,highRelief:hi.relief.high16Residual};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;module.exports.fixture=make;
