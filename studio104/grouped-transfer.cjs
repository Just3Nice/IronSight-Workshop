'use strict';
function createGroupedTransfer104(Semantic){
 const check=(v,m)=>{if(!v)throw Error(m)},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function suggest(source,target){const ss=Semantic.describe(source),tt=Semantic.describe(target),rank=Semantic.rank(source,target,{top:10}),by=new Map(ss.map(x=>[x.id,x]));
  return {method:'bounded-neighborhood-group-proposals-v1',sourceId:source.id,targetId:target.id,results:tt.map((t,i)=>{
   const candidates=rank.results[i].candidates.slice(0,5),groups=[],seen=new Set();
   for(const seed of candidates){const a=by.get(seed.sourcePart),compatible=ss.filter(s=>s.area>1e-12&&(t.role==='unknown'||s.role==='unknown'||s.role===t.role));
    const neighbors=compatible.filter(s=>s.id!==a.id&&dist(s.center,t.center)<=Math.max(t.size*.75,.025)&&dist(s.center,a.center)<=Math.max(t.size*.8,.025)).sort((x,y)=>dist(x.center,t.center)-dist(y.center,t.center)||x.id.localeCompare(y.id));
    for(const size of [1,4,8,16]){const members=[a,...neighbors.slice(0,size-1)],ids=members.map(x=>x.id).sort(),key=ids.join('|');if(seen.has(key))continue;seen.add(key);
     const lo=[0,1,2].map(k=>Math.min(...members.map(s=>s.center[k]-s.extent[k]/2))),hi=[0,1,2].map(k=>Math.max(...members.map(s=>s.center[k]+s.extent[k]/2))),center=lo.map((v,k)=>(v+hi[k])/2),extent=hi.map((v,k)=>v-lo[k]),span=Math.max(...extent,1e-8),shape=extent.map(v=>v/span),area=members.reduce((n,s)=>n+s.area,0);
     const score=.4*clamp(1-dist(center,t.center)/.65,0,1)+.25*Math.exp(-Math.abs(Math.log(span/t.size)))+.20*clamp(1-dist(shape,t.shape)/Math.sqrt(3),0,1)+.15*Math.exp(-Math.abs(Math.log(area/Math.max(t.area,1e-12)))/2);
     const scale=clamp(span/t.size,.01,100);groups.push({sourceParts:ids,score,suggestedScale:scale,suggestedTranslation:center.map((v,k)=>v-t.center[k]*scale),roleEvidence:members.every(s=>s.role===t.role&&t.role!=='unknown')?'same-explicit-role':'unknown-role'})
    }
   }
   groups.sort((a,b)=>b.score-a.score||a.sourceParts.join('|').localeCompare(b.sourceParts.join('|')));return {targetPart:t.id,status:groups.length?'review-required':'unmatched',candidates:groups.slice(0,5)}
  }),warnings:['geometric proposals only; no automatic confirmation','group may span unrelated decorative parts','no semantic ground truth or global assignment']}
 }
 return {suggest}
}
const GroupedTransfer104=createGroupedTransfer104(typeof module!=='undefined'?require('./semantic-transfer.cjs'):SemanticTransfer104);
if(typeof module!=='undefined')module.exports=GroupedTransfer104;
