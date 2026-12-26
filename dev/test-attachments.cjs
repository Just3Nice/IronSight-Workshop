'use strict';
function suite(A){let count=0;function ok(v,label){if(!v)throw Error("FAIL "+label);count++}function bad(fn,label){let threw=false;try{fn()}catch{threw=true}ok(threw,label)}const manual={kind:"manual"},socket={kind:"socket",socketId:"fixture_socket",evidence:"synthetic fixture only"};const limits={positionMin:[-2,-2,-2],positionMax:[2,2,2],scaleMin:[.5,.5,.5],scaleMax:[2,2,2],allowRotation:true};const rule={hostAssetId:"fixture_host",moduleAssetId:"fixture_module",mountType:"fixture_mount",source:manual,limits};const d={format:"workshop-attachments",version:1,hostDocumentId:"host_doc",hostAssetId:"fixture_host",compatibility:[rule],placements:[]};const t={position:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]},p={id:"placement_1",moduleDocumentId:"module_doc",moduleAssetId:"fixture_module",mountType:"fixture_mount",source:manual,transform:t};const copy=JSON.stringify(d);const a=A.add(d,p);ok(JSON.stringify(d)===copy,"source immutable");ok(a.placements.length===1,"add");ok(A.serialize(A.parse(A.serialize(a)))===A.serialize(a),"round trip");const b=A.reposition(a,p.id,{...t,position:[1,0,0]});ok(b.placements[0].transform.position[0]===1&&a.placements[0].transform.position[0]===0,"immutable reposition");ok(A.remove(b,p.id).placements.length===0,"remove");ok(A.exportLoss(a)[0].targets.includes("IRC2")&&A.exportLoss(d).length===0,"loss reporting");ok(A.matrix(t).join(",")==="1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1","identity matrix");const m=A.matrix({position:[1,2,3],rotation:[0,0,Math.SQRT1_2,Math.SQRT1_2],scale:[2,1,1]});ok(Math.abs(m[0])<1e-6&&Math.abs(m[1]-2)<1e-6&&m.slice(12).join(",")==="1,2,3,1","column-major rotation and translation");bad(()=>A.add(a,p),"duplicate placement");bad(()=>A.add(d,{...p,moduleDocumentId:"host_doc"}),"recursive doc");bad(()=>A.add(d,{...p,moduleAssetId:"unlisted"}),"unknown asset");bad(()=>A.add(d,{...p,transform:{...t,position:[3,0,0]}}),"position bounds");bad(()=>A.add(d,{...p,transform:{...t,scale:[0,1,1]}}),"zero scale");bad(()=>A.add(d,{...p,transform:{...t,rotation:[0,0,0,2]}}),"unnormalized quaternion");bad(()=>A.add(d,{...p,transform:{...t,position:[NaN,0,0]}}),"NaN");bad(()=>A.add(d,{...p,source:socket}),"unverified socket");bad(()=>A.parse(" ".repeat(262145)),"size guard");bad(()=>A.validated({...d,version:2}),"future version");bad(()=>A.validated({...d,unexpected:1}),"unexpected fields");bad(()=>A.validated({...d,compatibility:[rule,rule]}),"duplicate rule");bad(()=>A.validated({...d,compatibility:[{...rule,hostAssetId:"foreign"}]}),"wrong host");const sd={...d,compatibility:[{...rule,source:socket}]},sp={...p,source:socket};ok(A.add(sd,sp).placements[0].source.evidence===socket.evidence,"source retained");bad(()=>A.add(A.add(sd,sp),{...sp,id:"p2",moduleDocumentId:"m2"}),"socket occupancy");bad(()=>A.add(sd,{...sp,source:{...socket,evidence:"other"}}),"socket evidence mismatch");bad(()=>A.reposition(a,"missing",t),"unknown placement");bad(()=>A.add({...d,compatibility:[{...rule,limits:{...limits,allowRotation:false}}]},{...p,transform:{...t,rotation:[0,0,1,0]}}),"rotation policy");const other={...d,hostDocumentId:"other_host_doc"};ok(A.add(other,{...p,moduleDocumentId:"other_module_doc"}).hostDocumentId==="other_host_doc","reuse asset separate document");return count}

function regression(A){
  let checks=suite(A);
  function check(b,label){if(!b)throw Error(label);checks++;}
  function reject(f,label,expected){
    let error;
    try{f()}catch(e){error=e}
    check(error&&error.message===expected,label);
  }
  const compatibility = Array.from({ length: 128 }, (_, i) => ({
  hostAssetId: 'host', moduleAssetId: 'mod' + i, mountType: 'scope',
  source: { kind: 'socket', socketId: 's' + i,
    evidence: 'x' + String.fromCharCode(1).repeat(511) },
  limits: { positionMin: [-2,-2,-2], positionMax: [2,2,2],
    scaleMin: [0.5,0.5,0.5], scaleMax: [2,2,2], allowRotation: true }
}));
const fixture = { format: 'workshop-attachments', version: 1,
  hostDocumentId: 'hd', hostAssetId: 'host', compatibility, placements: [] };

  const limit='attachment sidecar too large';
  reject(()=>A.serialize(fixture),'escape expansion before publication',limit);
  const sample={...fixture,compatibility:fixture.compatibility.slice(0,1)};
  const raw=A.serialize(sample);
  const exact=raw.padEnd(A.MAX_CHARS);
  check(A.serialize(A.parse(exact))===raw,'read boundary');
  reject(()=>A.parse(exact+' '),'read past boundary',limit);
  reject(()=>A.parse(raw.replace('"version":1','"version":2,"version":1')),'duplicate key','duplicate');
  reject(()=>A.parse(raw.replace('"version":1','"vers\\u0069on":2,"version":1')),'escaped duplicate','duplicate');
  const compact=JSON.stringify(A.validated(fixture));
  let reduce=compact.length-A.MAX_CHARS;
  for(const rule of fixture.compatibility){
    const delta=Math.min(511*6,reduce);
    if(!delta)break;
    const left=511*6-delta;
    rule.source.evidence='x'+String.fromCharCode(1).repeat(Math.floor(left/6))+'y'.repeat(left%6);
    reduce-=delta;
  }
  const wire=A.serialize(fixture);
  check(wire.length===A.MAX_CHARS&&A.serialize(A.parse(wire))===wire,'full write boundary');
  const prior=A.parse(wire);
  fixture.compatibility[0].source.evidence+='a';
  reject(()=>A.serialize(fixture),'one extra character must not be written',limit);
  check(A.serialize(prior)===wire,'previous value still readable');
  return checks;
}
if(typeof module!=='undefined'&&require.main===module)console.log('PASS',regression(require('../studio/attachments.js')),'placement checks');
