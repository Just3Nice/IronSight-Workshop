'use strict';
function fixture(A){
 const part=(id,role,split=false,z=0,normal=[0,0,1])=>{const pos=[0,0,z,1,0,z,1,1,z,0,1,z],uv=[0,0,1,0,1,1,0,1],idx=split?[0,1,4,1,2,4,2,3,4,3,0,4]:[0,1,2,0,2,3];if(split){pos.push(.5,.5,z);uv.push(.5,.5)}return {id,role,pos,uv,idx,nrm:Array.from({length:pos.length/3},()=>normal).flat()}};
 const source={id:'source',parts:[part('s-main','main')]},target={id:'target',parts:[part('t-main','main',true)]};
 const plan={format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs:[{sourcePart:'s-main',targetPart:'t-main',confirmed:true,evidence:'synthetic aligned planes',settings:A.defaults()}],exclusions:[]};
 const texture={width:8,height:8,data:Uint8Array.from({length:256},(_,i)=>i%4===3?255:(i%4===0?Math.floor(i/4)%8*30:i%4===1?Math.floor(i/32)*30:90))};return {part,source,target,plan,texture}
}
function suite(A){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m),bad=(f,m)=>{let b=false;try{f()}catch{b=true}ok(b,m)};
 const {part,source,target,plan,texture}=fixture(A),bake=(s=source,t=target,p=plan)=>A.bake(s,t,p,texture,8,8),a=bake();
 eq(a.report.acceptedTexels,64,'unequal topology full coverage');eq(Array.from(a.pixels),Array.from(texture.data),'exact texture reconstruction');eq(a.report.coverageOfOccupied,1,'occupied coverage');ok(a.confidence.every(v=>v===255),'exact confidence');eq(a.report.counts.overlap,0,'shared edges not conflicts');
 const nearEdge={...target,parts:[part('t-main','main',true,.04)]};const edge=A.bake(source,nearEdge,plan,texture,96,96);eq(edge.report.acceptedTexels,9216,'continuous shared edge no false ambiguity');eq(edge.report.counts.ambiguous,0,'adjacent edge not competing UV');
 const distant={...target,parts:[part('t-main','main',true,.2)]};eq(bake(source,distant).report.counts.distance,64,'distance rejection');
 const aligned=JSON.parse(JSON.stringify(plan));aligned.pairs[0].settings.translation=[0,0,-.2];eq(bake(source,distant,aligned).report.acceptedTexels,64,'manual alignment recovers');
 const opposite={...target,parts:[part('t-main','main',true,0,[0,0,-1])]};eq(bake(source,opposite).report.counts.normal,64,'opposite normals rejected');
 const p2=JSON.parse(JSON.stringify(plan));p2.exclusions=[{targetPart:'t-main',bounds:[0,0,.5,.5]}];eq(bake(source,target,p2).report.counts.excluded,16,'manual exclusion');eq(bake(source,target,p2).report.acceptedTexels,48,'exclusion coverage');
 const p3={...plan,pairs:[]};eq(bake(source,target,p3).report.counts.unmatched,64,'unmatched explicit');eq(bake(source,target,p3).report.unmatchedTarget,['t-main'],'unmatched ID');
 const p4=JSON.parse(JSON.stringify(plan));p4.pairs[0].settings.uvOffset=[.5,0];eq(bake(source,target,p4).report.counts.uv,32,'UV correction out of atlas rejected');
 const p5=JSON.parse(JSON.stringify(plan));p5.pairs[0].settings.maxDistance=.3;const near=bake(source,distant,p5);eq(near.report.acceptedTexels,64,'distance threshold');ok(near.report.meanConfidence<.4&&near.report.meanConfidence>.3,'confidence reflects distance');
 const duplicate=part('s-main','main');duplicate.pos.push(...duplicate.pos);duplicate.nrm.push(...duplicate.nrm);duplicate.uv.push(...duplicate.uv.map((v,i)=>i%2?v:1-v));duplicate.idx.push(4,5,6,4,6,7);const ambiguous=bake({...source,parts:[duplicate]});eq(ambiguous.report.counts.ambiguous,64,'coincident different UV rejected');
 const overlapTarget={...target,parts:[...target.parts,part('other','main',true)]};eq(bake(source,overlapTarget).report.counts.overlap,64,'mapped vs unmatched overlap cleared');
 const h=A.history(source,target,plan);ok(h.commit(p2),'commit');eq(h.get().exclusions.length,1,'history state');ok(h.undo(),'undo');eq(h.get().exclusions.length,0,'undo exclusion');ok(h.redo(),'redo');eq(h.get().exclusions.length,1,'redo exclusion');h.undo();h.commit(p4);eq(h.state().redo,0,'new edit clears redo');const snapshot=h.get();snapshot.pairs[0].settings.scale=9;eq(h.get().pairs[0].settings.scale,1,'history copy');eq(A.parse(source,target,JSON.stringify(A.plan(source,target,plan))),A.plan(source,target,plan),'sidecar round trip');
 bad(()=>A.plan(source,target,{...plan,targetId:'other'}),'wrong identity');bad(()=>A.plan(source,target,{...plan,pairs:[{...plan.pairs[0],confirmed:false}]}),'unconfirmed');bad(()=>A.plan(source,target,{...plan,pairs:[...plan.pairs,...plan.pairs]}),'duplicate');bad(()=>A.plan(source,target,{...plan,pairs:[{...plan.pairs[0],settings:{...A.defaults(),scale:0}}]}),'bad scale');bad(()=>A.bake(source,target,plan,texture,1025,8),'output limit');bad(()=>A.plan(source,{...target,parts:[part('t-main','extra',true)]},plan),'role mismatch');bad(()=>A.parse(source,target,' '.repeat(1048577)),'input limit');eq(source.parts[0].pos[0],0,'source preserved');return n
}
console.log('PASS '+suite(require('./surface-reprojection.cjs'))+' reprojection assertions');
