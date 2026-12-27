// Exercises real native documents, textures, masks, history and Three nodes.
// Only the file writer is captured. A separate browser test downloads a real ZIP.
async function testAssembly(){
  const {S,Fitting:F,LabSkin,holder,cam,controls,slot,projectDoc,saveProject,undo,redo,setExplode,EX,renderView,makeCanvas,composeTo,commitProps}=Q;
  const {ok,eq,bad,close,ui,files,makeModel,expectReject}=await commonChecks();
  const pass=[],done=x=>{if(bad())throw Error(close());pass.push(x);};
  const T=THREE,session=()=>F.inspect().session,side=()=>session().side,optic=()=>session().mod;
  const current=()=>F.stats().current;
  function clean(x){x=typeof x==='string'?JSON.parse(x):x;delete x.saved;return x;}
  const base=()=>clean(projectDoc(true)),size=128;
  const pixels=(s=slot())=>{
    const canvas=makeCanvas(size),c=canvas.getContext('2d',{willReadFrequently:true});
    Q.stillFrame(()=>composeTo(s,c,size));
    return c.getImageData(0,0,size,size).data;
  };
  const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);
  const near=(a,b,why)=>ok(a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-8),why);
  const translate=v=>new T.Matrix4().makeTranslation(...v);
  function checkMatrix(){
    F.updateMatrix();
    const {host,mount:{anchor,pivot},mod}=session();
    const a=side().placements[0].transform;
    const expected=host.st.model.root.matrixWorld.clone().multiply(translate(anchor))
      .multiply(new T.Matrix4().fromArray(Revival.A.matrix(a)))
      .multiply(translate(pivot.map(v=>-v))).multiply(mod.st.model.root.matrix);
    near(mod.st.model.root.matrixWorld.elements,expected.elements,'parent * anchor * TRS * inverse pivot * model');
    return expected.elements;
  }
  const asFile=(data,name='test.assembly.zip')=>new File([data],name);
  const capture=async()=>asFile((await F.io.pack(F.files())).bytes);
  const unpack=async f=>fflate.unzipSync(new Uint8Array(await f.arrayBuffer()));
  const noChange=async(fn,why)=>{
    const before=session(),h=S.hist.length,u=S.fut.length,obj=base(),s=side();
    await expectReject(fn,why);
    ok(session()===before&&side()===s&&S.hist.length===h&&S.fut.length===u,'modified on failure '+why);
    eq(base(),obj,'project changed '+why);
  };

  // The input file deliberately has non-canonical spacing. Keep its raw bytes.
  await LabSkin.replace('import',{buf:await makeModel()});
  const doc=base();doc.res=512;
  const newLayer={id:'coat',type:'fill',color:'#315579',blend:'source-over',opacity:.8,where:'all',name:'Azure',visible:true,locked:false};
  doc.slots[0].layers.push(newLayer);
  const raw='  '+JSON.stringify(doc,null,2)+'\n';
  await LabSkin.replace('file',asFile(raw,'host.skin.json'));
  commitProps(()=>slot().layers.at(-1).opacity=.75);
  const first=base(),layers=S.slots,original=S.model,history=S.hist,before=pixels();
  await F.start('current');
  ok(current()==='host'&&session().host.original===raw&&S.model!==original&&S.slots!==layers&&S.hist!==history,'detached source');
  eq(base(),first,'source clone');ok(!diff(before,pixels()),'source pixels in copy');
  await noChange(()=>F.install({file:asFile(raw,'same.skin.json')}),'self mounting');
  await F.install({sample:'halo'});
  ok(current()==='optic'&&F.stats().manual&&side().placements[0].source.kind==='manual','requires manual source');
  const unpainted=pixels(),u=optic(),oldMat=slot().mat;
  ok(S.slots.length>=4&&slot().name==='Quartz'&&S.slots.every(a=>!layers.includes(a)),'separate materials');
  F.paint('#f88628',.79);
  commitProps(()=>{
    const layer=slot().layers.at(-1),m=Q.newMask(true);
    m.getContext('2d').clearRect(0,0,S.res/2,S.res);
    layer.lmask=m;layer.lmaskOn=true;slot().rough=.318;slot().metal=.77;
    slot().finish='custom';slot().mat.roughness=slot().rough;slot().mat.metalness=slot().metal;
  });
  const tinted=pixels(),painted=base();
  ok(diff(unpainted,tinted)>6000,'module paint visible');
  ok(unpainted[0]===tinted[0]&&unpainted[4*110]!==tinted[4*110],'left half unchanged');
  F.choose('host',false);eq(base(),first,'painting changed body');ok(!diff(before,pixels()),'host colors');
  undo();ok(current()==='optic'&&!slot().layers.at(-1).lmask,'undo selected correct document');
  undo();ok(slot().layers.length===1&&!diff(unpainted,pixels()),'color undo');
  redo();redo();eq(base(),painted,'paint redo');
  F.choose('host',false);F.paint('#050505',.18);F.choose('optic',false);undo();
  ok(current()==='host'&&slot().layers.length===2,'switch across undo');eq(base(),first,'source undo');
  F.choose('optic',false);
  done('separate native documents, materials, UV, 50% mask and cross-target undo/redo. Host mismatch 0/65536 RGBA values');
  const h=S.hist.length;
  F.edit('move',0,.32);F.edit('move',2,-.12);F.edit('rotate',1,38);F.edit('rotate',0,18);
  const beforeScale=structuredClone(F.stats().transform);
  F.edit('scale',2,beforeScale.scale[2]*1.2);
  ok(S.hist.length===h+5,'one history entry per transform');
  const transform=structuredClone(F.stats().transform);
  undo();eq(F.stats().transform,beforeScale,'scale undo');redo();eq(F.stats().transform,transform,'scale redo');
  await noChange(()=>F.edit('scale',0,0),'nonpositive scale');
  await noChange(()=>F.edit('move',2,Infinity),'nonfinite translation');
  await noChange(()=>F.reposition({...transform,rotation:[1,2,3,4]}),'quaternion');
  F.reset();eq(F.stats().transform,session().mount.initial,'reset to fit');undo();
  const originalPos=holder.position.clone();
  holder.position.set(4,-7,2);holder.rotation.set(.23,-.74,.89);holder.scale.set(1.2,.8,1.3);
  checkMatrix();F.choose('host',false);checkMatrix();F.choose('optic',false);checkMatrix();
  holder.scale.set(1,1,1);holder.rotation.set(0,0,0);holder.position.copy(originalPos);
  const matrix=checkMatrix();
  const ep=Q.meshes().map(m=>m.geometry.attributes.position.array.slice());
  for(const v of [0,.25,.5,1,0]){
    setExplode(v);eq(EX.t,v,'spread');
    const snap=LabSkin.snapshot(true);
    ok(snap.root.children.length===ep.length&&snap.root.children.every((m,i)=>!diff(m.geometry.attributes.position.array,ep[i])),'exported exploded vertices');
    snap.dispose();eq(EX.t,v,'snapshot changed spread');
    cam.position.applyAxisAngle(new T.Vector3(0,1,0),.19);controls.update();checkMatrix();
  }
  ok(Q.meshes().every((m,i)=>!diff(ep[i],m.geometry.attributes.position.array)),'explosion baked vertices');
  done('parent rotation + non-uniform scale, pivot matrix <1e-8, reset, bounds, explosion 0/25/50/100/0');
  F.toggle();ok(!F.stats().visible&&current()==='host','hide');
  const hidden=await capture();
  F.toggle();ok(F.stats().visible&&current()==='optic','restore visibility');
  F.detach();ok(!F.stats().attached&&current()==='host','detach');undo();
  ok(optic()===u&&slot().mat===oldMat&&current()==='optic','wrong document after removal');
  eq(base(),painted,'remove undo');redo();ok(!optic(),'detach redo');undo();
  const stableSide=structuredClone(side());
  await saveProject();
  ok(!S.dirty&&files.at(-1).name.endsWith('.assembly.zip'),'save routes to assembly');
  const archive=asFile(files.at(-1).data);
  const restored=await F.io.open(archive);
  ok(restored.documents[0].original===raw,'raw source lost');eq(clean(restored.documents[0].text),first,'edited clone');
  eq(clean(restored.documents[1].text),painted,'module layers');eq(restored.side,stableSide,'IDs and transforms');
  F.detach();ok(S.dirty,'dirty after removal');undo();ok(!S.dirty,'undo saved checkpoint');
  await F.install({sample:'halo'});
  ok(optic().id!==u.id&&slot().layers.length===1&&slot().mat!==oldMat,'second copy reuses document');
  undo();eq(base(),painted,'replace undo');redo();ok(slot().layers.length===1,'replace redo');
  await F.open(hidden);ok(!F.stats().visible&&current()==='host','hidden flag not saved');F.toggle();
  {
    const reopened=pixels(),i=tinted.findIndex((v,i)=>reopened[i]!==v);
    ok(!diff(tinted,reopened),'hidden reactivation '+JSON.stringify([slot().name,S.res,tinted[i],reopened[i],i,diff(tinted,reopened)]));
  }
  await F.open(archive);eq(side(),stableSide,'placement lost');eq(base(),painted,'reload after close');
  near(checkMatrix(),matrix,'world matrix on reopening');
  ok(!diff(tinted,pixels())&&slot().mat.roughness===.318&&slot().mat.metalness===.77,'module finish lost');
  F.detach();eq(base(),first,'host on final detach');ok(!diff(before,pixels()),'host pixels after detach');
  undo();ok(!diff(tinted,pixels()),'optic on final undo');
  done('hidden and visible ZIP, positioned module reopens with exact layers, mask and finish. Same asset in two independent documents');
  const z=await unpack(archive),te=t=>new TextEncoder().encode(t),pack=o=>asFile(fflate.zipSync(o));
  const key='documents/'+u.id+'/project.skin.json',module=z[key],missing={...z};delete missing[key];
  const missingFile=pack(missing);
  await noChange(()=>F.open(missingFile),'missing module');
  await noChange(()=>F.open(missingFile,asFile(raw)),'bad repair');
  await noChange(()=>F.open(pack({...z,[key]:te('{}')})),'incorrect checksum');
  await noChange(()=>F.open(pack({...z,'../part':te('x')})),'invalid member');
  const manifest=new TextDecoder().decode(z['assembly.json']);
  await noChange(()=>F.open(pack({...z,'assembly.json':te(manifest.replace('{','{"version":1,'))})),'duplicate manifest key');
  const badMeta=JSON.parse(manifest);badMeta.activeDocumentId='no-such-document';
  await noChange(()=>F.open(pack({...z,'assembly.json':te(JSON.stringify(badMeta))})),'dangling document');
  const nativeSave=LabSkin.saveText;let n=0;
  LabSkin.saveText=()=>{if(++n===3)throw Error('simulated late raster failure');return nativeSave();};
  try{await noChange(()=>F.open(archive),'late scene failure');ok(n>=3,'no late failure');}finally{LabSkin.saveText=nativeSave;}
  await F.open(missingFile,asFile(module));eq(base(),painted,'correct repair');checkMatrix();
  F.close(true);ok(!F.active()&&S.slots===layers&&S.model===original&&S.hist===history&&S.dirty,'restore prior session');
  eq(base(),first,'prior edits lost');undo();ok(slot().layers.at(-1).opacity===.8,'prior history broken');redo();
  done('missing/incorrect file, duplicate JSON, late failure rollback, exact repair, original project and history survive');
  await F.start('nova');
  ok(ui('fit-pulse').disabled&&!ui('fit-blocked').hidden,'incompatible pair explanation');
  await noChange(()=>F.install({sample:'pulse'}),'incompatible sample accepted');
  await F.install({sample:'halo'});ok(!F.stats().manual,'sample mount');checkMatrix();
  F.close(true);
  await F.start('arc');await F.install({sample:'pulse'});checkMatrix();
  const t=F.stats().transform;
  await noChange(()=>F.edit('scale',0,1.6),'demo range');
  eq(F.stats().transform,t,'bad edit changed state');
  const sample=await capture();
  F.close(true);
  done('ARC / PULSE and NOVA / HALO accepted, NOVA / PULSE blocked with reason. Manual source for external copies');
  const memory=[];
  for(let n=0;n<12;n++){
    await F.open(n%2?archive:sample);
    F.detach();undo();redo();undo();checkMatrix();
    renderView();
    const m=Q.renderer.info.memory;
    memory.push([m.geometries,m.textures,F.canvasBytes(session().host.st)+F.canvasBytes(optic().st)]);
    F.close(true);ok(!F.inspect().retained&&!F.inspect().offset.children.length&&!F.inspect().park.children.length,'retained resource');
    renderView();
  }
  for(let i=2;i<memory.length;i++)eq(memory[i],memory[i%2],'renderer resources grew at '+i);
  done('12 alternating open/remove/undo/redo/undo/close cycles, stable [renderer geometries,textures,estimated canvas bytes] '+JSON.stringify(memory.slice(0,2)));
  return pass;
}
