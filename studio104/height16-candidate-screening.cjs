'use strict';
// Offline candidate experiment only. Never updates the user's plan.
const R=require('./surface-reprojection.cjs'),S=require('./semantic-transfer.cjs'),{caseAudit}=require('./height16-real-resolution-audit.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function prioritize(report,limit=2){
 check(Number.isInteger(limit)&&limit>=1&&limit<=2,'part screening limit');
 const row=report?.rows?.find(r=>r.size===256);
 check(Array.isArray(row?.parts),'256px reference required');
 return row.parts.filter(p=>p.candidates>0).slice().sort((a,b)=>(b.rejected.axes-a.rejected.axes)||(b.candidates-b.accepted)-(a.candidates-a.accepted)||a.targetPart.localeCompare(b.targetPart)).slice(0,limit).map(p=>({targetPart:p.targetPart,referenceCandidates:p.candidates,referenceAccepted:p.accepted,axesRejected:p.rejected.axes}));
}
function recommend(rows){
 const baseline=rows[0];if(!baseline||!Number.isInteger(baseline.geometry)||!Number.isInteger(baseline.accepted))return null;
 // Compare absolute counts, never percentages with different denominators.
 // A candidate must pass the original gates and improve preview coverage
 // without reducing geometric or accepted-center coverage.
 const better=rows.slice(1).filter(r=>r.reason===null&&r.high16Passed===true&&Number.isInteger(r.previewComparable)&&r.previewComparable>Math.max(0,baseline.previewComparable||0)&&r.geometry>=baseline.geometry&&r.accepted>=baseline.accepted).sort((a,b)=>b.previewComparable-a.previewComparable||b.accepted-a.accepted||b.geometry-a.geometry||a.sourcePart.localeCompare(b.sourcePart));
 if(!better.length)return null;
 const first=better[0],second=better[1];if(second&&first.previewComparable===second.previewComparable&&first.accepted===second.accepted&&first.geometry===second.geometry)return null;
 return {sourcePart:first.sourcePart,additionalComparable:first.previewComparable-(baseline.previewComparable||0),status:'review-required',automaticApplication:false};
}
function screen(b,reference,{size=128,limit=2,top=3}={}){
 check([64,96,128].includes(size)&&Number.isInteger(top)&&top>=2&&top<=3,'candidate screening budget');
 check(b.meta?.uvDivisor===1024,'single-column fixture');
 check(reference.models?.[0]===b.source.id&&reference.models?.[1]===b.target.id,'reference identity');
 const priority=prioritize(reference,limit),rank=S.rank(b.source,b.target,{strategy:'surface',top}),parts=[];
 for(const p of priority){
  const match=rank.results.find(r=>r.targetPart===p.targetPart);
  if(!match||match.status==='unmatched'||!match.candidates.length){parts.push({...p,reason:'no ranked candidate',trials:[],recommendation:null});continue}
  const trials=match.candidates.map((c,index)=>{
   // The existing full target remains present so overlap and occupied texels
   // are evaluated consistently; exactly one explicit diagnostic pair.
   const plan={format:'workshop-reprojection',version:1,sourceId:b.source.id,targetId:b.target.id,pairs:[{sourcePart:c.sourcePart,targetPart:p.targetPart,confirmed:true,crossRoleConfirmed:true,evidence:'isolated unapproved numeric candidate experiment',settings:{...R.defaults(),maxDistance:.06,minNormalDot:.55,ambiguityDistance:.002,scale:c.suggestedScale,translation:c.suggestedTranslation}}],exclusions:[]};
   const result=caseAudit(b.source,b.target,plan,size);
   const {parts:ignored,budget:ignoredBudget,...summary}=result;
   return {sourcePart:c.sourcePart,rank:index+1,descriptorScore:c.score,reciprocalUnique:c.reciprocalUnique,roleEvidence:c.roleEvidence,...summary};
  });
  parts.push({...p,rankingStatus:match.status,trials,recommendation:recommend(trials)});
 }
 return {models:[b.source.id,b.target.id],size,parts,automaticApplication:false,warning:'Single-pair synthetic Height/Normal screening on full target; candidate scores are not semantic approval. Full-plan high-resolution validation is required before any use.'};
}
if(require.main===module){const fs=require('node:fs'),b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),reference=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),report=screen(b,reference);fs.writeFileSync(__dirname+'/height16-candidate-screening.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
module.exports={prioritize,recommend,screen};
