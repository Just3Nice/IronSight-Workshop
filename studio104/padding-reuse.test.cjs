'use strict';
function suite(Q,R,M,F){let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);let seed=1749;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(const [w,h] of [[1,1],[1,29],[31,1],[23,41],[37,33]])for(const radius of [0,1,4,8])for(const rows of [1,7,128]){
  const len=w*h,ws=Q.createBandPadding(w,h,radius,rows);
  for(let channel=0;channel<3;channel++){const data=new Uint8Array(len*4),coverage=new Uint8Array(len),status=new Uint8Array(len),owners=new Uint16Array(len);for(let i=0;i<len;i++){const k=rand();if(k<.18){coverage[i]=status[i]=1;owners[i]=Math.floor(rand()*4);data.set([owners[i]*51,channel*20+Math.floor(rand()*3),90,i%3?255:0],i*4)}else if(k<.35)status[i]=6;else if(k<.4)data[i*4]=51}
   const reference=Q.pad(data,coverage,Uint8Array.from(status,v=>v?1:0),owners,w,h,radius),input=data.slice(),mask=new Uint8Array(len).fill(255),actual=ws.apply(input,coverage,status,owners,mask);
   ok(eq(reference.data,actual.data),'RGBA parity');ok(eq(reference.paddingMask,mask),'mask parity');ok(reference.paddedTexels===actual.paddedTexels&&reference.paddingConflicts===actual.paddingConflicts,'count parity');ok(actual.data===input&&actual.paddingMask===mask,'owned outputs');}
  const s=ws.stats();ok(s.allocations===8&&s.calls===3&&s.passes===(radius?Math.ceil(h/rows)*3:0),'fixed allocations across channels');ok(s.bytes===23*w*Math.min(rows+2*radius,h),'bounded scratch bytes');
 }
 const f=F(R),t={...f.target,parts:[{...f.target.parts[0],uv:f.target.parts[0].uv.map(v=>v*.5+.25)}]},channels=Array.from({length:6},(_,i)=>({...f.texture,id:'layer'+i,kind:'baseColor'})),a=M.bake(f.source,t,f.plan,channels,63,67,{padding:8,seamBlend:true}),b=M.bakeBanded(f.source,t,f.plan,channels,63,67,{padding:8,seamBlend:true},()=>{},7);
 for(let i=0;i<6;i++){ok(eq(a.outputs[i].data,b.outputs[i].data),'material parity');ok(eq(a.outputs[i].coverage,b.outputs[i].coverage)&&eq(a.outputs[i].paddingMask,b.outputs[i].paddingMask),'material masks');ok(JSON.stringify(a.outputs[i].report)===JSON.stringify(b.outputs[i].report),'material counts')}
 ok(b.report.paddingWorkspace.calls===6&&b.report.paddingWorkspace.allocations===8&&b.report.paddingWorkspace.passes===60,'one workspace for entire bake');return n}
console.log('PASS '+suite(require('./texture-quality.cjs'),require('./surface-reprojection.cjs'),require('./material-transfer.cjs'),require('./surface-reprojection-fixture.cjs'))+' reusable padding assertions');
