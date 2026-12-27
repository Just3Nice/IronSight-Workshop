async function testMap(){
  const {S,Local,LabMap,select,undo,redo,projectDoc,setMode,tc,commit,exportGlb}=Q;
  const {ok,eq,ui,bad,close,files,pack,find,json,glb,makeModel,failExport,race,b64,file}=await commonChecks();
  const passed=[];
  const done=label=>{if(bad())throw Error(close());passed.push(label);};
  const testDoc=(name='Test')=>({name,format:'ironsight-map',version:1,groups:{g1:'both'},pieces:[],objects:[
    {type:'brush',id:'o1',group:'g1',ref:'box',name:'one',size:[2,1,1],pos:[-100,0,0]},
    {type:'brush',id:'o2',group:'g1',ref:'wall',name:'two',size:[2,1,1],pos:[100,0,0]},
    {type:'brush',id:'o3',ref:'floor',name:'fixed',locked:true,size:[5,1,5],pos:[0,-200,0]},
    {type:'brush',id:'o4',ref:'box',name:'hidden',hidden:true,size:[1,1,1],pos:[0,500,0]}]});
  const load=doc=>LabMap.open(file(doc,'map'));
  const list=()=>projectDoc().objects.map(d=>d.pos);
  const checkOpen=async d=>{await load(d);ok(!bad()&&S.name===d.name,'open '+S.name+' '+close());};
  await checkOpen(testDoc());
  const op=()=>select(['o1','o2','o3']);
  op();
  const start=list();
  const buttons=Array.from(document.querySelectorAll('button')).filter(x=>/^[XYZ][+−]$/.test(x.textContent));
  ok(buttons.length>=6,'missing axes');
  const angle=document.querySelector('input[type="number"][aria-label*="°"]');ok(angle,'angle field');
  angle.value=90;
  buttons.find(b=>b.textContent==='Z+').click();
  eq(list(),[[0,-100,0],[0,100,0],[0,-200,0],[0,500,0]],'Z pivot, locked');
  undo();eq(list(),start,'undo rotation');redo();eq(list()[0],[0,-100,0],'redo rotation');
  LabMap.rotate(90,'x');eq(list()[0],[0,0,-100],'X rotation');
  LabMap.rotate(90,'y');eq(list()[0],[-100,0,0],'Y rotation');
  done('XYZ buttons, pivot, lock, undo, redo');
  const move=(mode,modify)=>{
    setMode(mode);tc.dispatchEvent({type:'dragging-changed',value:true});modify(tc.object);
    tc.dispatchEvent({type:'objectChange'});tc.dispatchEvent({type:'dragging-changed',value:false});
  };
  move('move',o=>o.position.set(5,1.25,-2));eq(list()[0],[400,125,-200],'move');
  move('scale',o=>o.scale.set(1,1.5,1));eq(list()[1],[650,125,-200],'scale position');
  eq(projectDoc().objects.map(d=>d.scale),[1.5,1.5,1,1],'uniform scaling');
  move('rotate',o=>o.rotation.z=Math.PI/2);
  eq(list(),[[500,-25,-200],[500,275,-200],[0,-200,0],[0,500,0]],'rotation handle');
  const doc=projectDoc();
  for(const d of doc.objects){
    const g=S.objs.get(d.id).g;
    eq(g.position.toArray(),d.pos.map(v=>v/100),'cm to m');
    eq(g.scale.toArray(),Array(3).fill(d.scale),'scale and scene');
    const deg=new THREE.Euler(...d.rot.map(THREE.MathUtils.degToRad),'YXZ');
    ok(g.quaternion.angleTo(new THREE.Quaternion().setFromEuler(deg))<1e-6,'saved angle');
  }
  done('handles, cm, degrees, uniform resize');
  await race(exportGlb,()=>LabMap.rotate(90,'x'));
  const z=pack(),frozen=json(z,'.map.json'),root=await glb(z);
  eq(frozen.objects.map(d=>d.pos),doc.objects.map((d,i)=>[[500,-25,-200],[500,275,-200],[0,-200,0],[0,500,0]][i]),'ZIP snapshot');
  const nodes=[];root.traverse(x=>{if(x.userData.pos_cm)nodes.push(x);});
  eq(nodes.length,3,'visible meshes');
  nodes.forEach((x,i)=>{
    eq(x.position.toArray(),frozen.objects[i].pos.map(v=>v/100),'GLB coordinates');
    eq(x.userData.rot_deg,frozen.objects[i].rot,'GLB metadata');
  });
  await failExport(exportGlb);
  done('snapshot, GLB readback, visibility, failed GLB');
  const withAsset=testDoc('Embedded');withAsset.imports={i1:{name:'Blocks',glb:b64(await makeModel()),cat:'Box'}};
  withAsset.objects.push({id:'o5',type:'import',ref:'i1',name:'copy',pos:[10,20,30]});
  await checkOpen(withAsset);
  const saved=S.imports.get('i1'),rows=S.objs,past=S.hist.length;
  ok(saved&&S.savedAt===null,'embedded model and autosave');
  for(const [id,mutate] of [
    ['broken GLB',d=>d.imports.i1.glb='AAAA'],
    ['missing import',d=>d.imports={}],
    ['duplicate id',d=>d.objects[1].id='o1'],
    ['broken group',d=>d.objects[1].group='unknown'],
    ['bad position',d=>d.objects[0].pos=[1,null,3]],
    ['zero size',d=>d.objects[0].size=[0,1,1]],
    ['unknown top level',d=>d.rules={new:1}],
    ['unknown asset settings',d=>d.imports.i1.lod=2],
    ['future version',d=>d.version=2]
  ]){
    const wrong=structuredClone(withAsset);mutate(wrong);
    await load(wrong);
    ok(bad(),'accepted '+id);close();
    ok(S.objs===rows&&S.imports.get('i1')===saved&&S.hist.length===past,'state lost '+id);
  }
  done('rejected 9 invalid or unsupported maps without dropping assets or history');
  await checkOpen(testDoc('Next'));
  undo();ok(S.imports.get('i1')===saved&&S.name==='Embedded','undo across open');
  redo();ok(!S.imports.size&&S.name==='Next','redo across open');
  undo();ok(S.imports.get('i1')===saved,'repeated undo');
  await exportGlb();ok(!bad(),'export embedded '+close());
  const embedded=json(pack(),'.map.json');eq(embedded.imports.i1.glb,withAsset.imports.i1.glb,'embedded GLB bytes');
  await glb(pack());
  done('embedded GLB, project switch, undo, redo, re-export');
  const pieces1=testDoc('First kit'),pieces2=testDoc('Second kit');
  const unit={type:'brush',ref:'wall',pos:[7,2,3]};
  pieces1.pieces=[{id:'same',name:'Red',objs:[unit]}];
  pieces2.pieces=[{id:'same',name:'Blue',objs:[{...unit,ref:'ramp'}]}];
  await checkOpen(pieces1);await checkOpen(pieces2);
  eq(projectDoc().pieces,pieces2.pieces,'same ID from another map leaked');
  undo();eq(projectDoc().pieces,pieces1.pieces,'undo across piece IDs');
  redo();eq(projectDoc().pieces,pieces2.pieces,'redo across piece IDs');
  await checkOpen(testDoc('Empty kit'));
  ok(!projectDoc().pieces.length&&LabMap.allPieces().length>0,'global collection crossed into unrelated map');
  await exportGlb();eq(json(pack(),'.map.json').pieces,[],'global collection in export');
  const userPiece={id:'user',name:'Corner',objs:[unit]};
  LabMap.addPiece(userPiece);eq(projectDoc().pieces,[userPiece],'new piece');
  LabMap.dropPiece(userPiece);eq(projectDoc().pieces,[],'drop piece');
  undo();eq(projectDoc().pieces,[userPiece],'piece undo');
  await checkOpen(withAsset);
  Q.CMD.new();
  const confirmNew=[...ui('infoB').querySelectorAll('button')].find(x=>x.classList.contains('primary'))||ui('infoB').querySelector('button');
  confirmNew.click();
  ok(!S.objs.size&&!S.imports.size,'New map kept old GLB');
  undo();ok(S.imports.has('i1')&&S.objs.size===withAsset.objects.length,'Undo New dropped imports');
  redo();ok(!S.imports.size&&!S.objs.size,'Redo new carried over imports');
  done('browser pieces stay separate, same-ID kits, New map and Undo restore only the project assets');
  const missing=testDoc('Unknown');
  missing.objects.push({id:'o5',type:'model',ref:'missing',name:'unknown',pos:[0,0,0]});
  await checkOpen(missing);
  const prev=files.length;await exportGlb();
  ok(bad()&&files.length===prev,'placeholder exported');close();
  done('placeholder export blocked');
  await checkOpen(testDoc('Edit while opening'));
  const original=Local.project;
  Local.project=async()=>{commit(()=>{S.name='Edited';});return testDoc('Discarded');};
  try{await load(testDoc('New'));ok(bad()&&S.name==='Edited','async conflict');close();}
  finally{Local.project=original;}
  done('concurrent edits survive opening');
  const templ=testDoc('Resize');
  templ.objects=['box','wall','floor','ramp','stairs','cyl','door','cover'].map((ref,i)=>({
    id:'o'+(i+10),type:'brush',name:ref,ref,size:[2,2,2],pos:[i*170,123,481],rot:[17,42,-36],scale:1.27
  }));
  templ.objects.at(-1).locked=true;
  await checkOpen(templ);
  const ids=templ.objects.map(x=>x.id);select(ids);
  ui('lab-group-color').value='#d47347';ui('lab-group-apply').click();
  eq(projectDoc().objects.map(d=>d.color||''),[...Array(7).fill('#d47347'),''],'batch colour skips locked');
  undo();ok(projectDoc().objects.every(d=>!d.color),'batch undo');redo();
  done('one-step multi-colour edit skips locked blocks');
  commit(()=>{S.objs.get(ids[7]).d.locked=false;});
  for(const id of ids){
    select([id]);
    const d=S.objs.get(id).d;
    for(let k=0;k<3;k++){
      const axis='XYZ'[k],side=(ids.indexOf(id)+k)%3-1;
      const b=document.querySelector('.lab-anchor button[data-axis="'+axis+'"][data-pin="'+side+'"]');
      ok(b,'no pin for '+d.ref);b.click();
      ok(b.getAttribute('aria-pressed')==='true','pin selection');
      const anchor=()=>{
        const m=S.objs.get(id).g.children[0];m.updateWorldMatrix(true,false);
        m.geometry.computeBoundingBox();
        const box=m.geometry.boundingBox,loc=box.getCenter(new THREE.Vector3());
        if(side)loc.setComponent(k,(side<0?box.min:box.max).getComponent(k));
        return loc.applyMatrix4(m.matrixWorld);
      };
      const before=anchor();
      LabMap.resizeBrush(d,k,325+k*12);
      ok(anchor().distanceTo(before)<0.0009,'anchor drift '+d.ref+' '+k);
    }
    eq(d.size,[3.25,3.37,3.49],'local dimensions');
  }
  const stable=structuredClone(projectDoc().objects);
  undo();redo();
  eq(projectDoc().objects,stable,'size history');
  await exportGlb();
  eq(json(pack(),'.map.json').objects,stable,'size export');
  done('24 anchored changes on eight rotated, scaled brush types');
  return passed;
}
