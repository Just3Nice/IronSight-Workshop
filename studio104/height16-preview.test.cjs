'use strict';
const {packHeight16,sampleHeight16}=require('./height16-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const near=(a,b)=>Math.abs(a-b)<1e-12;
 const values=Float64Array.from({length:65536},(_,i)=>i/65535),mask=new Uint8Array(65536).fill(1);
 const t=packHeight16(256,256,values,mask);
 for(let i=0;i<65536;i++){
  const j=i*4;
  ok(t.data[j]*256+t.data[j+1]===i&&t.data[j+2]===0&&t.data[j+3]===255,'exact 16-bit code '+i);
 }
 const a=packHeight16(2,2,Float64Array.from([255,256,511,512],x=>x/65535),Uint8Array.of(1,1,1,1));
 ok(near(sampleHeight16(a,.5,.5).height,383.5/65535),'carry boundary interpolation');
 ok(near(sampleHeight16(a,0,0).height,255/65535),'clamped corner');
 ok(near(sampleHeight16(a,1,1).height,512/65535),'opposite corner');
 const b=packHeight16(2,2,Float64Array.from([.5,.9,.9,.9]),Uint8Array.of(1,0,0,0)),s=sampleHeight16(b,.5,.5);
 ok(near(s.height,32768/65535)&&near(s.coverage,.25),'renormalize valid height without darkening');
 ok(sampleHeight16(b,1,1).coverage===0&&sampleHeight16(b,1,1).height===0,'no valid sample');
 ok(b.data.slice(4).every(x=>x===0),'holes transparent');
 const bad=(fn)=>{let rejected=false;try{fn()}catch{rejected=true}ok(rejected,'invalid input refused')};
 bad(()=>packHeight16(257,1,new Float64Array(257),new Uint8Array(257)));
 bad(()=>packHeight16(1,1,Float64Array.of(NaN),Uint8Array.of(1)));
 bad(()=>packHeight16(1,1,Float64Array.of(1.1),Uint8Array.of(1)));
 bad(()=>packHeight16(1,1,Float64Array.of(.5),Uint8Array.of(2)));
 bad(()=>sampleHeight16(a,-.1,.5));
 ok(t.automaticApplication===false,'diagnostic only');
 return {assertions,codes:65536,encoding:t.encoding};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
