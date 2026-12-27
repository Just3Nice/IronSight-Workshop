// Inserted into the local Map Maker scope by the exact-page transformer.
function mapTools(){
  const {need,t}=Local;
  const status=new WeakMap(),metrics=mapMeasure(THREE,Local.mesh.order);
  const handle=new THREE.Group();
  handle.name='Local group pivot';
  scene.add(handle);
  let drag=null,loading=false,writing=false;
  const active=()=>S.sel.map(k=>S.objs.get(k)).filter(o=>o&&!o.d.locked);
  function centre(list){
    return list.reduce((p,o)=>p.add(o.g.position),new THREE.Vector3()).multiplyScalar(1/list.length);
  }
  function attach(){
    const a=active();
    if(!a.length||mode==='select')return tc.detach();
    if(a.length===1)return tc.attach(a[0].g);
    handle.position.copy(centre(a));handle.quaternion.identity();handle.scale.setScalar(1);
    handle.updateMatrixWorld(true);tc.attach(handle);
  }
  function capture(list,target){
    return {
      target,centre:target.position.clone(),inv:target.quaternion.clone().invert(),
      baseScale:target.scale.x,
      items:list.map(({g,d})=>({g,d,p:g.position.clone(),q:g.quaternion.clone(),s:g.scale.x}))
    };
  }
  function apply(tr,position,delta,ratio){
    if(!Number.isFinite(ratio)||ratio<=0)ratio=0.01;
    const min=tr.items.reduce((lo,o)=>Math.max(lo,0.01/o.s),0);
    ratio=Math.max(min,ratio);
    for(const o of tr.items){
      o.g.position.copy(o.p).sub(tr.centre).multiplyScalar(ratio).applyQuaternion(delta).add(position);
      o.g.quaternion.copy(delta).multiply(o.q).normalize();
      o.g.scale.setScalar(o.s*ratio);
    }
    for(const helper of boxHelpers.values())helper.update();
    dirty();
  }
  function finish(tr){
    commit(()=>{
      for(const {g,d} of tr.items)if(S.objs.get(d.id)?.g===g){
        // Preserve sub-millimetre group placement through successive rotations.
        d.pos=g.position.toArray().map(x=>+(x*100).toFixed(6));
        d.rot=[g.rotation.x,g.rotation.y,g.rotation.z].map(x=>+(x*180/Math.PI).toFixed(7));
        d.scale=+g.scale.x.toFixed(8);
        // Use exactly the cm/degree/scale precision written to disk.
        place(g,d);
      }
    });
    select(S.sel);emit('moved');
  }
  function startDrag(flag){
    if(flag){
      const items=active();drag=items.length&&tc.object?capture(items,tc.object):null;
    }else if(drag){
      const completed=drag;drag=null;finish(completed);
    }
  }
  function changed(){
    if(!drag||tc.object!==drag.target)return;
    const p=drag.target,ratio=p.scale.toArray().map(v=>v/drag.baseScale);
    const factor=ratio.reduce((a,b)=>Math.abs(b-1)>Math.abs(a-1)?b:a,1);
    const pos=p.position.clone(),q=p.quaternion.clone().multiply(drag.inv).normalize();
    apply(drag,pos,q,mode==='scale'?factor:1);
  }
  function rotate(degrees,axis='y'){
    const a=active();
    if(!a.length||drag)return;
    const basis={x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis];
    need(basis&&Number.isFinite(degrees));
    const origin=centre(a);
    const tr=capture(a,{position:origin,quaternion:new THREE.Quaternion(),scale:{x:1}});
    apply(tr,origin,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...basis),THREE.MathUtils.degToRad(degrees)),1);
    finish(tr);
  }
  // A key denotes the fixed side in each LOCAL axis. Default keeps the base
  // on the ground and the X and Z centres fixed, like the stock size inputs.
  const fixed=[0,-1,0];
  let guide=null,turnAngle=15;
  function clearGuide(){
    if(!guide)return;
    scene.remove(guide);guide.geometry.dispose();guide.material.dispose();guide=null;dirty();
  }
  function extents(o){
    const geo=o.g.children[0].geometry;
    if(!geo.boundingBox)geo.computeBoundingBox();
    return geo.boundingBox;
  }
  function at(box,axis,side){
    const lo=box.min.getComponent(axis),hi=box.max.getComponent(axis);
    return side===0?(lo+hi)*.5:side<0?lo:hi;
  }
  function guideAt(o,k,side){
    clearGuide();
    const box=extents(o),points=[],mesh=o.g.children[0];
    mesh.updateWorldMatrix(true,false);
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const pt=new THREE.Vector3();
      for(const [index,value] of [[k,side],[(k+1)%3,u],[(k+2)%3,v]])pt.setComponent(index,at(box,index,value));
      points.push(pt.applyMatrix4(mesh.matrixWorld));
    }
    guide=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({color:0x37f4ce,depthTest:false,depthWrite:false,transparent:true}));
    guide.renderOrder=999;guide.frustumCulled=false;scene.add(guide);dirty();
  }
  function resizeBrush(d,k,cm){
    const o=S.objs.get(d.id);
    if(!o||o.d!==d||d.locked||d.type!=='brush'||drag||!Number.isFinite(cm)||k<0||k>2)return;
    const size=(d.size||BR[d.ref][2]).slice(),metres=Math.max(1,cm)/100;
    if(size[k]===metres)return;
    // Transform the anchor in the object's rotated and scaled coordinate system.
    const delta=new THREE.Vector3().setComponent(k,(size[k]-metres)*at(extents(o),k,fixed[k]));
    delta.multiply(o.g.scale).applyQuaternion(o.g.quaternion);
    const next=d.pos.map((v,i)=>+(v+100*delta.getComponent(i)).toFixed(6));
    if(next.some(v=>!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER))return toast(t('bad'));
    commit(()=>{d.pos=next;d.size=size;d.size[k]=metres;rebuild(d.id);});
  }
  function anchorBar(det,d){
    const o=S.objs.get(d.id);
    if(!o||d.locked)return;
    const part=document.createElement('div');
    part.className='lab-anchor';
    part.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:2px 0 10px';
    const title=document.createElement('span');
    title.textContent=t('pin');title.style.cssText='font-size:12px;grid-column:1/-1';part.append(title);
    for(const [k,axis] of ['X','Y','Z'].entries()){
      const row=document.createElement('div');
      row.style.cssText='display:flex;gap:1px;min-width:0';row.setAttribute('role','group');
      row.setAttribute('aria-label',axis+' · '+t('pin'));part.append(row);
      const refresh=()=>Array.from(row.children).forEach((el,i)=>{
        el.setAttribute('aria-pressed',String(i-1===fixed[k]));
        el.style.backgroundColor=i-1===fixed[k]?'#154a49':'';
        el.style.color=i-1===fixed[k]?'#a8fff0':'';
      });
      for(const side of [-1,0,1]){
        const b=document.createElement('button');
        b.type='button';b.textContent=['−','•','+'][side+1];
        b.dataset.axis=axis;b.dataset.pin=side;
        b.title=axis+' · '+t(['low','mid','high'][side+1]);b.setAttribute('aria-label',b.title);
        b.style.cssText='min-width:0;width:33%;padding:4px 0;justify-content:center;font-size:14px;line-height:1.3';
        b.onmouseenter=b.onfocus=()=>guideAt(o,k,side);
        b.onmouseleave=b.onblur=clearGuide;
        b.onclick=()=>{fixed[k]=side;refresh();guideAt(o,k,side);};row.append(b);
      }
      refresh();
    }
    det.append(part);
  }
  function groupPaint(host){
    const rows=active().filter(o=>o.d.type==='brush');
    if(!rows.length)return;
    const section=document.createElement('div');
    section.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0';
    const tint=document.createElement('input');
    tint.type='color';tint.value=rows[0].d.color||BR[rows[0].d.ref][3];tint.id='lab-group-color';
    tint.setAttribute('aria-label',t('paintMany'));tint.style.cssText='width:42px;height:28px;padding:1px';
    const submit=document.createElement('button');submit.type='button';submit.id='lab-group-apply';
    submit.textContent=t('paintMany')+' · '+rows.length;
    submit.onclick=()=>{
      if(drag)return;
      commit(()=>{
        for(const {d,g} of rows){
          if(d.locked||S.objs.get(d.id)?.g!==g)continue;
          d.color=tint.value;g.children[0].material=stdMat(d.color);
        }
      });
      select(S.sel);
    };
    section.append(tint,submit);host.append(section);
  }
  function rotationBar(host){
    groupPaint(host);
    if(active().length<2)return;
    const panel=document.createElement('div'),title=document.createElement('div');
    title.textContent=t('turn');panel.append(title);
    panel.style.cssText='margin:10px 0;display:grid;gap:6px;font-size:12px';
    const row=document.createElement('div');
    row.style.cssText='display:flex;flex-wrap:wrap;gap:4px';
    const input=document.createElement('input');
    input.type='number';input.value=turnAngle;input.min='0.1';input.max='360';input.step='0.1';
    input.style.cssText='width:78px';input.setAttribute('aria-label',t('turn')+' (°)');
    const angle=document.createElement('label');angle.append(input,' °');panel.append(angle);
    for(const axis of ['x','y','z'])for(const sign of [-1,1]){
      const b=document.createElement('button');
      b.type='button';b.textContent=axis.toUpperCase()+(sign===1?'+':'−');
      b.style.cssText='padding:5px 7px;min-width:32px';b.title=t('turn')+' · '+b.textContent;
      b.onclick=()=>{if(input.reportValidity()&&+input.value>0){turnAngle=Number(input.value);rotate(sign*turnAngle,axis);}};row.append(b);
    }
    panel.append(row);host.append(panel);
  }
  function fillNode(g,d,placeholder,assets){
    status.set(g,'loading');
    const install=obj=>{
      if(!obj){status.set(g,'missing');return;}
      g.remove(placeholder);placeholder.geometry.dispose();placeholder.material.dispose();
      g.add(obj);if(S.wire)setWire(obj,true);
      status.set(g,'ready');
      if(g.parent){dirty();refreshStatus();}
    };
    // An embedded model is already decoded and can be exported right after Undo.
    if(d.type==='import')install(importMeshes(d.ref,assets));
    else modelMeshes(d.ref).then(install).catch(()=>{status.set(g,'missing');});
  }
  // Pieces created by the player can be used across maps. An imported
  // document can also contain a piece with the same ID but a different shape.
  // Project snapshots keep that exact piece, never its browser namesake.
  let pieces=[];
  const documentPieces=()=>pieces;
  function allPieces(){
    const local=new Set(pieces.map(x=>x.id));
    return pieces.concat(S.pieces.filter(x=>!local.has(x.id)));
  }
  function addPiece(pc){
    const ids=new Set(allPieces().map(x=>x.id));
    while(ids.has(pc.id))pc.id+='a';
    S.pieces.push(pc);
    commit(()=>{pieces=pieces.concat(pc);});
  }
  function dropPiece(pc){
    S.pieces=S.pieces.filter(p=>p.id!==pc.id||JSON.stringify(p)!==JSON.stringify(pc));
    if(pieces.includes(pc))commit(()=>{pieces=pieces.filter(p=>p!==pc);});
  }
  function startNew(){
    push(S.hist,wrap());S.fut.length=0;S.imports=new Map();pieces=[];
    renderPlace();renderTree();renderTiles();
  }
  const wrap=()=>({json:last,imports:S.imports});
  function push(stack,item){
    stack.push(item);
    if(stack.length>200)stack.splice(0,stack.length-200);
  }
  function restoreMap(entry,keep=false){
    const json=typeof entry==='string'?entry:entry.json;
    const assets=typeof entry==='string'?S.imports:entry.imports;
    const data=JSON.parse(json);
    const doc={format:'ironsight-map',version:1,objects:data.objs,groups:data.groups||{},pieces:data.pieces||[]};
    // The runtime stores glb64, whereas saved documents use glb.
    doc.imports=Object.fromEntries([...assets].map(([id,a])=>[id,{glb:a.glb64}]));
    mapProfile(doc,()=>{throw Error(t('bad'));});
    const rows=new Map();
    let next=S.seq,group=S.gseq;
    for(const d of data.objs){
      d.rot??=[0,0,0];d.scale??=1;
      const g=nodeFor(d,assets);place(g,d);
      rows.set(d.id,{g,d});
      if(/^o\d{1,12}$/.test(d.id))next=Math.max(next,Number(d.id.slice(1))+1);
    }
    for(const id of Object.keys(doc.groups))if(/^g\d{1,12}$/.test(id))group=Math.max(group,Number(id.slice(1))+1);
    const before={pieces,objects:S.objs,groups:S.groups,name:S.name,imports:S.imports,last,sel:S.sel,seq:S.seq,gseq:S.gseq};
    try{
      for(const o of before.objects.values())world.remove(o.g);
      pieces=doc.pieces;S.objs=rows;S.groups=doc.groups;S.name=data.name??'Untitled map';
      S.seq=next;S.gseq=group;S.imports=assets;
      for(const o of rows.values())world.add(o.g);
      last=snap();select(keep?before.sel:[]);$('#projName').textContent=S.name;
    }catch(err){
      for(const o of rows.values())world.remove(o.g);
      Object.assign(S,{objs:before.objects,name:before.name,groups:before.groups,imports:before.imports,seq:before.seq,gseq:before.gseq});
      pieces=before.pieces;last=before.last;
      for(const o of before.objects.values())world.add(o.g);
      select(before.sel);throw err;
    }
    save();historyUI();
  }
  function history(back){
    const from=back?S.hist:S.fut,to=back?S.fut:S.hist;
    if(!from.length||drag||loading)return;
    const prior=wrap(),entry=from.at(-1);
    try{restoreMap(entry,true);}
    catch{return toast(t('history'));}
    from.pop();push(to,prior);historyUI();renderPlace();renderTree();renderTiles();
    say(back?'Undo':'Redo');
  }
  const idle=()=>!drag&&!loading&&!writing;
  const location=()=>({last,objects:S.objs,assets:S.imports,size:S.imports.size});
  const same=token=>idle()&&token.last===last&&token.objects===S.objs&&token.assets===S.imports&&token.size===S.imports.size;
  function publish(rows,imports,ids){
    need(idle(),'busy');
    const prior=wrap();
    restoreMap({json:JSON.stringify({name:S.name,objs:rows,groups:S.groups,pieces}),imports});
    push(S.hist,prior);S.fut.length=0;historyUI();renderTree();renderTiles();select(ids);dirty();
  }
  async function open(f){
    if(!f)return;
    if(loading||drag)return toast(t('busy'));
    const marker=last,assets=S.imports,assetCount=assets.size,collection=S.objs;
    loading=true;
    let done=false;
    try{
      const doc=await Local.project(f,'map');
      Local.known(doc,'format version name saved objects imports groups pieces');
      if(doc.name!=null)need(typeof doc.name==='string');
      for(const im of Object.values(doc.imports||{}))Local.known(im,'name size glb cat col','/imports/*');
      mapProfile(doc,(path,code)=>{throw Error(t('bad')+' · '+path+' ('+code+')');});
      const prepared=new Map();
      for(const [id,im] of Object.entries(doc.imports||{})){
        need(im.glb.length<=140*1048576,'large');
        const bytes=Local.validGlb(b64ToBuf(im.glb),true);
        await addImport(id,im.name,bytes,im.cat,im.col,prepared);
      }
      need(!drag&&last===marker&&S.imports===assets&&assets.size===assetCount&&S.objs===collection,'change');
      const old=wrap();
      const next={json:JSON.stringify({name:doc.name,objs:doc.objects,groups:doc.groups||{},pieces:doc.pieces||[]}),imports:prepared};
      restoreMap(next);
      push(S.hist,old);S.fut.length=0;done=true;
      const known=new Set(S.pieces.map(p=>p.id));
      for(const pc of pieces)if(!known.has(pc.id)&&!pc.objs.some(o=>o.type==="import")){S.pieces.push(pc);known.add(pc.id);}
      savePieces();historyUI();renderPlace();renderTree();renderTiles();focusSel();
      toast('✓ '+f.name,[Local.word('undo'),undo]);return true;
    }catch(e){info(done?t('failed'):t('bad'),[String(e.message||e)]);}
    finally{loading=false;}
  }
  function frozenScene(){
    const root=new THREE.Group();root.name='ironsight_map';
    const materials=new Set();
    const dispose=()=>materials.forEach(m=>m.dispose());
    try{
      for(const {g,d} of S.objs.values()){
        if(d.hidden)continue;
        if(d.type==='model'||d.type==='import')need(status.get(g)==='ready','asset');
        const clone=g.clone(true);
        clone.name=d.type+':'+d.ref+'#'+d.id;
        clone.userData={mapId:d.id,type:d.type,ref:d.ref,name:d.name,pos_cm:d.pos.slice(),rot_deg:d.rot.slice(),
          scale:d.scale,collision:d.collision!==false,note:d.note||'',locked:!!d.locked,groupId:d.group??null};
        if(d.type==='brush')clone.userData.size_m=(d.size||BR[d.ref][2]).slice();
        if(d.surface!=null)clone.userData.surface=structuredClone(d.surface);
        clone.traverse(o=>{
          if(o.isLight||o.isSprite||o.isLineSegments)o.visible=false;
          if(o.material){
            const mat=m=>{const x=m.clone();materials.add(x);x.wireframe=false;return x;};
            o.material=Array.isArray(o.material)?o.material.map(mat):mat(o.material);
          }
        });
        root.add(clone);
      }
      need(root.children.length,'visible');
      root.updateMatrixWorld(true);
      return {root,dispose};
    }catch(e){dispose();throw e;}
  }
  async function proof(){
    // Capture the same revision for scene and document before any asynchronous
    // work. Loading the produced GLB checks actual vertices and vertex colours.
    const token=location(),nm=Local.safeName(S.name);
    const text=JSON.stringify(projectDoc()),doc=JSON.parse(text);
    const {root,dispose}=frozenScene();
    let actual=null;
    try{
      const glb=await Local.glbOf(root);
      Local.validGlb(glb,true);actual=await metrics.load(glb);
      const audit=metrics.compare(doc,actual,root,BR);
      return {nm,text,doc,glb,audit,token};
    }finally{dispose();if(actual)metrics.dispose(actual);}
  }
  async function exportLevel(){
    if(writing||drag||loading)return toast(t('busy'));
    writing=true;
    try{
      const {nm,text,glb,audit}=await proof();
      const enc=new TextEncoder();
      if(audit.status==='failed'){
        const first=audit.errors[0];
        return info(t('failed'),[t('worldMismatch')+' · '+first.kind+' · #'+first.row]);
      }
      if(audit.status==='partial'&&!confirm(t('partialMap')+' · '+audit.unchecked))return;
      const files={[nm+'.map.json']:enc.encode(text),[nm+'.glb']:[new Uint8Array(glb),{level:0}],
        'geometry-check.json':enc.encode(JSON.stringify(audit,null,2)),
        'README.txt':enc.encode('Map Maker\\r\\n'+nm+'.map.json · project\\r\\n'+nm+'.glb · visible objects\\r\\ngeometry-check.json · local measurements (m)\\r\\n')};
      const zip=fflate.zipSync(files);
      if(await download(nm+'_export.zip',zip)){emit('saved');toast('✓ '+nm+'_export.zip');}
    }catch(error){info(t('failed'),[String(error.message||error)]);}
    finally{writing=false;}
  }
  function autosave(){
    try{
      // Never promise recovery for a map whose embedded GLBs are not in the autosave.
      if(S.imports.size||[...S.objs.values()].some(o=>o.d.type==='import')){
        S.savedAt=null;$('#saved').textContent='· '+t('saveFile');return;
      }
      localStorage.setItem('rvLab03_map_autosave',snap());S.savedAt=new Date();
    }catch{S.savedAt=null;}
    showSaved();
  }
  function catalog(){
    let auditPack=null;
    const clear=()=>{
      if(auditPack&&PACKS.get(auditPack[0])===auditPack[1])PACKS.delete(auditPack[0]);
      auditPack=null;
    };
    return {
      ready:()=>!drag&&!loading,
      name:()=>S.name,
      snapshot:()=>JSON.stringify(projectDoc()),
      thumbnail(){try{return Local.preview(renderer,scene,cam,canvas,[tc,guide,...boxHelpers.values()]);}finally{dirty();}},
      proceed:()=>!S.objs.size||confirm(t('replaceMap')),
      open,
      count:()=>CAT.ok?CAT.list.length:0,
      list(){
        return CAT.list.map((m,index)=>({index,id:String(m.path||'').toLowerCase(),label:m.label,m,group:'model',file:CAT.packs?.[m.bundle]?.[0]||''}))
          .sort((a,b)=>String(a.file).localeCompare(String(b.file)));
      },
      async refresh(){
        CAT.failed=false;CAT.ok=false;
        await loadCatalog();
      },
      async check({m}){
        const spec=CAT.packs?.[m.bundle];
        need(spec&&spec[0],'asset');
        const [file,hash]=spec;
        if(auditPack&&auditPack[0]!==file)clear();
        const own=!PACKS.has(file),job=loadPack(file,hash);
        if(own)auditPack=[file,job];
        const part=(await job).get(m.bundle);
        need(part,'asset');
        const {doc,bytes}=part,node=doc.nodes?.find(x=>x.name===m.id&&x.mesh!==undefined);
        const primitives=doc.meshes?.[node?.mesh]?.primitives;
        need(primitives?.length,'asset');
        function accessor(id,kind){
          const acc=doc.accessors?.[id],view=doc.bufferViews?.[acc?.bufferView];
          need(acc&&view&&acc.type===kind&&CTYPE[acc.componentType]&&Number.isSafeInteger(acc.count)&&acc.count>0,'asset');
          const start=(view.byteOffset||0)+(acc.byteOffset||0);
          const length=acc.count*NCOMP[kind]*CTYPE[acc.componentType].BYTES_PER_ELEMENT;
          need(Number.isSafeInteger(start)&&start>=0&&start+length<=bytes.length&&length+(acc.byteOffset||0)<=view.byteLength,'asset');
          return acc.count;
        }
        let tris=0;
        for(const primitive of primitives){
          const attrs=primitive.attributes,n=accessor(attrs?.POSITION,'VEC3');
          if(attrs.NORMAL!==undefined)need(accessor(attrs.NORMAL,'VEC3')===n,'asset');
          if(attrs.TEXCOORD_0!==undefined)need(accessor(attrs.TEXCOORD_0,'VEC2')===n,'asset');
          const count=primitive.indices===undefined?n:accessor(primitive.indices,'SCALAR');
          need(count%3===0,'asset');tris+=count/3;
        }
        return tris;
      },
      end:clear
    };
  }
  return {metrics,proof,addPiece,dropPiece,startNew,documentPieces,allPieces,idle,location,same,publish,frozenScene,catalog,anchorBar,clearGuide,resizeBrush,attach,startDrag,changed,rotate,rotationBar,fillNode,restoreMap,history,open,exportLevel,autosave};
}
