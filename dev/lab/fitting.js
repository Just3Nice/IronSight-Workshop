// Lives in the lexical scope of the verified original. Only the active object's
// slots are ever exposed to its painter. The other model is a render-only sibling.
function nativeFitting(){
  'use strict';
  const T=THREE,{A}=Revival,{need}=Local;
  const io=assemblyArchive(Revival,Archive,fflate.zipSync),samples=workshopSamples(T);
  const word=fittingLanguage(Local.locale());
  const park=new T.Group(),anchor=new T.Group(),socket=new T.Group(),offset=new T.Group();
  scene.add(park);anchor.add(socket);socket.add(offset);
  const gizmo=new T.TransformControls(cam,canvas);
  gizmo.setSpace('local');gizmo.setSize(.76);gizmo.enabled=false;gizmo.visible=false;
  gizmo.userData.overlay=true;scene.add(gizmo);
  const fields=['model','slots','imgs','cur','sel','seq','res','fx','maskEdit','clip'];
  const targets=new WeakMap();let retained=new Set();
  let session=null,stash=null,panel,loading=false,writing=false,mode='',savedTool='',drag=null,pick=null,focusMark=null;
  const active=()=>!!session;
  const locked=()=>!!(loading||drag);
  const ready=()=>!LabSkin.occupied()&&!LabInput.active()&&!M.edit&&!writing;
  const signal=code=>{throw Object.assign(Error(code),{code});};
  const protect=()=>{if(!ready())throw Error(Local.t('busy'));};
  const xyz=(a,b,c)=>new T.Vector3(a,b,c);
  const tri=x=>[x,x,x];
  const cop=x=>structuredClone(x);
  function identify(entry,previous){
    if(session&&entry.kind!=='assembly')targets.set(entry,previous?targets.get(previous):session.current);
  }
  function address(entry){
    if(!session)return entry.kind!=='assembly';
    if(entry.kind==='assembly')return true;
    const target=targets.get(entry);
    if(!target||![session.host,session.mod].includes(target))return false;
    if(target!==session.current)choose(target===session.host?'host':'optic',false);
    return true;
  }
  function stats(){
    const s=session;
    return {active:!!s,current:s?(s.current===s.mod?'optic':'host'):'',attached:!!s?.mod,
      name:s?.host.st.model.name||S.model?.name||'',module:s?.mod?.st.model.name||'',
      hostSample:s?.host.sample,manual:s?.side.placements[0]?.source.kind==='manual',
      visible:!!s?.mount?.visible,mode,transform:s?.side.placements[0]?.transform,
      ready:!!S.model,dirty:S.dirty,preview:s?.mod?.sample||'',slot:slot()?.name||'',saving:writing};
  }
  function hideMark(){
    if(!focusMark)return;
    clearTimeout(focusMark.timer);
    focusMark.box.removeFromParent();focusMark.box.geometry.dispose();focusMark.box.material.dispose();
    focusMark.tint.removeFromParent();focusMark.mat.dispose();
    focusMark=null;dirty();
  }
  function highlight(index,item){
    if(!session||index<0)return;
    hideMark();
    const a=S.slots[index],box=new T.Box3(),selected=[];
    for(const m of meshes()){
      if(!m.visible||item&&item!==m)continue;
      if((Array.isArray(m.material)?m.material:[m.material]).includes(a.mat)){
        box.expandByObject(m);
        if(!Array.isArray(m.material))selected.push(m);
      }
    }
    if(box.isEmpty())return;
    const edge=new T.Box3Helper(box,0x69efd0);
    edge.userData.overlay=true;edge.material.depthTest=false;edge.renderOrder=101;
    // Display the exact selected mesh on the front surface only. Overlays are
    // siblings, never paint targets or export geometry. Their buffers are shared.
    const tint=new T.Group(),mat=new T.MeshBasicMaterial({color:0x48ffcb,side:T.DoubleSide,
      transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
    tint.userData.overlay=true;
    for(const m of selected){
      const layer=new T.Mesh(m.geometry,mat);layer.matrixAutoUpdate=false;
      layer.matrix.copy(m.matrixWorld);layer.renderOrder=100;tint.add(layer);
    }
    scene.add(edge,tint);
    const mark=focusMark={box:edge,tint,mat,timer:null};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(focusMark===mark)mark.timer=setTimeout(hideMark,1600);
    }));
    dirty();
  }
  function updateMatrix(){
    if(!session)return;
    park.position.copy(holder.position);park.scale.copy(holder.scale);park.quaternion.copy(holder.quaternion);
    park.updateMatrixWorld(true);holder.updateMatrixWorld(true);
  }
  function toObject(t){
    socket.position.fromArray(t.position);socket.quaternion.fromArray(t.rotation).normalize();socket.scale.fromArray(t.scale);
    socket.updateMatrixWorld(true);dirty();
  }
  function fromObject(){
    return {position:socket.position.toArray(),rotation:socket.quaternion.clone().normalize().toArray(),scale:socket.scale.toArray()};
  }
  function sync(){
    if(session){
      updateMatrix();
      $('#projName').textContent=S.model.name;
      $('#saved').textContent='· '+word('session');
    }
    panel?.sync();
  }
  function unload(obj){
    if(!obj)return;
    obj.st.model.root.removeFromParent();
    LabSkin.release(obj.st.model.root,obj.st.slots);retained.delete(obj);
  }
  function prune(){
    if(!session)return;
    const live=new Set([session.mod,session.host,session.current]);
    for(const e of [...S.hist,...S.fut]){
      if(e.kind==='assembly')live.add(e.before.mod);
      if(targets.has(e))live.add(targets.get(e));
    }
    for(const unit of retained)if(!live.has(unit))unload(unit);
  }
  // The normal painter stores document scalars in S. Copy them back before
  // parking that object. Freeze its native JSON while it is still active.
  // Finish queued rasterisation before exposing another document's image
  // table to the native requestAnimationFrame callback. Never freeze the red
  // edit overlay into the parked object's texture.
  function flush(u,animate=false){
    const old=S.imgs;
    S.imgs=u.st.imgs;
    try{
      for(const s of u.st.slots){
        if(animate&&!s.layers.some(animOf))continue;
        if(!animate&&!pend.has(s)&&!S.maskEdit&&!S.checker&&!S.showmask)continue;
        composeTo(s,s.comp.getContext('2d'),s.comp.width);
        s.tex.needsUpdate=true;pend.delete(s);
      }
    }finally{S.imgs=old;}
  }
  const parked=()=>session&&(session.current===session.host?session.mount?.visible&&session.mod:session.host);
  function backgroundMotion(tick=false){
    const u=parked();
    if(!u)return false;
    if(tick)flush(u,true);
    else return u.st.slots.some(s=>s.layers.some(animOf));
  }
  function keep(parked=false){
    if(!session?.current)return;
    const u=session.current;
    if(S.model!==u.st.model)signal('link');
    u.text=LabSkin.saveText();
    for(const k of fields)u.st[k]=S[k];
    u.added=M.addSlot;if(parked)flush(u);
  }
  function show(current,spread=0){
    hideMark();
    const s=session;
    s.current=current;
    for(const k of fields)S[k]=current.st[k]??(k==='clip'?null:current.st[k]);
    M.addSlot=current.added;
    const host=s.host.st.model.root;
    (current===s.host?holder:park).add(host);
    anchor.removeFromParent();offset.clear();
    if(s.mod){
      const mount=s.mount;
      (current===s.mod?holder:park).add(anchor);
      host.updateMatrix();
      anchor.matrixAutoUpdate=false;
      anchor.matrix.copy(host.matrix).multiply(new T.Matrix4().makeTranslation(...mount.anchor));
      anchor.matrixWorldNeedsUpdate=true;anchor.visible=mount.visible;
      offset.add(s.mod.st.model.root);offset.position.fromArray(mount.pivot).negate();
      toObject(s.side.placements[0].transform);
    }
    if(!s.mod||!s.mount.visible||current!==s.mod)tool('');
    updateMatrix();syncUvTris();recomposeAll();renderAll();historyUI();uvFit();
    if(spread)setExplode(spread);
    sync();dirty();
  }
  function choose(which,mark=true){
    const u=which==='host'?session.host:session.mod;
    if(!u||u===session.mod&&!session.mount.visible||drag)return;
    if(u!==session.current){
      keep(true);const spread=EX.t;exReset();show(u,spread);
    }
    if(mark)highlight(S.cur);
  }
  function state(){
    const s=session;
    return {mod:s.mod,side:s.side,mount:s.mount,focus:s.current===s.mod?'optic':'host'};
  }
  function apply(value){
    const spread=EX.t,old=session.mod;
    if(old!==value.mod&&old)old.st.model.root.removeFromParent();
    exReset();
    const {mod,side,mount}=value;
    Object.assign(session,{mod,side,mount});
    show(value.focus==='optic'&&mod&&mount.visible?mod:session.host,spread);
  }
  function restore(entry){
    keep(true);tool('');
    const before=state();apply(entry.before);return {kind:'assembly',before};
  }
  function commit(next){
    if(!session)signal('invalid');
    keep(next.focus!==state().focus);
    const before=state();
    try{apply(next);}
    catch(e){apply(before);throw e;}
    LabInput.record({kind:'assembly',before});
    sync();prune();
  }
  function empty(host){
    return A.validated({format:'workshop-attachments',version:1,hostDocumentId:host.id,
      hostAssetId:host.assetId,compatibility:[],placements:[]});
  }
  function bbox(record){
    const r=record.st.model.root;
    r.updateWorldMatrix(true,true);
    const inv=r.matrixWorld.clone().invert(),result=new T.Box3();
    r.traverseVisible(o=>{
      if(!o.isMesh||o.userData.overlay)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      result.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)));
    });
    need(!result.isEmpty()&&result.getSize(xyz()).length()>1e-8,'geometry');
    return result;
  }
  function pairing(host,mod){
    if(host.assetId===mod.assetId)signal('link');
    if(host.sample==='nova'&&mod.sample==='pulse')signal('blocked');
    const example=host.sample&&mod.sample;
    const b=bbox(host),m=bbox(mod),bs=b.getSize(xyz()),ms=m.getSize(xyz());
    const center=b.getCenter(xyz()),mc=m.getCenter(xyz());
    const width=Math.max(bs.x,bs.y,bs.z);
    const ratio=example?1:Math.max(.0001,Math.min(10000,width*.21/Math.max(ms.x,ms.y,ms.z)));
    const source=example?{kind:'socket',socketId:'demo_top',evidence:'Local sample v1'}:{kind:'manual'};
    const initial={position:[0,0,0],rotation:[0,0,0,1],scale:tri(ratio)};
    const mount={anchor:example?[...samples.spec[host.sample].anchor]:[center.x,b.max.y,center.z],
      pivot:example?[...samples.spec[mod.sample].pivot]:[mc.x,m.min.y,mc.z],visible:true,initial};
    const base=empty(host);
    const span=Math.min(1e6,Math.max(.5,width*(example?.25:3)));
    base.compatibility.push({hostAssetId:host.assetId,moduleAssetId:mod.assetId,mountType:'scope',source,
      limits:{positionMin:tri(-span),positionMax:tri(span),scaleMin:tri(ratio*(example?.6:.1)),scaleMax:tri(ratio*(example?1.5:10)),allowRotation:true}});
    const side=A.add(base,{id:io.makeId(),moduleDocumentId:mod.id,moduleAssetId:mod.assetId,mountType:'scope',source,transform:initial});
    return {mod,side,mount,focus:'optic'};
  }
  function canvasBytes(st){
    return st.slots.reduce((sum,s)=>{
      let cost=0;
      for(const c of [s.comp,s.base,s.edge,s.mask,s.mat?.normalMap?.image,...s.layers.flatMap(l=>[l.canvas,l.lmask])]){
        if(c?.width&&c?.height)cost+=c.width*c.height*4;
      }
      return sum+cost;
    },0);
  }
  async function unit(input,meta=null){
    let ready,original=null;
    const sample=input.sample||meta?.sample||null;
    if(input.sample){
      const root=samples.build(sample);
      let buf;
      try{buf=await Local.glbOf(root);}
      finally{root.traverse(x=>{if(x.isMesh){x.geometry.dispose();x.material.dispose();}});}
      ready=await LabSkin.stage('import',{buf},null,512);
      ready.st.model.name=samples.spec[sample].name;
    }else if(input.doc){
      ready=await LabSkin.stage('project',input.doc);original=input.original??meta?.original??null;
    }else if(input.game){
      ready=await LabSkin.stage('game',input.game,null,Math.min(S.res,1024));
    }else if(input.file){
      const f=input.file;
      if(/\.glb$/i.test(f.name))ready=await LabSkin.stage('import',{file:f},null,Math.min(S.res,1024));
      else{
        ready=await LabSkin.stage('file',f);
        original=LabSkin.source(ready.st.model)||null;
      }
    }else signal('invalid');
    const u={id:meta?.id||io.makeId(),st:ready.st,added:ready.added,original,text:meta?.text||'',sample};
    try{
      const {model,slots}=u.st;
      const m=model.kind==='game'?{kind:'game',id:model.id}:{kind:'import',glb:bufToB64(model.glb)};
      u.assetId=await io.assetId({format:'ironsight-skin',version:1,model:m});
      if(meta){
        if(u.assetId!==meta.assetId||!slots[meta.slot]?.layers.some(l=>l.id===meta.layerId))signal('link');
        u.st.cur=meta.slot;u.st.sel=meta.layerId;
      }
      if(input.sample&&samples.spec[sample].family==='body'){
        const slot=slots.find(s=>s.name==='Quartz')||slots[0];
        const L={id:'l'+u.st.seq++,type:'gradient',name:'Polar',visible:true,opacity:.91,blend:'source-over',where:'all',
          locked:false,c1:'#c7e9f1',c2:sample==='arc'?'#7089a5':'#9360bb',angle:32};
        slot.layers.push(L);
        u.st.cur=slots.indexOf(slot);u.st.sel=L.id;
      }
      if(input.sample&&samples.spec[sample].family==='scope'){
        const slot=slots.find(s=>s.name===(sample==='halo'?'Quartz':'Titan'))||slots[0];
        u.st.cur=slots.indexOf(slot);u.st.sel=slot.layers.at(-1).id;
      }
      bbox(u);
      return u;
    }catch(e){unload(u);throw e;}
  }
  function checkpoint(){
    return {state:{...S},journal:LabSkin.journal(),add:M.addSlot,children:[...holder.children],position:holder.position.clone(),
      camera:cam.position.clone(),target:controls.target.clone(),home:HOMEV,near:cam.near,far:cam.far,min:controls.minDistance,max:controls.maxDistance,
      compare:CMP.on,spread:EX.t,title:$('#projName').textContent,status:$('#saved').textContent};
  }
  function stashScene(previous){
    if(M.on)exitModel();
    if(pend.size)flush({st:S});
    if(!previous)stash=checkpoint();
    exReset();setCompare(false);holder.clear();park.clear();anchor.removeFromParent();offset.clear();pend.clear();
    S.hist=[];S.fut=[];M.objs.clear();M.active=null;
    setLayout('3d');setTool('orbit');
    for(const id of ['shelf-toggle','tImport','mModel'])if($('#'+id))$('#'+id).disabled=true;
  }
  function close(force=false){
    if(!session)return;
    if(!force&&(!ready()||S.dirty&&!confirm(word('leave'))))return;
    tool('');hideMark();exReset();pend.clear();anchor.removeFromParent();
    for(const obj of [...retained])unload(obj);
    park.clear();offset.clear();holder.clear();
    const old=stash;stash=null;session=null;
    restoreScene(old);
    for(const id of ['shelf-toggle','tImport','mModel'])if($('#'+id))$('#'+id).disabled=false;
    panel?.close();dirty();
  }
  function restoreScene(old){
    Object.assign(S,old.state);
    M.addSlot=old.add;
    for(const obj of old.children)holder.add(obj);
    holder.position.copy(old.position);holder.updateMatrixWorld(true);HOMEV=old.home;
    controls.minDistance=old.min;controls.maxDistance=old.max;
    cam.position.copy(old.camera);controls.target.copy(old.target);cam.near=old.near;cam.far=old.far;cam.updateProjectionMatrix();controls.update();
    setLayout(S.layout);setTool(S.tool);setCompare(old.compare);
    LabSkin.adopt(old.journal);
    $('#projName').textContent=old.title;$('#saved').textContent=old.status;
    if(session)show(session.current,old.spread);
    else{syncUvTris();recomposeAll();renderAll();historyUI();if(old.spread)setExplode(old.spread);}
    dirty();
  }
  function begin(body,mod=null,bundle=null){
    // Keep the previous scene alive until both documents have rendered and
    // serialized. A late canvas/material failure must be reversible too.
    let previous=null;
    if(session){
      const toolMode=mode;
      tool('');hideMark();keep(true);
      previous={session,retained,snapshot:checkpoint(),toolMode};retained=new Set();
    }
    stashScene(previous);
    session={host:body,mod,side:bundle?.side||empty(body),current:null,mount:bundle?.mount||null};
    retained.add(body);if(mod)retained.add(mod);
    try{
      LabSkin.adopt();
      show(body);
      panel?.open();resize();holder.position.set(0,0,0);frame();updateMatrix();
      resetCamera();
      keep(!!mod);
      if(mod){
        show(mod);keep(bundle.activeDocumentId===body.id);
        if(bundle.activeDocumentId===body.id)show(body);
      }
      sync();
    }catch(e){
      if(previous){
        exReset();pend.clear();holder.clear();park.clear();offset.clear();anchor.removeFromParent();
        retained=previous.retained;session=previous.session;
        restoreScene(previous.snapshot);tool(previous.toolMode);
      }else close(true);
      throw e;
    }
    if(previous)for(const u of previous.retained)unload(u);
  }
  function resetCamera(){
    if(!session)return;
    const box=bbox(session.host),size=box.getSize(xyz());
    const r=Math.max(.02,size.length()*.5);
    // Fit the longest horizontal span, with space above for the optic.
    // The editor can switch from split view in this same frame.
    const half=Math.max(Math.max(size.x,size.z)*.5/Math.max(.2,cam.aspect),size.y*.66,r*.42);
    const dist=half/Math.tan(cam.fov*Math.PI/360)*1.23+r*.19;
    const center=box.getCenter(xyz()).applyMatrix4(session.host.st.model.root.matrixWorld);
    center.y+=r*.095;
    const view=(size.z>size.x?xyz(1,.175,.25):xyz(.245,.185,1)).normalize().multiplyScalar(dist);
    controls.target.copy(center);cam.position.copy(center).add(view);
    HOMEV={pos:cam.position.clone(),target:center};controls.update();dirty();
  }
  async function run(build){
    protect();
    const before=LabSkin.stamp(),model=S.model;
    const allocated=[];
    loading=true;busy('…');
    try{
      const take=async(input,meta)=>{
        const u=await unit(input,meta);allocated.push(u);
        const bytes=[...retained,...allocated].reduce((n,r)=>n+canvasBytes(r.st),stash?canvasBytes(stash.state):0);
        need(bytes<=640*1048576,'large');
        return u;
      };
      const finish=await build(take);
      need(!M.edit&&!stroke&&!armed&&!uvDrag&&model===S.model&&before===LabSkin.stamp(),'change');
      finish();
    }finally{
      for(const u of allocated)if(!retained.has(u))unload(u);
      loading=false;busy(false);sync();
    }
  }
  async function start(key){
    if(session)signal('returnFirst');
    return run(async take=>{
      const input=key==='current'?{doc:Revival.parseText(LabSkin.saveText()),original:LabSkin.source(S.model)}:{sample:key};
      const host=await take(input);
      return ()=>begin(host);
    });
  }
  async function install(input){
    if(!session)signal('invalid');
    if(input.sample==='pulse'&&session.host.sample==='nova')signal('blocked');
    return run(async take=>{
      const mod=await take(input);
      const next=pairing(session.host,mod);
      return ()=>{
        retained.add(mod);
        try{tool('');commit(next);}
        catch(e){retained.delete(mod);throw e;}
      };
    });
  }
  function detach(){
    protect();if(!session?.mod)return;
    tool('');commit({mod:null,side:empty(session.host),mount:null,focus:'host'});
  }
  function toggle(){
    protect();if(!session?.mod)return;
    const visible=!session.mount.visible;
    commit({...state(),mount:{...session.mount,visible},focus:visible?'optic':'host'});
  }
  function reposition(t){
    if(!session?.mod||!session.mount.visible||drag)return;
    let side;
    try{side=A.reposition(session.side,session.side.placements[0].id,t);}
    catch{signal('limit');}
    commit({...state(),side,focus:'optic'});
  }
  const degrees=x=>x*180/Math.PI;
  function values(t){
    const e=new T.Euler().setFromQuaternion(new T.Quaternion().fromArray(t.rotation),'YXZ');
    return {move:t.position,rotate:[e.x,e.y,e.z].map(degrees),scale:t.scale};
  }
  function edit(field,j,value){
    protect();
    if(!Number.isFinite(value)||Math.abs(value)>1e6)signal('limit');
    const t=cop(session.side.placements[0].transform);
    if(field==='rotate'){
      const v=values(t).rotate;v[j]=value;
      t.rotation=new T.Quaternion().setFromEuler(new T.Euler(...v.map(x=>x*Math.PI/180),'YXZ')).normalize().toArray();
    }else t[field==='move'?'position':'scale'][j]=value;
    reposition(t);
  }
  function reset(){
    protect();if(!session?.mod)return;
    reposition(session.mount.initial);
  }
  function paint(color,opacity){
    protect();
    if(!session||!/^#[0-9a-f]{6}$/i.test(color)||!Number.isFinite(opacity)||opacity<0||opacity>1)return;
    tool('');const current=slot();
    commitProps(()=>{
      const L={id:'l'+S.seq++,name:word('coat'),type:'fill',color,opacity,blend:'source-over',where:'all',visible:true,locked:false};
      current.layers.push(L);S.sel=L.id;S.maskEdit=false;
    });
    renderProps();sync();hideMark();
  }
  function files(){
    keep();
    const {host,mod,side,mount,current}=session;
    return {documents:[host,mod].filter(Boolean).map(x=>({id:x.id,sample:x.sample,slot:x.st.cur,layerId:x.st.sel,text:x.text,original:x.original})),
      side:cop(side),mount:cop(mount),activeDocumentId:current.id};
  }
  async function save(){
    if(!session||!ready())return toast(Local.t('busy'));
    writing=true;
    try{
      const old=session,j=LabSkin.journal();
      const bundle=await io.pack(files());
      const name=Local.safeName(old.host.st.model.name)+'.assembly.zip';
      if(await Local.save(name,bundle.bytes,toast)&&old===session){
        LabSkin.confirmWritten(j.cursor);toast('✓ '+name);
      }
      return bundle;
    }catch(e){panel.message(errorText(e));}
    finally{writing=false;sync();}
  }
  async function open(file,repair){
    if(session&&S.dirty&&!confirm(word('leave')))return;
    await run(async take=>{
      const bundle=await io.open(file,repair);
      const records=[];
      for(const d of bundle.documents){
        LabSkin.check(d.obj);
        records.push(await take({doc:d.obj},d));
      }
      return ()=>begin(records[0],records[1],bundle);
    });
  }
  async function single(){
    protect();if(!session||!confirm(word('single')))return;
    const title=Local.safeName(S.model.name)+'.skin.json';
    if(await Local.save(title,LabSkin.saveText(),toast))toast('✓ '+title);
  }
  function errorText(e){
    if(['invalid','missingModule','hash','version','link','limit','blocked','returnFirst'].includes(e.code))return word(e.code);
    if(e?.message===Local.t('asset'))return word('asset');
    for(const k of ['large','busy','change','geometry','glb','missingMask'])if(e?.message===Local.t(k))return Local.t(k);
    return word('invalid');
  }
  // Use the r147 TransformControls math, but explicitly own each pointer.
  // A handle drag and the painter/orbit controller must never receive the same event.
  const modes={move:'translate',rotate:'rotate',scale:'scale'};
  const pickRay=new T.Raycaster(),pointer=new T.Vector2();
  const localPointer=e=>{
    const r=canvas.getBoundingClientRect();
    return {x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height,button:e.button};
  };
  function hit(e,hostOnly){
    const v=localPointer(e);
    updateMatrix();cam.updateMatrixWorld(true);pointer.set(v.x,v.y);
    pickRay.setFromCamera(pointer,cam);
    const units=[session.host];
    if(!hostOnly&&session.mod&&session.mount.visible)units.push(session.mod);
    const nodes=[],map=new Map();
    for(const u of units)u.st.model.root.traverseVisible(o=>{
      if(o.isMesh&&!o.userData.overlay){nodes.push(o);map.set(o,u);}
    });
    const h=pickRay.intersectObjects(nodes,false)[0];
    if(h)h.unit=map.get(h.object);
    return h;
  }
  function tool(next){
    if(drag)endDrag(false);
    if(next&&(!session?.mod||!session.mount.visible))return;
    if(next){
      choose('optic',false);
      if(!mode)savedTool=S.tool;
      if(S.tool!=='orbit')setTool('orbit');
      hideMark();
    }
    mode=next;
    if(!next&&savedTool){
      const old=savedTool;savedTool='';
      if(S.tool==='orbit'&&old!==S.tool)setTool(old);
    }
    if(modes[mode]){
      gizmo.setMode(modes[mode]);gizmo.attach(socket);gizmo.visible=true;
      // The built-in DOM handlers stay off. Call the public pointer methods
      // from capture listeners so Escape, capture loss and blur are atomic.
      gizmo.enabled=false;gizmo.updateMatrixWorld(true);
    }else{gizmo.detach();gizmo.visible=false;gizmo.axis=null;}
    if(session)canvas.style.cursor=mode==='pin'?'crosshair':S.tool==='orbit'?'grab':'crosshair';
    panel?.sync();dirty();
  }
  function toolChanged(t){if(t!=='orbit')hideMark();if(mode&&t!=='orbit'){savedTool='';tool('');}}
  const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
  function beginDrag(e){
    if(!session||e.button!==0||!e.isPrimary)return;
    if(loading||drag){stop(e);return;}
    if(mode==='pin'){
      const h=hit(e,true);stop(e);
      if(!h)return;
      const p=anchor.worldToLocal(h.point.clone());
      const v=cop(session.side.placements[0].transform);
      v.position=p.toArray();tool('');
      try{reposition(v);}catch(err){panel.message(errorText(err));}
      return;
    }
    if(modes[mode]){
      cam.updateMatrixWorld(true);updateMatrix();gizmo.updateMatrixWorld(true);
      const data=localPointer(e);gizmo.pointerHover(data);
      if(gizmo.axis){
        stop(e);
        const {enabled,autoRotate}=controls;
        controls.enabled=false;controls.autoRotate=false;
        drag={id:e.pointerId,enabled,autoRotate,initial:cop(session.side.placements[0].transform)};
        canvas.setPointerCapture(e.pointerId);
        gizmo.pointerDown(data);
        if(!gizmo.dragging)endDrag(false);
        return;
      }
    }
    if(S.tool==='orbit')pick={x:e.clientX,y:e.clientY,id:e.pointerId};
  }
  function moveDrag(e){
    if(!session)return;
    if(drag){
      stop(e);if(drag.id!==e.pointerId)return;
      gizmo.pointerMove({...localPointer(e),button:-1});
      panel?.numbers(values(fromObject()));dirty();return;
    }
    if(!modes[mode]||e.buttons)return;
    gizmo.pointerHover(localPointer(e));dirty();
  }
  function endDrag(ok){
    const d=drag;if(!d)return;
    drag=null;const t=fromObject();
    gizmo.pointerUp({button:0});controls.enabled=d.enabled;controls.autoRotate=d.autoRotate;
    if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id);
    toObject(d.initial);
    if(ok&&JSON.stringify(t)!==JSON.stringify(d.initial)){
      try{reposition(t);}catch(e){panel.message(errorText(e));}
    }
    sync();dirty();
  }
  function click(e){
    if(!session)return;
    if(drag){stop(e);if(e.pointerId===drag.id)endDrag(true);return;}
    const p=pick;pick=null;
    if(!p||p.id!==e.pointerId||Math.hypot(p.x-e.clientX,p.y-e.clientY)>4||S.tool!=='orbit'||!ready())return;
    const h=hit(e,false);if(!h)return;
    const mat=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
    const target=h.unit===session.host?'host':'optic';
    choose(target,false);
    const i=S.slots.findIndex(s=>s.mat===mat);
    if(i>=0){
      S.cur=i;S.sel=slot().layers.at(-1).id;S.maskEdit=false;
      renderAll();uvFit();highlight(i,h.object);sync();
    }
  }
  canvas.addEventListener('pointerdown',beginDrag,true);
  canvas.addEventListener('pointermove',moveDrag,true);
  canvas.addEventListener('pointerup',click,true);
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(drag?.id===e.pointerId)endDrag(false);
    if(pick?.id===e.pointerId)pick=null;
  },true);
  addEventListener('blur',()=>{pick=null;endDrag(false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endDrag(false);});
  addEventListener('keydown',e=>{
    if(!session)return;
    if(drag||e.key==='Escape'&&mode){
      stop(e);
      if(e.key==='Escape'){if(drag)endDrag(false);else tool('');}
    }
  },true);
  addEventListener('beforeunload',e=>{
    if(stash?.state.dirty){e.preventDefault();e.returnValue='';}
  });
  const api={word,identify,address,restore,active,locked,toolChanged,highlight,sync,start,install,choose,
    paint,reset,reposition,edit,tool,toggle,detach,save,open,close,single,stats,files,values,errorText,
    resetCamera,updateMatrix,backgroundMotion,prune,canvasBytes,list:()=>ATT.slice(),io,inspect:()=>({session,gizmo,anchor,offset,socket,park,retained:retained.size,dragging:!!drag})};
  panel=fittingPanel(word,api);
  return api;
}
