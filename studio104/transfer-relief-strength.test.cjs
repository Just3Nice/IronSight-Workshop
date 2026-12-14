'use strict';
// Actual production composeMat, deterministic 64px mock atlas, no hardware or game-render equivalence.
function suite(R,M,F,html){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m);
 const MS=64,channels=['Roughness','Metallic','AO','Normal','Height'];
 const start=html.indexOf('function composeMat(s){'),end=html.indexOf('function refreshMat()',start);
 ok(start>=0&&end>start,'production compositor located');
 const compose=new Function('MS','channels','ImageData','sampleMap',html.slice(start,end)+';return composeMat')(MS,channels,class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},c=>c);
 const {source,target,plan}=F(R),base={id:'base',kind:'baseColor',width:1,height:1,data:Uint8Array.of(45,67,89,255)},normal={id:'n',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.of(160,144,230,255)},height={id:'h',kind:'height',component:'r',width:MS,height:1,data:Uint8Array.from({length:MS*4},(_,i)=>i%4===3?255:4*Math.floor(i/4))};
 const compressed={...target,parts:target.parts.map(p=>({...p,uv:p.uv.map(v=>.25+.5*v)}))};
 const bake=t=>M.bake(source,t,plan,[base,normal,height],MS,MS,{filter:'bilinear'});
 const a=bake(target),b=bake(compressed),band=M.bakeBanded(source,compressed,plan,[base,normal,height],MS,MS,{filter:'bilinear'},()=>{},7);
 for(let i=0;i<3;i++){eq(b.outputs[i].data,band.outputs[i].data,'full/banded pixels');eq(b.outputs[i].coverage,band.outputs[i].coverage,'full/banded coverage')}
 for(const result of [a,b,band])ok(result.report.warnings.some(w=>w.includes('Height transfers scalar samples only')),'relief limitation reported');
 const layer=(o,N,H,opacity=100,mask=null)=>({visible:true,opacity,canvas:o.outputs[0].data,mask,mat:{enabled:true,clip:true,levels:[70,10,100,N,H],maps:{Normal:o.outputs[1].data,Height:o.outputs[2].data}}});
 const pixel=(atlas,x,y,side=1)=>Array.from(atlas.data.slice((y*MS*2+x+side*MS)*4,(y*MS*2+x+side*MS)*4+4));
 const x=32,y=32,atlasA=compose({layers:[layer(a,50,50)]}),atlasB=compose({layers:[layer(b,50,50)]});
 eq(pixel(atlasA,x,y).slice(0,3),[144,136,242],'50% Normal strength');
 eq(pixel(atlasB,x,y).slice(0,3),[144,136,242],'compressed UV retains normal coefficients');
 eq(pixel(compose({layers:[layer(b,0,0)]}),x,y),[128,128,255,0],'zero strengths');
 eq(pixel(compose({layers:[layer(b,100,100)]}),x,y).slice(0,3),[160,144,230],'100% Normal strength');
 const coverage=(atlas,x,y)=>pixel(atlas,x,y,0)[3]/255;
 const elev=(atlas,x,y)=>.5+(pixel(atlas,x,y)[3]/255-.5)*coverage(atlas,x,y);
 // One atlas texel finite difference in this 64px fixture, not the production 1024px step.
 const slope=atlas=>elev(atlas,x-1,y)-elev(atlas,x+1,y);
 const sa=slope(atlasA),sb=slope(atlasB);
 ok(Math.abs(sa)>0&&Math.abs(sb)>Math.abs(sa)*1.5,'UV compression changes slope: '+sa+' vs '+sb);
 // Front-facing planar direction with zero original bump and equal normalized T/B.
 const dir=atlas=>{const [r,g,z]=pixel(atlas,x,y),c=coverage(atlas,x,y),v=[c*(r-128)/127+2*slope(atlas),c*(g-128)/127,Math.max(z/127.5-1,.2)],l=Math.hypot(...v);return v.map(t=>t/l)};
 ok(Math.abs(dir(atlasA)[0]-dir(atlasB)[0])>.005,'combined relief direction differs');
 const mask=new Uint8Array(MS*MS*4).fill(128),masked=compose({layers:[layer(b,50,50,80,mask)]});
 ok(pixel(masked,x,y,0)[3]===102,'opacity and mask folded into coverage');
 ok(Math.abs(elev(masked,x,y)-.5)<Math.abs(elev(atlasB,x,y)-.5),'coverage attenuates height');
 // Experimental recommendation only: gradients from comparable interior planar samples.
 const {fitHeightStrength}=require('./relief-strength-fit.cjs');
 const gradients=atlas=>Array.from({length:9},(_,i)=>{const py=y-4+i;return [elev(atlas,x-1,py)-elev(atlas,x+1,py),elev(atlas,x,py-1)-elev(atlas,x,py+1)]});
 const fit=fitHeightStrength(gradients(atlasA),gradients(atlasB),50);
 eq(fit.suggestion,25,'uniform 2x UV compression suggests half Height strength');
 const compensated=compose({layers:[layer(b,50,fit.suggestion)]});
 ok(Math.abs(slope(compensated)-sa)<Math.abs(sb-sa),'recomposition reduces slope error');
 eq(pixel(compensated,x,y).slice(0,3),pixel(atlasB,x,y).slice(0,3),'Height correction leaves Normal bytes unchanged');
 const dist=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
 ok(dist(dir(atlasA),dir(compensated))<dist(dir(atlasA),dir(atlasB)),'planar direction error reduced');
 const repeat=v=>Array.from({length:8},()=>v.slice());
 eq(fitHeightStrength(repeat([.02,0]),repeat([0,.04]),50).reason,'opposing-gradient','orthogonal gradients rejected');
 eq(fitHeightStrength(repeat([.02,0]),repeat([-.04,0]),50).reason,'opposing-gradient','reversed gradient rejected');
 eq(fitHeightStrength(repeat([.02,.02]),repeat([.04,.02]),50).reason,'scalar-fit-inadequate','anisotropic mismatch rejected');
 eq(fitHeightStrength(repeat([.04,0]),repeat([.02,0]),80).reason,'strength-out-of-range','no silent strength clipping');
 eq(fitHeightStrength(repeat([.02,0]),repeat([0,0]),50).reason,'insufficient-gradient','flat target rejected');
 eq(fitHeightStrength(repeat([.02,0]),repeat([.04,0]),0).reason,'invalid-strength','zero strength rejected');
 eq(fitHeightStrength([[.02,0]],[[.04,0]],50).reason,'invalid-sample-count','tiny sample rejected');
 eq(fitHeightStrength(repeat([NaN,0]),repeat([.04,0]),50).reason,'invalid-gradient','nonfinite rejected');
 return {assertions:n,sourceSlope:sa,targetSlope:sb,compensatedSlope:slope(compensated),fit,sourceDirection:dir(atlasA),targetDirection:dir(atlasB),compensatedDirection:dir(compensated)};
}
if(typeof module!=='undefined')module.exports=suite;
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),r=suite(require('./surface-reprojection.cjs'),require('./material-transfer.cjs'),require('./surface-reprojection-fixture.cjs'),fs.readFileSync(path.join(__dirname,'../Workshop_104.html'),'utf8'));console.log('PASS '+r.assertions+' relief assertions '+JSON.stringify(r))}
