async function testGeometry(){
  const {ui,ok,eq,files,pack,file,json,bad,close,expectReject}=await commonChecks();
  const {LabMap:M,Drawing:D,projectDoc,undo,redo,select,S,exportGlb,Local}=Q;
  const {geometry:G,metrics:A}=D,done=[];
  const doc=()=>{const d=structuredClone(projectDoc());delete d.saved;return d;};
  const row=k=>S.objs.get(k).d;
  const open=async d=>{const result=await M.open(file(d,'map'));ok(result&&!bad(),'opening '+close());};
  const proof=async()=>{
    const p=await M.proof();
    ok(p.audit.status==='passed','failed geometry '+JSON.stringify(p.audit));
    return p;
  };
  const root=async p=>A.load(p.glb);
  const checkTop=async(key,p)=>{
    const obj=await root(p),r=A.top(obj,key);A.dispose(obj);
    ok(r.ok,'top '+JSON.stringify(r));return r;
  };
  const reload=async()=>{
    const d=doc();
    await open(d);eq(doc(),d,'reordered or modified project');
    const n=files.length;await exportGlb();ok(files.length===n+1,'no export '+close());
    const z=pack(),embedded=json(z,'.map.json'),report=json(z,'geometry-check.json');delete embedded.saved;
    eq(embedded,d,'exported project differs');
    ok(report.status==='passed'&&report.checked===report.visible&&!JSON.stringify(report).includes('marker'),'geometry report');
  };
  const read=await D.fixture('group');
  await open(read);const start=doc();
  eq([start.objects.length,Object.keys(start.imports).length],[10,1],'group fixture');
  const ids=start.objects.filter(o=>o.group==='g1').map(o=>o.id);
  const pivot=[0,1,2].map(i=>ids.reduce((n,k)=>n+row(k).pos[i],0)/ids.length);
  const distances=()=>ids.flatMap((k,i)=>ids.slice(i+1).map(b=>Math.hypot(...row(k).pos.map((n,j)=>n-row(b).pos[j]))));
  const before=distances(),atStart=await proof();
  const first=atStart.audit;
  ok(first.hidden===1&&first.locked===1&&first.visible===9&&first.colourChecks===5,'visibility');
  select([...ids,'ground']);
  const moves=[['x',22.5],['y',-31],['z',14.5]];
  for(const [axis,a] of moves)M.rotate(a,axis);
  const changes=doc();
  eq(changes.objects.slice(4),start.objects.slice(4),'changed unrelated object');
  const rigid=Math.max(...distances().map((n,j)=>Math.abs(n-before[j])/100));
  ok(rigid<2e-7,'non-rigid group '+rigid);
  // Independent world-space prediction from every original corner.
  let drift=0;
  for(let i=0;i<4;i++){
    const initial=start.objects[i],changed=row(initial.id);
    const orig=A.expectedBrush(initial,initial.size).points,now=A.expectedBrush(changed,changed.size).points;
    for(const [j,corner] of orig.entries()){
      let p=corner.map((n,k)=>n-pivot[k]/100);
      for(const [axis,deg] of moves){
        const r=[0,0,0];r['xyz'.indexOf(axis)]=deg;
        p=A.position({pos:[0,0,0],rot:r},p);
      }
      drift=Math.max(drift,Math.hypot(...p.map((n,k)=>n+pivot[k]/100-now[j][k])));
    }
  }
  ok(drift<2e-7,'corner drift '+drift);
  for(let i=0;i<3;i++)undo();eq(doc(),start,'three rotations undo');
  for(let i=0;i<3;i++)redo();eq(doc(),changes,'three rotations redo');
  const group=await proof();
  await reload();
  done.push('group and 3 axes, six distances max Δ '+rigid.toExponential(4)+' m, all corners Δ '+drift.toExponential(4)+' m, GLB Δ '+group.audit.maxVertexError.toExponential(4)+' m. 2 spawns, flag, hidden, locked, nested GLB');
  const g=await root(group);
  const tagged=root=>{let list=[];root.traverse(o=>{if(o.userData.mapId)list.push(o);});return list;};
  const nodes=tagged(g)[0].parent.children;
  const check=()=>A.compare(group.doc,g);
  const alone=check();ok(alone.status==='partial'&&alone.checked===5,'non-brush standalone status '+JSON.stringify(alone));
  nodes.reverse();const swapped=check();ok(swapped.reordered&&!swapped.errors.length,'order treated as missing '+JSON.stringify(swapped));nodes.reverse();
  const object=nodes.find(n=>n.userData.mapId==='block-A'),mesh=object.children[0];
  const saved=mesh.position.x;
  mesh.position.x+=.025;
  const shifted=check();
  ok(shifted.errors.some(e=>e.kind==='world'&&e.row===1)&&shifted.maxVertexError>.024,'undetected shift with intact extras');
  mesh.position.x=saved;
  const colour=mesh.material.color.clone();mesh.material.color.set('#ff0033');
  ok(check().errors.some(e=>e.kind==='colour'),'material loss');mesh.material.color.copy(colour);
  object.userData.mapId='block-B';const clash=check();
  ok(clash.errors.some(e=>e.kind==='duplicate')&&clash.errors.some(e=>e.kind==='missing'),'ID matching');
  A.dispose(g);
  done.push('real GLB node order separated from duplicate IDs, missing IDs, wrong colour and 25 mm geometry-only displacement');
  const cut=await D.fixture('cut');
  cut.objects[0].surface='test_surface';
  await open(cut);
  const original=doc(),intact=await root(await proof());ok(!A.top(intact,'cut').ok,'uncut slab accepted');
  A.dispose(intact);
  const p0=row('panel');
  for(const n of [0,400,401,NaN])await expectReject(()=>D.cut(p0,0,n),'bad cut');
  eq(doc(),original,'bad cut changed scene');
  D.cut(p0,0,100);
  const split=doc(),pieces=split.objects;
  eq(pieces.map(d=>d.size),[[1,.32,2],[3,.32,2]],'piece dimensions');
  ok(pieces.every(d=>d.color==='#eb9954'&&d.surface==='test_surface'),'finish lost');
  const cutProof=await proof(),test=await checkTop('cut',cutProof);
  undo();eq(doc(),original,'cut undo');redo();eq(doc(),split,'cut redo');await reload();
  const tilted=structuredClone(cut);
  Object.assign(tilted.objects[0],{scale:1.456,rot:[19,51,13]});
  await open(tilted);
  const [one,two]=D.cut(row('panel'),0,100);
  for(const z of [-1,1])for(const y of [0,.32]){
    const a=A.position(one,[.5,y,z]),b=A.position(two,[-1.5,y,z]);
    ok(Math.hypot(...a.map((x,i)=>x-b[i]))<1e-8,'tilted seam');
  }
  await proof();
  done.push('cut actual GLB top '+test.areas.join(' + ')+' = '+test.total+' m², complete seam, source surface tag + colour, rotated scaled cut, undo/redo');
  await D.openFixture('L');
  const initL=doc(),outline=row('outline'),profile=D.shapeOf(outline);
  eq(profile.points,[[0,0],[400,0],[400,100],[150,100],[150,300],[0,300]],'stored contour');
  const ref=await proof(),measured=await checkTop('L',ref);
  const mutated=await root(ref);mutated.add(mutated.children[0].clone(true));
  const doubled=A.top(mutated,'L');ok(!doubled.ok&&doubled.overlap>6.99,'duplicate L');A.dispose(mutated);
  const alternate=G.preset('L');
  alternate.points=[[0,0],[400,0],[400,175],[0,175]];
  const equalArea=G.build(THREE,alternate);equalArea.position.set(2,0,.875);
  const wrong=A.top(equalArea,'L');ok(!wrong.ok&&wrong.outside>1.8&&Math.abs(wrong.total-7)<1e-5,'filled notch accepted');
  A.dispose(equalArea);
  const move=structuredClone(profile);move.points[2][1]=144;
  await D.draw(move,{edit:outline});
  const updated=doc(),after=await root(await proof());
  const remeasured=A.top(after,'L');A.dispose(after);
  ok(!remeasured.ok&&Math.abs(remeasured.total-G.area(move.points))<.0001,'vertex move');
  undo();eq(doc(),initL,'point undo');await checkTop('L',await proof());
  redo();eq(doc(),updated,'point redo');
  await reload();eq(D.shapeOf(row('outline')),move,'point data after reopen');
  done.push('concave floor '+measured.total+' m², notch '+measured.outside+' m², overlap '+measured.overlap+' m². Duplicate surface and wrong equal-area shape rejected. Moved corner area '+remeasured.total.toFixed(5)+' m²');
  for(const n of [-1,0,2,3.5,65,NaN])await expectReject(()=>G.regular(n),'sides');
  await expectReject(()=>G.check({...profile,points:[[0,0],[50,100],[0,75],[50,0]]}),'self-crossing');
  const custom=[];
  for(const n of [3,64]){
    const poly=G.preset('round',n);
    const item=await D.draw(poly,{origin:[n===3?-400:760,0,0]});
    const expected=.5*n*1.5**2*Math.sin(2*Math.PI/n);
    ok(Math.abs(G.area(poly.points)-expected)<1e-6&&D.shapeOf(item).points.length===n,'regular polygon');
    custom.push(item.id);
  }
  const standing=await D.draw(G.preset('triangle'),{wall:true});
  const shapes=await proof(),actual=await root(shapes);
  const wall=A.sample(tagged(actual).find(o=>o.userData.mapId===standing.id)).m;
  ok(Math.abs(wall.min[1])<1e-5&&Math.abs(wall.max[1]-2.2)<1e-5&&Math.abs(wall.max[2]-wall.min[2]-.14)<1e-5,'wall axes');
  custom.forEach((id,i)=>{
    const node=tagged(actual).find(o=>o.userData.mapId===id),n=[3,64][i];
    const m=A.top(node,'L');
    ok(Math.abs(m.total-.5*n*1.5**2*Math.sin(2*Math.PI/n))<1e-5,'area in GLB '+n);
  });
  A.dispose(actual);
  await reload();
  done.push('triangle wall 2.2 m tall × 0.14 m thick, 3 and 64 actual sides, out-of-range counts rejected, embedded edit data survives export');
  return done;
}
