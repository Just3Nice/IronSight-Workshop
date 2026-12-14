'use strict';
const {composeHeight16}=require('./height16-layer-compositor.cjs');
const {previewSlope}=require('./height16-material-preview.cjs');
function suite(html){
 const MS=8,n=MS*MS,channels=['Roughness','Metallic','AO','Normal','Height'];
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},near=(a,b,e=1e-12)=>Math.abs(a-b)<=e;
 const start=html.indexOf('function composeMat(s){'),end=html.indexOf('function refreshMat()',start);
 ok(start>=0&&end>start,'production composeMat found');
 const compose=new Function('MS','channels','ImageData','sampleMap',html.slice(start,end)+';return composeMat')(MS,channels,class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},c=>c);
 const rgba=f=>Uint8Array.from({length:n*4},(_,j)=>f(j>>2,j%4));
 const scalar=v=>rgba((i,c)=>c===3?255:typeof v==='function'?v(i):v);
 const full=scalar(255),rep={values:Float64Array.from({length:n},(_,i)=>.3+.013*(i%8)+.009*Math.floor(i/8)),coverage:new Uint8Array(n).fill(1)};
 const bottom={visible:true,opacity:100,canvas:full,mat:{enabled:true,clip:true,levels:[90,20,70,80,50],maps:{Height:scalar(80),Normal:rgba((i,c)=>[160,144,230,255][c]),Roughness:scalar(187),Metallic:scalar(149),AO:scalar(173)}}};
 const top={...bottom,opacity:37,canvas:rgba((i,c)=>c===3?(i*17)%256:200),mask:rgba((i,c)=>c===3?(i*19)%256:0),mat:{...bottom.mat,levels:[60,90,20,7,73],maps:{...bottom.mat.maps,Height:scalar(i=>40+i)}},height16:rep};
 const pixel=(a,i,s)=>Array.from(a.data.slice((Math.floor(i/MS)*MS*2+i%MS+s*MS)*4,(Math.floor(i/MS)*MS*2+i%MS+s*MS)*4+4));
 const checkNative=layers=>{
  const before=JSON.stringify(layers),a=compose({layers}),v=composeHeight16(MS,MS,layers);
  for(let i=0;i<n;i++){
   ok(v.alpha[i]===pixel(a,i,0)[3],'native alpha byte parity');
   ok(v.legacy[i]===pixel(a,i,1)[3],'native Height byte parity');
   ok(v.packed.data[i*4+3]===v.coverage[i]*255,'packed mask');
  }
  ok(JSON.stringify(layers)===before,'no input mutation');
  return v;
 };
 const result=checkNative([bottom,top]);
 for(let i=0;i<n;i++){
  const f=.37*top.canvas[i*4+3]/255*(1-top.mask[i*4+3]/255);
  const expected=(1-f)*.5*80/255+f*.73*rep.values[i];
  ok(near(result.values[i],expected),'independent weighted straight height');
  ok(result.coverage[i]===Number(f>0),'only active replacement');
  if(f>0)ok(Math.abs((result.packed.data[i*4]*256+result.packed.data[i*4+1])/65535-expected)<=.5/65535+1e-12,'16-bit precision');
 }
 checkNative([bottom,{...top,inverted:true}]);
 checkNative([bottom,{...top,bypass:true}]);
 checkNative([bottom,{...top,mat:{...top.mat,clip:false}}]);
 checkNative([{...bottom,opacity:41},top,{...top,opacity:13,inverted:true}]);
 const hidden=checkNative([bottom,{...top,visible:false}]);ok(hidden.report.accepted===0,'hidden layer ignored');
 const zero=checkNative([bottom,{...top,opacity:0}]);ok(zero.report.accepted===0,'zero opacity ignored');
 const disabled=checkNative([bottom,{...top,mat:{...top.mat,enabled:false}}]);ok(disabled.report.accepted===0,'disabled material ignored');
 const noMap=checkNative([{...bottom,mat:{...bottom.mat,maps:{}}}]);ok(noMap.legacy.every(v=>v===128)&&noMap.report.accepted===0,'native default Height');
 const noRep=checkNative([bottom,{...top,height16:null}]);ok(noRep.report.accepted===0&&noRep.coverage.every(v=>v===0),'no replacement uses legacy');
 const zeroStrength=checkNative([bottom,{...top,mat:{...top.mat,levels:[60,90,20,99,0]}}]);ok(zeroStrength.report.accepted===0,'Height strength independent of Normal');
 const hole={...rep,coverage:rep.coverage.slice()};hole.coverage[9]=0;
 const partial={...top,opacity:50,canvas:full,mask:null,height16:hole};
 const missing=checkNative([bottom,partial]);ok(missing.report.fallback===1&&missing.coverage[9]===0&&missing.coverage[10]===1,'missing contribution triggers fallback');
 const overwrite=checkNative([partial,{...bottom,opacity:100,height16:rep}]);ok(overwrite.report.accepted===n&&overwrite.report.fallback===0,'opaque replacement clears lower uncertainty');
 const erased=checkNative([partial,bottom]);ok(erased.report.accepted===0&&erased.report.fallback===0,'opaque native clears replacement');
 const reversed=checkNative([top,bottom]);ok(reversed.report.accepted===0,'order respected');
 const partialOnly=checkNative([{...bottom,opacity:50,height16:rep,mat:{...bottom.mat,levels:[90,20,70,80,100]}}]);
 const slope=previewSlope(partialOnly.packed,.5,.5,1/MS,[.1,.2],()=>partialOnly.alpha[0]/255,true);
 ok(Math.abs(slope[0]+.026*128/255)<.00004&&Math.abs(slope[1]+.018*128/255)<.00004,'straight sidecar and native coverage applied once');
 const fallback=previewSlope(missing.packed,1.5/MS,1.5/MS,1/MS,[.1,.2],()=>1,true);
 ok(fallback[0]===.1&&fallback[1]===.2,'missing stencil falls back to complete legacy slope');
 const bad=(fn)=>{let e;try{fn()}catch(x){e=x}ok(!!e,'invalid input rejected')};
 bad(()=>composeHeight16(8,4,[]));bad(()=>composeHeight16(257,257,[]));bad(()=>composeHeight16(8,8,Array(33).fill(bottom)));bad(()=>composeHeight16(8,8,[{...top,height16:{...rep,values:new Float64Array(1)}}]));
 bad(()=>composeHeight16(8,8,[{...top,mat:{...top.mat,maps:{}}}]));
 return {assertions,partial:result.report,hole:missing.report,overwrite:overwrite.report,alpha:partialOnly.alpha[0],slope};
}
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log('PASS '+JSON.stringify(suite(fs.readFileSync(path.join(__dirname,'../Workshop_104.html'),'utf8'))))}
module.exports=suite;
