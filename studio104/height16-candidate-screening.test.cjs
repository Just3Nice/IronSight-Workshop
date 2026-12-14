'use strict';
const R=require('./surface-reprojection.cjs'),F=require('./surface-reprojection-fixture.cjs'),{screen,prioritize,recommend}=require('./height16-candidate-screening.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const {source,target}=F(R),b={meta:{uvDivisor:1024},source:{...source,parts:[{...source.parts[0],id:'a-bad',uv:source.parts[0].uv.map((v,i)=>i%2?v:v*.01)},{...source.parts[0],id:'z-good'}]},target},reference={models:[source.id,target.id],rows:[{size:256,parts:[{targetPart:target.parts[0].id,candidates:100,accepted:0,rejected:{axes:100}}]}]};
 const snapshot=JSON.stringify({b,reference}),r=screen(b,reference,{size:64,limit:1,top:2}),p=r.parts[0],[a,c]=p.trials;
 ok(a.descriptorScore===c.descriptorScore&&p.rankingStatus==='ambiguous','descriptor tie');
 ok(a.geometry===4096&&c.geometry===4096,'same geometry coverage');
 ok(a.previewComparable===0&&a.reason==='no-constraints','invalid UV candidate rejected');
 ok(c.high16Passed&&c.accepted===3844&&c.previewComparable===3600,'valid UV candidate passes');
 ok(p.recommendation.sourcePart==='z-good'&&p.recommendation.additionalComparable===3600&&p.recommendation.status==='review-required','numeric improvement flagged for review');
 ok(!p.recommendation.automaticApplication&&!r.automaticApplication&&JSON.stringify({b,reference})===snapshot,'no automatic change');
 const base={sourcePart:'base',geometry:100,accepted:50,previewComparable:30,reason:null,high16Passed:true},better={...base,sourcePart:'better',accepted:60,previewComparable:40};
 ok(recommend([base,better]).sourcePart==='better','strict improvement');
 ok(recommend([base,{...better,geometry:99}])===null,'geometry loss refused');
 ok(recommend([base,{...better,accepted:49}])===null,'center loss refused');
 ok(recommend([base,{...better,reason:'16-bit tolerance',high16Passed:false}])===null,'failed precision refused');
 ok(recommend([base,{...better,previewComparable:30}])===null,'no gain refused');
 ok(recommend([base,better,{...better,sourcePart:'tie'}])===null,'equal alternatives require manual decision');
 ok(recommend([{reason:'budget'},better])===null,'no baseline refused');
 const priority=prioritize({rows:[{size:256,parts:[{targetPart:'a',candidates:100,accepted:0,rejected:{axes:20}},{targetPart:'b',candidates:80,accepted:0,rejected:{axes:50}},{targetPart:'c',candidates:90,accepted:0,rejected:{axes:40}}]}]});
 ok(priority.map(x=>x.targetPart).join(',')==='b,c','bounded priority by axes rejection');
 let bad=false;try{screen(b,reference,{size:512})}catch(e){bad=true}ok(bad,'screening resolution limit');
 bad=false;try{screen(b,{...reference,models:['other',target.id]})}catch(e){bad=true}ok(bad,'reference identity');
 return {assertions,baseline:a.previewComparable,alternative:c.previewComparable,recommendation:p.recommendation};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
