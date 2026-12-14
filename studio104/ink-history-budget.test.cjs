'use strict';
function suite(H){let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},canvas=(w=10,h=w)=>({width:w,height:h}),layer=(c,m=null,maps={})=>({canvas:c,mask:m,mat:{maps}}),snap=(...ls)=>({stack:ls.map(ref=>({ref,data:{...ref}}))}),stroke=(l,w=2,h=w)=>({layer:l,target:'canvas',img:{width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}),a=canvas(),m=canvas(5),p=canvas(3),l=layer(a,m,{AO:p}),old=layer(canvas(20),canvas(2),{Normal:canvas(4)});
 let u=[snap(l),snap(l)],r=[snap(l)],v=H.trim([l],u,r,0,30);ok(v.historyBytes===0&&v.liveRasterBytes===536,'live maps counted once');ok(u.length===2&&r.length===1,'shared live canvases free in history');
 u=[snap(old),snap(old),snap(old)];r=[snap(old)];v=H.trim([l],u,r,2000,30);ok(v.historyBytes===1680&&u.length===3&&r.length===1,'historical raster references deduplicated across both stacks');
 const s=stroke(l),s2=stroke(l);u=[s,s,s2];r=[s];v=H.trim([l],u,r,32,30);ok(v.historyBytes===32&&u.length===3&&r.length===1,'duplicate cropped buffers counted once');
 u=[stroke(l,10),stroke(l,10),stroke(l,10)];r=[stroke(l,10),stroke(l,10)];const nearestU=u.at(-1),nearestR=r.at(-1);v=H.trim([l],u,r,500,30);ok(v.overBudget&&v.historyBytes===800,'nearest operations protected even over cap');ok(u.length===1&&r.length===1&&u[0]===nearestU&&r[0]===nearestR,'nearest steps retained');ok(v.droppedUndo===2&&v.droppedRedo===1,'pruned distant steps');
 const distant=stroke(l,1),large=stroke(l,20),near=stroke(l,1);u=[distant,large,near];r=[];v=H.trim([l],u,r,100,30);ok(u.length===1&&u[0]===near,'do not skip expensive intervening step');
 u=Array.from({length:30},()=>snap(l));r=Array.from({length:30},()=>snap(l));v=H.trim([l],u,r);ok(v.undo+v.redo===30,'combined step cap');ok(u.length===15&&r.length===15,'balanced nearest sides');
 const shared=canvas(10),ref=layer(shared),past=layer(canvas(8));u=[{stack:[{ref,data:past}]}];r=[];v=H.trim([],u,r);ok(v.historyBytes===656,'snapshot ref and historical data both accounted');
 u=[];r=[stroke(old,1)];v=H.trim([l],u,r);ok(v.historyBytes===1684,'removed stroke layer counted');
 u=[snap(old),snap(l)];r=[];v=H.trim([l],u,r,0);ok(u.length===1&&v.historyBytes===0,'obsolete references dropped');
 ok(H.LIMIT===200000000&&H.STEPS===30,'previous nominal limits');return n}
console.log('PASS '+suite(require('./ink-history-budget.cjs'))+' ink history accounting assertions');
