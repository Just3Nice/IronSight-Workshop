'use strict';
const {packHeight16}=require('./height16-preview.cjs'),{previewSlope,adaptNormalExcerpt}=require('./height16-material-preview.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},near=(a,b)=>Math.abs(a-b)<1e-12;
 const values=Float64Array.from({length:64},(_,i)=>.4+.02*(i%8)+.01*Math.floor(i/8)),coverage=new Uint8Array(64).fill(1),t=packHeight16(8,8,values,coverage),legacy=[.1,-.2],cov=()=>1;
 const slope=previewSlope(t,.5,.5,1/8,legacy,cov,true);
 ok(Math.abs(slope[0]+.04)<.00004&&Math.abs(slope[1]+.02)<.00004,'composed height gradient in both directions');
 const partial=previewSlope(t,.5,.5,1/8,legacy,()=>.5,true);
 ok(near(partial[0],slope[0]*.5)&&near(partial[1],slope[1]*.5),'native alpha applied once');
 ok(previewSlope(t,.5,.5,1/8,legacy,()=>0,true).every(x=>x===0),'zero material coverage');
 ok(previewSlope(t,.5,.5,1/8,legacy,cov,false).every((x,i)=>x===legacy[i]),'disabled returns exact legacy');
 const mask=coverage.slice();mask[4*8+4]=0;const hole=packHeight16(8,8,values,mask);
 ok(previewSlope(hole,.5,.5,1/8,legacy,cov,true).every((x,i)=>x===legacy[i]),'partial stencil falls back in both axes');
 ok(previewSlope(t,.01,.5,1/8,legacy,cov,true).every((x,i)=>x===legacy[i]),'boundary fallback');
 ok(previewSlope(t,1.5,.5,1/8,legacy,cov,true).every((x,i)=>x===legacy[i]),'second UV column refused');
 const anchor='tn.xy+=coverage*(nh.xy*255.0-128.0)/127.0+2.0*slope;',source='before\n'+anchor+'\nafter',adapted=adaptNormalExcerpt(source);
 ok(adapted.includes('slope=height16MaterialSlope(vUv,du,slope);')&&adapted.replace('slope=height16MaterialSlope(vUv,du,slope);\n          ','')===source,'only slope hook inserted');
 for(const input of ['',anchor+anchor]){let rejected=false;try{adaptNormalExcerpt(input)}catch{rejected=true}ok(rejected,'ambiguous excerpt refused')}
 return {assertions,slope,partial,automaticApplication:false};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
