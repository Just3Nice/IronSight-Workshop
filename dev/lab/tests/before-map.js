// Synthetic captures against the pinned unmodified program. Only I/O is stubbed.
window.beforeMap=async()=>{
  const seen=[],check=(ok,key)=>{if(!ok)throw Error('Did not reproduce '+key);seen.push(key);};
  const [a,b]=[...S.objs.values()].slice(0,2);
  select([a.d.id,b.d.id]);setMode('rotate');
  const initial=b.g.position.clone(),q=b.g.quaternion.clone();
  tc.dispatchEvent({type:'dragging-changed',value:true});
  tc.object.rotation.x+=.4;tc.dispatchEvent({type:'objectChange'});
  tc.dispatchEvent({type:'dragging-changed',value:false});
  check(b.g.position.equals(initial)&&b.g.quaternion.equals(q),'group handle affects only first member');
  const make=async()=>{
    const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()));
    return await new Promise((ok,no)=>new THREE.GLTFExporter().parse(g,ok,no,{binary:true}));
  };
  const model=await make();
  await addImport('asset','Boxes',model,'demo');
  S.pieces.push({id:'same',name:'First',objs:[]});
  CMD.new();$('#infoB .primary').click();
  check(!S.objs.size&&projectDoc().imports.asset?.glb===bufToB64(model),'New map includes prior GLB');
  check(projectDoc().pieces.some(pc=>pc.name==='First'),'New map includes prior browser piece');
  undo();
  const file=new File([JSON.stringify({format:'ironsight-map',version:1,objects:[],imports:{broken:{glb:'AAAA'}}})],'bad.map.json');
  const input=$('#openFile'),dt=new DataTransfer();dt.items.add(file);
  input.files=dt.files;input.dispatchEvent(new Event('change'));
  for(let i=0;i<100&&!$('#dInfo').open;i++)await new Promise(r=>setTimeout(r,10));
  check($('#dInfo').open&&S.imports.size===0&&S.objs.size>0,'rejected import discards current assets');
  return seen;
};
