'use strict';
const {reviewGradientConsensus}=require('./local-gradient-consensus.cjs');
function suite(review,reconstructHeight,auditQuantization){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const fixture=(w=12,h=12)=>{const n=w*h,owners=new Int32Array(n),initial=new Float64Array(n),gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
 for(let i=0;i<n;i++){const x=i%w,y=Math.floor(i/w);initial[i]=.4+.001*x+.0015*y;if(x<w-1){validX[i]=1;gx[i]=.001}if(y<h-1){validY[i]=1;gy[i]=.0015}}
 return {width:w,height:h,owners,initial,gx,gy,validX,validY,resolutionLimit:512}};
 const run=f=>review(f,reconstructHeight,auditQuantization);
 const clean=fixture(),c=run(clean);ok(c.reason==='strict-baseline-passed'&&!c.preview,'clean baseline untouched');
 const f=fixture(),i=5*f.width+5;f.gx[i]+=.03;
 const old=f.gx.slice(),r=run(f);ok(r.reason===null,'interior x recovered: '+r.reason);ok(r.report.corrections.length===1&&r.report.corrections[0].axis==='x'&&r.report.corrections[0].index===i,'x localized');
 ok(f.gx.every((v,j)=>v===old[j]),'input immutable');ok(r.correctedField.validX===f.validX&&r.correctedField.validY===f.validY&&r.correctedField.owners===f.owners,'graph preserved');
 ok(Math.abs(r.correctedField.gx[i]-.001)<1e-12,'x recovered');ok(r.report.originalHeight16Residual>.1&&r.report.high16Residual<.01&&r.report.unchangedHeight16Residual<.01,'separate residual metrics');
 ok(r.preview.floatPreview.every((v,j)=>Math.abs(v-f.initial[j])<1e-8),'reference height recovered');ok(!r.report.automaticApplication,'preview only');
 const v=fixture();v.gy[i]-=.025;const vr=run(v);ok(vr.reason===null&&vr.report.corrections[0].axis==='y'&&vr.report.corrections[0].index===i,'vertical signed correction');
 const edge=fixture();edge.gx[5]+=.03;ok(run(edge).reason==='no-consensus-edges','boundary abstention');
 const hole=fixture();hole.owners[i-f.width]=-1;hole.validX[i-f.width]=hole.validX[i-f.width-1]=hole.validY[i-f.width]=hole.validY[i-2*f.width]=0;hole.gx[i]+=.03;ok(run(hole).reason!==null,'hole abstention');
 const big=fixture();big.gx[i]+=.09;ok(run(big).reason!==null,'oversized defect rejected');
 const multi=fixture();multi.gx[i]+=.03;multi.gy[i]+=.025;ok(run(multi).reason!==null,'ambiguous overlapping defects rejected');
 const rectangular=fixture(30,18);rectangular.gy[8*30+8]+=.03;const rr=run(rectangular);ok(rr.reason===null&&rr.report.corrections.length===1,'rectangular local lattice');
 const split=fixture();for(let y=0;y<split.height;y++){split.validX[y*split.width+5]=0;for(let x=6;x<split.width;x++)split.owners[y*split.width+x]=1}split.gx[5*split.width+2]+=.03;const sr=run(split);ok(sr.reason===null&&sr.preview.components===2,'independent owner components preserved');
 return {assertions,control:r.report,rectangular:rr.report.high16Residual,split:sr.preview.components};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite(reviewGradientConsensus)));
module.exports=()=>suite(reviewGradientConsensus);
