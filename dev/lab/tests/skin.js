async function testSkin(){
  const {S,Local,LabSkin,EX,CMP,M,holder,meshes,slot,openDoc,geoDoc,exportAll,exportObj,commitProps,renderer,setExplode,setCompare,paintTarget,fillPiece,setTool,setRes,makeCanvas,pushModel,syncUvTris,undo,redo,projectDoc,saveProject}=Q;
  const {ok,eq,bad,close,files,pack,find,json,glb,makeModel,failExport,race,file,expectReject}=await commonChecks();
  const passed=[];
  const done=label=>{if(bad())throw Error(close());passed.push(label);};
  {
    const coverage=makeCanvas(64),gx=coverage.getContext('2d');
    gx.fillStyle='#000';gx.fillRect(0,0,32,64);gx.fillStyle='#fff';gx.fillRect(32,0,32,64);
    const probe=Q.newSlot({mask:coverage,baseColor:'#000000'});
    const fill={type:'fill',visible:true,color:'#ffffff',opacity:1,where:'camo'};
    probe.layers.push(fill);
    const cx=makeCanvas(64).getContext('2d',{willReadFrequently:true});
    const read=()=>{Q.composeTo(probe,cx,64);return [1,62].map(x=>cx.getImageData(x,1,1,1).data[0]);};
    eq(read(),[0,255],'opaque coverage');
    fill.where='nocamo';eq(read(),[255,0],'complement');
    gx.clearRect(32,0,32,64);
    ok(LabSkin.coverage(coverage)===coverage,'authored alpha was changed');
    gx.fillStyle='#000';gx.fillRect(0,0,64,64);ok(!LabSkin.coverage(coverage),'empty mask');
    probe.mat.dispose();probe.tex.dispose();
    done('opaque grayscale coverage and complement, existing alpha, empty mask');
  }
  const model=await makeModel();
  S.res=128;
  await LabSkin.replace('import',{file:new File([model],'Metal-Facet.glb')});
  ok(S.model.kind==='import'&&meshes().length===2&&S.slots.length===1,'GLB not loaded');
  const s=slot();
  setTool('paint');
  const layer=paintTarget(true).L;
  const ink=(c,color)=>{const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,c.width,c.height);};
  const pixel=c=>Array.from(c.getContext('2d').getImageData(1,1,1,1).data);
  ink(layer.canvas,'red');layer.lmask=makeCanvas(S.res);ink(layer.lmask,'white');
  LabSkin.copy();ink(layer.canvas,'blue');ink(layer.lmask,'black');LabSkin.paste();
  const copy=s.layers.at(-1);
  ok(layer.id!==copy.id&&layer.canvas!==copy.canvas&&layer.lmask!==copy.lmask,'mask alias');
  eq(pixel(copy.canvas),[255,0,0,255],'copied pixels');eq(pixel(copy.lmask),[255,255,255,255],'copied mask');
  ink(copy.lmask,'lime');eq(pixel(S.clip[0].lmask),[255,255,255,255],'clipboard mutation');
  await saveProject();
  ok(!S.dirty,'confirmed save');
  undo();ok(S.dirty&&s.layers.length===2,'undo dirty');redo();ok(!S.dirty&&s.layers.length===3,'redo must return to the saved revision');
  undo();commitProps(()=>{s.layers.at(-1).name='other branch';});
  ok(S.dirty&&!S.fut.length,'divergent revision at same depth treated as saved');
  undo();LabSkin.paste();ink(s.layers.at(-1).lmask,'lime');await saveProject();ok(!S.dirty,'second save');
  const future={kind:'px',slot:'gone'};S.hist.push(future);const size=S.hist.length;
  undo();ok(S.hist.length===size&&S.hist.at(-1)===future,'invalid history discarded');S.hist.pop();
  const save=Local.save;
  Local.save=async()=>{commitProps(()=>{s.layers.at(-1).opacity=0.43;});return true;};
  try{
    await saveProject();ok(S.dirty,'concurrent save lost edit');
    undo();ok(!S.dirty,'previous checkpoint lost');redo();ok(S.dirty,'new change is dirty');
    Local.save=async()=>false;await saveProject();ok(S.dirty,'cancelled save accepted');
    Local.save=async()=>{commitProps(()=>{s.layers.at(-1).opacity=0.4;});return true;};
    await saveProject();ok(S.dirty,'late save overwrote a newer edit');
    undo();ok(!S.dirty,'late save did not remember what it actually saved');
  }finally{Local.save=save;}
  done('GLB import, isolated masks, clipboard, undo, redo, save race');
  const doc=projectDoc(true),modelRef=S.model,children=[...holder.children],prior=S.hist;
  commitProps(()=>{s.layers.at(-1).opacity=.22;});
  for(const [why,modify] of [
    ['unknown root fields',d=>d.zones=[{parts:[1]}]],
    ['unknown model fields',d=>d.model.pivot=[1,2,3]],
    ['unknown slot fields',d=>d.slots[0].extraUV=[1,2]],
    ['wrong material',d=>d.slots[0].name='other material'],
    ['unsupported layer target',d=>d.slots[0].layers[0].zone='detail'],
    ['orphan image',d=>d.imgs.orphan={name:'unused',src:d.slots[0].layers[1].canvas}],
    ['image transform',d=>{d.imgs.extra={name:'unused',src:d.slots[0].layers[1].canvas,rotation:20};d.slots[0].layers[1].img='extra';}],
    ['future',d=>d.version=2],['bad GLB',d=>d.model.glb='AAAA'],['bad PNG',d=>d.slots[0].layers[1].lmask='data:image/png;base64,AAAA'],
    ['missing slot',d=>d.slots=[]],['duplicate layer',d=>d.slots[0].layers[2].id=d.slots[0].layers[1].id],
    ['missing game',d=>d.model={kind:'game',id:'not-there'}],['bad resolution',d=>d.res=9999999],
    ['missing image',d=>d.slots[0].layers[2].img='missing'],
    ['unknown layer type',d=>d.slots[0].layers[1].type='unsupported'],
    ['invalid slot shape',d=>d.slots[0].layers=[]],
    ['broken vertex',d=>{d.geo={v:1,parts:[{slot:0,matrix:new THREE.Matrix4().toArray(),pos:'AAAA'}]};}]
  ]){
    const broken=structuredClone(doc);modify(broken);
    await expectReject(()=>openDoc(broken),'accepted '+why);
    ok(S.model===modelRef&&holder.children[0]===children[0]&&S.hist===prior&&S.dirty&&slot()===s,'lost old model on '+why);
  }
  undo();ok(s.layers.at(-1).opacity===.43,'undo after refusal');redo();
  ok(s.layers.at(-1).opacity===.22,'redo after refusal');
  const loader=Local.project;
  Local.project=async()=>{commitProps(()=>{s.layers.at(-1).opacity=0.39;});return doc;};
  try{await expectReject(()=>LabSkin.replace('file',file(doc,'skin')),'no load conflict');}
  finally{Local.project=loader;}
  ok(S.model===modelRef&&s.layers.at(-1).opacity===0.39,'edits lost during open');
  await openDoc(doc);
  eq(pixel(slot().layers[2].lmask),[0,255,0,255],'restored mask');
  eq(pixel(slot().layers[1].canvas),[0,0,255,255],'restored paint');
  eq(slot().layers[2].opacity,0.43,'restored opacity');
  ok(!S.dirty&&!S.hist.length,'stale history on successful open');
  done('18 invalid or unsupported projects, history, concurrent edit, editable project round trip');
  S.model.edited=true;
  const raw=()=>meshes().map(m=>Array.from(m.geometry.attributes.position.array));
  const rest=raw(),geo=geoDoc(true);
  const readBack=async z=>{
    const root=await glb(z),result=[];
    root.traverse(m=>{if(m.isMesh){ok(m.material.map?.image,'GLB texture missing');result.push(Array.from(m.geometry.attributes.position.array));}});
    return result;
  };
  let baseObj;
  for(const fraction of [0,0.5,1]){
    setExplode(fraction);const view=raw();
    if(fraction)ok(JSON.stringify(view)!==JSON.stringify(rest),'explode did not move');
    eq(geoDoc(true),geo,'assembled geo');
    await exportAll();ok(!bad(),'export ZIP '+close());
    const z=pack();ok(find(z,'.png')?.[0]===137,'PNG missing');
    eq(json(z,'.skin.json').geo,geo,'ZIP project geometry');
    eq(await readBack(z),rest,'GLB exploded '+fraction);
    await exportObj();ok(!bad(),'OBJ export '+close());
    const obj=new TextDecoder().decode(files.at(-1).data);
    if(!baseObj)baseObj=obj;
    ok(baseObj===obj,'OBJ exploded '+fraction);
    eq(raw(),view,'changed live geometry');eq(EX.t,fraction,'changed slider');
  }
  await failExport(exportAll);eq(EX.t,1,'failure moved slider');
  const cache=EX.cache.get(meshes()[1]),n=files.length;
  EX.cache.delete(meshes()[1]);await exportAll();
  ok(bad()&&files.length===n,'stale cache exported');close();EX.cache.set(meshes()[1],cache);
  done('assembled GLB, OBJ and JSON at 0/50/100%, failed GLB and stale cache');
  const priorOpacity=slot().layers.at(-1).opacity;
  await race(exportAll,()=>{setExplode(0);commitProps(()=>{slot().layers.at(-1).opacity=0.1;});});
  const frozen=pack();eq(json(frozen,'.skin.json').slots[0].layers.at(-1).opacity,priorOpacity,'captured layers');
  eq(await readBack(frozen),rest,'captured mesh');
  meshes()[1].visible=false;await exportAll();
  eq((await readBack(pack())).length,1,'hidden part exported');
  const hidden=json(pack(),'.skin.json');
  eq(hidden.geo.parts.length,2,'hidden part lost in project');
  for(const edit of [
    d=>d.geo.materialOverride=22,
    d=>d.geo.parts[0].imageMask='optional',
    d=>d.geo.parts[0].matrix[15]=2,
    d=>d.geo.parts[0].matrix[0]=0,
    d=>d.geo.parts[0].matrix[1]=.42
  ]){
    const copy=structuredClone(hidden),prev=S.model,history=S.hist;
    edit(copy);await expectReject(()=>openDoc(copy),'accepted incompatible geometry');
    ok(S.model===prev&&S.hist===history,'refused geo lost prior edits');
  }
  await openDoc(hidden);eq(meshes().map(m=>m.visible),[true,false],'visibility round trip');
  done('snapshot during change, hidden part preserved in project');
  const m=meshes()[0],material=m.material;const mats=[material,material];
  m.material=mats;setCompare(true);
  const v=new THREE.Vector4(),a=renderer.getViewport(v).toArray(),b=renderer.getScissor(v).toArray(),test=renderer.getScissorTest();
  const draw=renderer.render;let swapped=false,failed=false;
  renderer.render=()=>{swapped=Array.isArray(m.material)&&m.material[0]!==material&&m.material[1]!==material;throw Error('simulated render failure');};
  try{LabSkin.compare();}catch{failed=true;}finally{renderer.render=draw;}
  ok(failed&&swapped&&m.material===mats,'compare material restore');
  eq(renderer.getViewport(v).toArray(),a,'viewport');eq(renderer.getScissor(v).toArray(),b,'scissor');eq(renderer.getScissorTest(),test,'test');
  setCompare(false);m.material=material;
  done('multi-material comparison and renderer recovery');
  const geo0=m.geometry;
  const geometry=(pos,uv,index)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    if(index)g.setIndex(index);
    return g;
  };
  const pos=[0,0,0,1,0,0,0,1,0,1,1,0,2,2,0,3,2,0];
  const uv=[0,0,1,0,0,1,1,1,0.5,0.5,0.9,0.8];
  const indices=[0,1,2,1,3,2,3,4,5,0,0,0];
  const g=geometry(pos,uv,indices);
  m.geometry=g;syncUvTris();
  const s2=slot(),hit=i=>LabSkin.hitInfo(m,i,s2);
  ok(hit(0)&&hit(1)&&hit(0).island===hit(1).island,'UV boundary');
  ok(hit(2).island!==hit(1).island,'corner joins unrelated face');
  ok(hit(3)===null,'degenerate UV');
  m.geometry=g.toNonIndexed();syncUvTris();
  ok(hit(0).island===hit(1).island,'non-indexed continuity');
  ok(hit(0).island!==LabSkin.hitInfo(meshes()[1],0,s2).island,'different meshes joined');
  m.geometry=geo0;syncUvTris();
  done('UV edge continuity, vertex-only contact, flat triangles, separate meshes');
  // Two instances of one interleaved mesh, deliberately out of ID order.
  const attrs=new Float32Array([0,0,0,.125,.25,1,0,0,.5,.375,0,1,0,.875,.875]);
  const shared={asset:{version:'2.0'},scenes:[{nodes:[2]}],nodes:[
      {name:'far',mesh:0,translation:[3,0,0]},{name:'near',mesh:0},{children:[1,0]}],
    buffers:[{byteLength:attrs.byteLength}],bufferViews:[{buffer:0,byteLength:attrs.byteLength,byteStride:20,target:34962}],
    accessors:[{bufferView:0,count:3,type:'VEC3',componentType:5126,min:[0,0,0],max:[1,1,0]},
      {bufferView:0,byteOffset:12,count:3,type:'VEC2',componentType:5126}],
    meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1}}]}]};
  const text=new TextEncoder().encode(JSON.stringify(shared));
  const len=(text.length+3)&~3;
  const gl=new ArrayBuffer(28+len+attrs.byteLength);
  new Uint32Array(gl,0,5).set([0x46546c67,2,gl.byteLength,len,0x4e4f534a]);
  new Uint8Array(gl,20,len).fill(32).set(text);
  new Uint32Array(gl,20+len,2).set([attrs.byteLength,0x004e4942]);
  new Float32Array(gl,28+len).set(attrs);
  await LabSkin.replace('import',{buf:gl});
  const [near,far]=meshes();
  ok(near.name==='near'&&far.name==='far'&&near.geometry!==far.geometry,'shared editable geometry');
  S.model.edited=true;
  const uvExpected=[.125,.25,.5,.375,.875,.875];
  const ref=projectDoc(true);
  setExplode(1);
  eq([...near.geometry.attributes.uv.array],uvExpected,'interleaved UV changed during explode');
  eq([...near.geometry.attributes.position.array],[0,0,0,1,0,0,0,1,0],'stationary mesh moved with instance');
  ok(far.geometry.attributes.position.getX(0)>1,'second instance did not move');
  eq(projectDoc(true).geo,ref.geo,'instance geometry changed when exploded');
  await openDoc(ref);
  eq([...meshes()[1].geometry.attributes.uv.array],uvExpected,'interleaved UV reload');
  done('interleaved attributes and independent shared instances, nested declared order 1/0');
  return passed;
}
