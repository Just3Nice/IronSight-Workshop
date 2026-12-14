'use strict';
const {summarizeMap,auditNativeColorCandidate}=require('./original-color-preflight.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const target={id:'target'},make=(width,height)=>({kind:'baseColor',targetId:target.id,width,height,data:new Uint8Array(width*height*4),coverage:new Uint8Array(width*height)}),set=(o,i,rgba)=>{o.coverage[i]=1;o.data.set(rgba,4*i)},audit=(output,targetColumns=1,atlasSize=2,crop=null)=>auditNativeColorCandidate({output,target,targetColumns,atlasSize,crop});
 const one=make(2,2);set(one,0,[22,54,98,255]);set(one,1,[50,50,50,128]);set(one,2,[0,0,0,0]);
 const s=summarizeMap(one.data,2,2);ok(s.opaque===1&&s.partial===1&&s.transparent===2&&s.gray===3,'RGBA inventory accounting');ok(s.min[0]===0&&s.max[2]===98&&s.mean[0]===18,'range and mean');
 const before=JSON.stringify(one),r=audit(one);ok(r.representable&&r.accepted===3&&r.visible===2&&!r.automaticApplication&&!r.irc2Encoded,'native single-column color representable');
 ok(JSON.stringify(one)===before&&!('pixels' in r),'input immutable, diagnostic only');
 ok(audit(one,null).reason==='native UV columns not confirmed','unknown columns refused');
 ok(audit(one,1,2048).reason==='native atlas resolution limit','2048 native refusal');
 ok(audit(one,1,2,{x:0,y:0,width:2,height:2}).reason==='cropped preview is not a native full atlas','crop refused');
 ok(audit({...one,targetId:'other'}).reason==='wrong target','wrong target refused');
 ok(audit({...one,width:1}).reason==='native full atlas required','rectangular input refused');
 ok(audit({...one,coverage:new Uint8Array(3)}).reason==='invalid color buffers','bad buffer refused');
 const leak={...one,data:one.data.slice()};leak.data[12]=1;ok(audit(leak).reason==='nonempty pixels outside admitted coverage','unadmitted color rejected');
 const dual=make(4,2);set(dual,0,[1,2,3,255]);set(dual,2,[1,2,3,255]);ok(audit(dual,2).representable&&audit(dual,2).visible===1,'equal repeated UV columns accepted');
 dual.data[8]=2;ok(!audit(dual,2).representable&&audit(dual,2).reason.includes('Shared UV conflict'),'unequal repeated columns refused');
 const empty=make(2,2);ok(audit(empty).reason==='No visible accepted pixels','empty refusal');
 return {assertions,control:r,inventory:s};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
