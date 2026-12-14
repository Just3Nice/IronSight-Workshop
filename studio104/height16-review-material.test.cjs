'use strict';
const {composeReviewMaterial}=require('./height16-review-material.cjs');
function suite(html){
 const MS=8,n=MS*MS,keys=['Roughness','Metallic','AO','Normal','Height'];
 const a=html.indexOf('function composeMat(s){'),b=html.indexOf('function refreshMat()',a);
 if(a<0||b<=a)throw Error('native compositor unavailable');
 const compose=new Function('MS','channels','ImageData','sampleMap',html.slice(a,b)+';return composeMat')(MS,keys,class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},x=>x);
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const rgba=(seed)=>Uint8Array.from({length:n*4},(_,i)=>(i*37+seed*13)%256);
 const layer=(seed,opacity)=>({visible:true,opacity,canvas:rgba(seed),mask:rgba(seed+1),inverted:seed%2===0,bypass:false,mat:{enabled:true,clip:true,levels:[73,39,81,67,52],maps:Object.fromEntries(keys.map((k,i)=>[k,rgba(seed+i+2)]))}});
 const l=layer(1,67),u=layer(2,41);
 for(const layers of [[l],[l,u],[u,l],[l,{...u,visible:false}],[l,{...u,bypass:true}],[{...l,mat:{...l.mat,clip:false,maps:{}}},u],[l,{...u,mat:{...u.mat,enabled:false}}]]){
  const before=JSON.stringify(layers),expected=compose({layers}).data,actual=composeReviewMaterial(MS,MS,layers);
  ok(actual.length===expected.length,'atlas dimensions');
  for(let i=0;i<actual.length;i++)ok(actual[i]===expected[i],'native byte parity '+i);
  ok(before===JSON.stringify(layers),'immutable inputs');
 }
 return {assertions,cases:7,comparedBytes:7*n*8};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite(require('node:fs').readFileSync(require('node:path').join(__dirname,'../Workshop_104.html'),'utf8'))));
module.exports=suite;
