// No test input has come from a player. Run in the scope of the exact source.
window.before=async()=>{
  const notes=[],assert=(x,id)=>{if(!x)throw Error('Expected stock reproduction '+id);notes.push(id);};
  const files=[];
  download=async(name,data)=>{files.push({name,data});return true;};
  const root=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:0x148e93});
  mat.name='layer A';
  for(let i=0;i<2;i++){
    const m=new THREE.Mesh(new THREE.BoxGeometry(1+i,0.5,0.5),mat);
    m.name='Block'+i;m.position.x=i*3;root.add(m);
  }
  S.res=128;
  const buf=await exportGlbBuf(root);
  const load=async()=>{await importModel(new File([buf],'Metal-Facet.glb'));S.dirty=false;};
  await load();
  // The old bundles use opaque, grayscale coverage images. Compositing
  // destination-in directly ignores black and white whenever both are opaque.
  const coverage=makeCanvas(64),gx=coverage.getContext('2d');
  gx.fillStyle='#000';gx.fillRect(0,0,32,64);gx.fillStyle='#fff';gx.fillRect(32,0,32,64);
  const probe=newSlot({mask:coverage,baseColor:'#000000'});
  probe.layers.push({type:'fill',visible:true,color:'#ffffff',opacity:1,where:'camo'});
  const cx=makeCanvas(64).getContext('2d');composeTo(probe,cx,64);
  assert(cx.getImageData(1,1,1,1).data[0]===255&&cx.getImageData(62,1,1,1).data[0]===255,'opaque mask paints both halves');
  probe.tex.dispose();probe.mat.dispose();
  const original=S.model;
  assert(inTri(.95,.95,[.1,.1,.1,.1,.1,.1]),'A05 flat UV counted');
  setTool('paint');
  const stamp0=stamp;let n=0;stamp=()=>n++;
  strokeStart(paintTarget(true),slot());
  strokeTo({x:.2,y:.2,slot:0,island:1},'last');strokeTo({x:.25,y:.2,slot:0,island:2},'last');
  assert(n>2,'A06 disconnected brush bridge');stamp=stamp0;strokeCancel();
  const L=paintTarget(true).L;L.lmask=newMask(true);
  CMD.copyskin();CMD.pasteskin();
  assert(slot().layers.at(-1).lmask===L.lmask,'A04 mask aliases');
  await saveProject();
  undo();assert(!S.dirty,'A03 undo not marked');
  redo();const oldDownload=download;
  download=async()=>{commitProps(()=>{slot().layers.at(-1).opacity=.43;});return true;};
  await saveProject();download=oldDownload;
  assert(!S.dirty,'A03 stale save cleared change');
  const d=projectDoc(true),s=slot().id,old=S.hist;
  const invalid=structuredClone(d);invalid.model={kind:'game',id:'not-there'};
  invalid.slots[0].layers[0].name='foreign';
  await openDoc(invalid);
  assert(S.model===original&&slot().layers[0].name==='foreign'&&!S.hist.length,'A01 unknown ID replaced layers');
  await openDoc(d);
  assert(old.length>0&&slot().id!==s&&!old.some(e=>e.slot===slot().id),'A02 old slot history orphaned');
  setExplode(0);await exportObj();
  const obj=()=>new TextDecoder().decode(files.at(-1).data);
  const before=obj();
  setExplode(1);await exportObj();assert(before!==obj(),'E07 exploded OBJ');
  const exp=exportGlbBuf;
  exportGlbBuf=async()=>{throw Error('forced')};
  await exportAll();exportGlbBuf=exp;
  assert(!Object.keys(fflate.unzipSync(files.at(-1).data)).some(k=>k.endsWith('.glb')),'R10 ZIP despite GLB failure');
  if($('#dInfo').open)$('#dInfo').close();
  const m=meshes()[0],prior=m.material;
  const render=renderer.render;m.material=[prior,prior];setCompare(true);
  const saved=[...m.material];
  let replaced=false;
  renderer.render=()=>{replaced=Array.isArray(m.material)&&m.material.every(x=>x!==prior);throw Error('forced');};
  try{renderView();}catch{}finally{renderer.render=render;}
  assert(!replaced,'A07 array material comparison');
  assert(renderer.getScissorTest()||m.material!==prior&&!Array.isArray(m.material),'A08 renderer leaked on failure');
  m.material=prior;setCompare(false);renderer.setScissorTest(false);
  return notes;
};
