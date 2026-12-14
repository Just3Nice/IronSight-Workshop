'use strict';
const R=require('./surface-reprojection.cjs'),F=require('./surface-reprojection-fixture.cjs'),{caseAudit,runAudit}=require('./height16-real-resolution-audit.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const {source,target,plan}=F(R),snapshot=JSON.stringify({source,target,plan});
 const a=caseAudit(source,target,plan,32),b=caseAudit(source,target,plan,64);
 ok(a.reason===null&&a.geometry===1024&&a.accepted===900&&a.previewComparable===784,'small plane control');
 ok(b.reason===null&&b.geometry===4096&&b.accepted===3844&&b.previewComparable===3600,'larger plane control');
 ok(a.edges===1740&&b.edges===7564&&a.components===1&&b.components===1,'edge counts');
 ok(a.high16Passed&&b.high16Passed&&a.high16.residual<1e-9&&b.high16.residual<1e-9,'precision gate');
 ok(b.acceptedOfGeometry===3844/4096&&b.previewOfGeometry===3600/4096&&b.previewOfAtlas===3600/4096,'separate coverage denominators');
 ok(b.candidates===b.accepted+Object.values(b.rejected).reduce((s,v)=>s+v,0),'all candidates accounted for');
 ok(b.parts.length===1&&b.parts[0].accepted===b.accepted,'per-part diagnostics');
 ok(b.automaticApplication===false&&JSON.stringify({source,target,plan})===snapshot,'read-only');
 const refused=caseAudit(source,target,plan,1024);
 ok(refused.reason==='preview-resolution-limit'&&!('geometry' in refused)&&refused.automaticApplication===false,'1024 refused before bake');
 const mapped=runAudit({meta:{uvDivisor:1024},source,target},[32]);
 ok(mapped.rows[0].previewComparable===784&&mapped.models[0]===source.id,'surface ranking control');
 let failed=false;try{runAudit({meta:{uvDivisor:2048},source,target},[32])}catch(e){failed=true}ok(failed,'wrong fixture layout refused');
 const steep={id:'height-ramp',kind:'height',component:'r',width:2,height:2,data:Uint8Array.from([0,0,0,255,255,255,255,255,0,0,0,255,255,255,255,255])};
 const c=caseAudit(source,target,plan,64,steep);
 ok(c.previewComparable===(c.high16Passed?c.comparable:0)&&c.automaticApplication===false,'quality failure cannot authorize preview or writeback');
 return {assertions,controls:[a,b].map(({size,geometry,accepted,previewComparable,high16})=>({size,geometry,accepted,previewComparable,high16})),steep:{reason:c.reason,high16Passed:c.high16Passed,previewComparable:c.previewComparable}};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
