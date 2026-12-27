// Workshop changes for the verified local copy only. This module runs inside
// the editor scope so that it can leave the live scene alone while loading.
function skinTools(){
  const {need,t}=Local;
  let revision=0,loading=false,saving=false,writing=false;
  // Revision is an async conflict guard. A cursor identifies content, including
  // undo/redo across a confirmed save. History depth is not a content identity.
  let cursor=0,checkpoint=0,provisional=null;
  const destinations=new WeakMap();
  function point(){return {cursor,edited:!!S.model?.edited};}
  function displayDirty(){
    S.dirty=cursor!==checkpoint;
    const title=$('#projName');
    if(title)title.toggleAttribute('data-lab-unsaved',S.dirty);
  }
  function arrive(prev){
    cursor=prev?.cursor??revision;
    if(S.model&&prev&&!Fitting?.active())S.model.edited=prev.edited;
    displayDirty();
  }
  function cancelModel(entry){
    if(provisional?.entry!==entry)return;
    S.hist=provisional.hist;S.fut=provisional.fut;
    provisional=null;revision++;arrive(destinations.get(entry));historyUI();scheduleSave();
  }
  const channels=new WeakMap();
  const originals=new WeakMap();
  const clonePaint=(canvas,size)=>{const copy=makeCanvas(size);copy.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0,size,size);return copy;};
  function deepLayer(layer,res){
    const result={...layer};
    for(const k of ['canvas','lmask'])if(layer[k])result[k]=clonePaint(layer[k],res||layer[k].width);
    if(layer.anim)result.anim={...layer.anim};
    return result;
  }
  function copy(){
    if(!slot())return;
    S.clip=slot().layers.filter(l=>l.type!=='base').map(l=>deepLayer(l));
    Transfer?.remember();toast('✓ '+S.clip.length);
  }
  function paste(){
    const s=slot();
    if(!s||!S.clip?.length)return toast(t('bad'));
    if(Transfer?.foreign())return Transfer.paste();
    const clones=S.clip.map(l=>({...deepLayer(l,S.res),id:'l'+S.seq++}));
    commitProps(()=>{s.layers.push(...clones);S.sel=clones.at(-1).id;});
    renderProps();toast('✓ '+clones.length);
  }
  function mark(entry){
    provisional=entry?.kind==='model'?{entry,hist:S.hist.slice(),fut:S.fut.slice()}:null;
    if(entry){destinations.set(entry,point());Fitting?.identify(entry);}
    cursor=++revision;displayDirty();
  }
  function track(back){
    const from=back?S.hist:S.fut,to=back?S.fut:S.hist;
    if(!from.length||LabInput.active()||loading)return;
    const entry=from.at(-1);
    if(Fitting&&!Fitting.address(entry))return toast(t('history'));
    if(entry.kind!=='assembly'&&!S.slots.some(s=>s.id===entry.slot))return toast(t('history'));
    const exploded=EX.t;
    if(entry.kind==='model')exReset();
    const before=point();
    let now;
    try{now=entry.kind==='assembly'?Fitting.restore(entry):applyState(entry);}
    catch{toast(t('history'));}
    finally{if(entry.kind==='model'&&exploded&&!M.on)setExplode(exploded);}
    if(!now)return toast(t('history'));
    Fitting?.identify(now,entry);from.pop();to.push(now);LabInput.trim(back);
    provisional=null;destinations.set(now,before);
    revision++;arrive(destinations.get(entry));afterHist(entry);Fitting?.sync();say(back?'Undo':'Redo');
  }
  // Grayscale masks (notably legacy JPEGs) are opaque. destination-in uses
  // alpha only. Preserve existing alpha, translate *only* a monochrome map
  // and refuse to advertise flat or ambiguous maps as selective coverage.
  function coverage(src){
    if(!src)return null;
    const w=src.naturalWidth||src.width,h=src.naturalHeight||src.height;
    need(w>0&&h>0&&w*h<=16777216,'large');
    const cv=makeCanvas(w,h),x=cv.getContext('2d',{willReadFrequently:true});
    x.drawImage(src,0,0);
    const im=x.getImageData(0,0,w,h),p=im.data;
    let alpha=false,gray=true,min=255,max=0;
    for(let i=0;i<p.length;i+=4){
      if(p[i+3]!==255)alpha=true;
      if(Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2])>2)gray=false;
      min=Math.min(min,p[i]);max=Math.max(max,p[i]);
    }
    if(alpha)return src;
    if(!gray||min===max)return null;
    for(let i=0;i<p.length;i+=4){
      p[i+3]=p[i];p[i]=p[i+1]=p[i+2]=255;
    }
    x.putImageData(im,0,0);return cv;
  }
  function check(doc,layersOnly=false){
    const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
    need(doc&&doc.format==='ironsight-skin'&&doc.version===1&&doc.model);
    need(Array.isArray(doc.slots)&&doc.slots.length>0&&doc.slots.length<=256);
    Local.known(doc,'format version saved res geo fx model slots imgs');
    Local.known(doc.model,doc.model.kind==='game'?'kind id name':'kind name glb','/model');
    need(doc.model.name==null||typeof doc.model.name==='string');
    if(doc.imgs!=null)need(typeof doc.imgs==='object'&&!Array.isArray(doc.imgs));
    const used=new Set();
    const res=doc.res??S.res;
    need(Number.isInteger(res)&&res>0&&res<=4096,'large');
    if(doc.model.kind==='game'){
      need(typeof doc.model.id==='string'&&doc.model.id.length&&doc.model.id.length<=512);
      if(!layersOnly)need([...GUNS,...ALT,...ATT].some(g=>g.id===doc.model.id),'asset');
    }else{
      need(doc.model.kind==='import'&&typeof doc.model.glb==='string'&&doc.model.glb.length<=140*1048576,'glb');
    }
    let planes=doc.slots.length*2;
    const ids=new Set();
    for(const s of doc.slots){
      Local.known(s,'name finish rough metal nstr layers','/slots/*');
      if(s.name!=null)need(typeof s.name==='string','wrongSlot');
      need(s&&Array.isArray(s.layers)&&s.layers.length>0&&s.layers.length<=1024);
      need(s.layers.filter(l=>l?.type==='base').length===1);
      for(const k of ['rough','metal','nstr'])if(s[k]!=null)need(Number.isFinite(s[k]));
      for(const layer of s.layers){
        need(layer&&typeof layer.type==='string'&&has(KINDS,layer.type)&&typeof layer.id==='string'&&layer.id.length>0&&!ids.has(layer.id));
        if(layer.type==='paint')need(typeof layer.canvas==='string','asset');
        for(const k of ['zone','zoneId','zones','zoneIds','targetZone'])if(has(layer,k))Local.unsupported('/slots/*/layers/*/'+k);
        need(['all','camo','nocamo'].includes(layer.where??'all'));
        if(layer.blend!=null)need(BLENDS.some(b=>b[0]===layer.blend));
        if(layer.type==='gradient'){
          const validator=tmpx.createLinearGradient(0,0,1,0);
          for(const c of [layer.c1,layer.c2]){
            need(typeof c==='string'&&c.length<=512);
            try{validator.addColorStop(0,c);}catch{need(false);}
          }
        }
        for(const k of ['bright','tintAmt','ox','oy','x','y','size','angle','scale','rot','amount'])
          if(layer[k]!=null)need(Number.isFinite(layer[k]));
        if(layer.anim){
          need(ANIMS.some(a=>a[0]===layer.anim.type));
          for(const k of ['dir','speed','amount'])if(layer.anim[k]!=null)need(Number.isFinite(layer.anim[k]));
        }
        ids.add(layer.id);
        if(layer.opacity!==undefined)need(Number.isFinite(layer.opacity)&&layer.opacity>=0&&layer.opacity<=1);
        if(layer.img||['image','sticker','camo'].includes(layer.type)){
          used.add(layer.img);
          need(!['__proto__','constructor','prototype'].includes(layer.img));
          need(typeof layer.img==='string'&&has(doc.imgs||{},layer.img)&&typeof doc.imgs[layer.img]?.src==='string','asset');
        }
        for(const key of ['canvas','lmask'])if(layer[key]!=null){
          need(typeof layer[key]==='string'&&layer[key].startsWith('data:image/png;base64,'));planes++;
        }
      }
    }
    for(const [id,im] of Object.entries(doc.imgs||{})){
      if(!used.has(id))Local.unsupported('/imgs/*');
      Local.known(im,'src name','/imgs/*');
      if(im.name!=null)need(typeof im.name==='string');
    }
    need(planes*res*res*4<=512*1048576,'large');
    if(doc.geo){
      Local.known(doc.geo,'v parts added','/geo');
      need(doc.geo.v===1&&Array.isArray(doc.geo.parts)&&doc.geo.parts.length>0);
      need(doc.geo.added===-1||doc.geo.added==null||(Number.isInteger(doc.geo.added)&&doc.geo.added>=0&&doc.geo.added<doc.slots.length));
      for(const part of doc.geo.parts){
        Local.known(part,'name slot visible matrix pos nrm uv idx','/geo/parts/*');
        need(part.visible==null||typeof part.visible==='boolean');
        need(part&&Number.isInteger(part.slot)&&part.slot>=0&&part.slot<doc.slots.length);
        need(Array.isArray(part.matrix)&&part.matrix.length===16&&part.matrix.every(Number.isFinite));
        const elements=part.matrix,world=new THREE.Matrix4().fromArray(elements),det=world.determinant();
        need([3,7,11].every(k=>Math.abs(elements[k])<1e-10)&&Math.abs(elements[15]-1)<1e-10&&Number.isFinite(det)&&det!==0,'meshBad');
        // Native editable parts decompose to position/quaternion/scale. A
        // shear or perspective matrix cannot survive that operation.
        const tr=new THREE.Vector3(),q=new THREE.Quaternion(),scale=tr.clone();
        world.decompose(tr,q,scale);
        const rebuilt=new THREE.Matrix4().compose(tr,q,scale).elements;
        need(rebuilt.every((v,k)=>Math.abs(v-elements[k])<=1e-5*Math.max(1,Math.abs(elements[k]))),'meshBad');
        const pos=new Float32Array(b64(part.pos));
        need(pos.length>=9&&pos.length%3===0&&pos.every(Number.isFinite));
        const count=pos.length/3;
        for(const [key,n] of [['nrm',3],['uv',2]])if(part[key]!=null){
          const data=new Float32Array(b64(part[key]));
          need(data.length===count*n&&data.every(Number.isFinite));
        }
        if(part.idx!=null){
          const index=new Uint32Array(b64(part.idx));
          need(index.length>0&&index.length%3===0&&index.every(v=>v<count));
        }else need(count%3===0);
      }
    }
    return res;
  }
  function release(root,slots){
    const owned=new Set();
    root.traverse(m=>{if(m.isMesh&&m.geometry)owned.add(m.geometry);});
    for(const s of slots){
      for(const x of [s.tex,s.mat,s.mat?.normalMap,s.origMat,originals.get(s)])if(x)owned.add(x);
    }
    for(const x of owned)try{x.dispose();}catch{}
  }
  function cleanDraft(st){
    for(const slot of st.slots){
      need(slot.layers.length>0);
      slot.mat.roughness=slot.rough;slot.mat.metalness=slot.metal;
      if(slot.mat.normalMap)slot.mat.normalScale.setScalar(slot.nstr);
    }
    st.sel=st.slots[0].layers.at(-1).id;
  }
  async function readLayers(doc,st,draft){
    const mapped=new Map();
    let imageBytes=0;
    for(const d of doc.slots)for(const layer of d.layers){
      if(layer.img&&!mapped.has(layer.img)){
        const source=doc.imgs[layer.img];
        need(typeof source.src==='string'&&/^(?:camos\/|data:image\/)/i.test(source.src),'asset');
        let key=layer.img;
        if(st.imgs.has(key)&&st.imgs.get(key).src!==source.src)key='im'+st.seq++;
        const img=await loadImg(source.src);
        imageBytes+=img.naturalWidth*img.naturalHeight*4+source.src.length;
        need(imageBytes<=384*1048576,'large');
        st.imgs.set(key,{img,src:source.src,name:source.name??'image'});mapped.set(layer.img,key);
      }
    }
    // Match before applyGeoDoc: it can create an extra native material for
    // appended parts, but must never silently invent missing model slots.
    const n=st.slots.length;
    need(doc.slots.length===n||(doc.geo?.added===n&&doc.slots.length===n+1),'wrongSlot');
    for(let i=0;i<n;i++)need(doc.slots[i].name==null||doc.slots[i].name===st.slots[i].name,'wrongSlot');
    if(doc.geo)draft.applyGeoDoc(doc.geo,doc.slots);
    need(st.slots.length===doc.slots.length);
    for(const [i,d] of doc.slots.entries()){
      const s=st.slots[i];
      for(const k of ['finish','rough','metal','nstr'])if(d[k]!=null)s[k]=d[k];
      const layers=[];
      for(const layer of d.layers){
        if(['camo','nocamo'].includes(layer.where)&&!s.mask)need(false,'missingMask');
        const copy={...layer};
        copy.where??='all';
        if(layer.anim)copy.anim={...layer.anim};
        if(copy.img)copy.img=mapped.get(copy.img);
        for(const k of ['canvas','lmask'])if(copy[k])copy[k]=clonePaint(await loadImg(copy[k]),st.res);
        layers.push(copy);
      }
      if(!layers.some(l=>l.type==='base'))layers.unshift(s.layers[0]);
      s.layers=layers;
    }
    st.fx=doc.fx||null;
    st.model.name=doc.model.name??st.model.name;
  }
  const sources=new WeakMap();
  async function stage(mode,arg,keep=null,size=null){
    const root=new THREE.Group();
    let st=null;
    try{
      if(camoReady)await camoReady;
      const doc=mode==='file'?await Local.project(arg,'skin'):mode==='project'?arg:null;
      const res=doc?check(doc):size??S.res;
      let seq=S.seq;
      if(doc)for(const id of Object.keys(doc.imgs||{}))if(/^im\d{1,12}$/.test(id))seq=Math.max(seq,Number(id.slice(2))+1);
      if(doc)for(const slot of doc.slots)for(const layer of slot.layers)if(/^l\d{1,12}$/.test(layer.id))seq=Math.max(seq,Number(layer.id.slice(1))+1);
      const images=new Map();
      for(const e of CAMOS)if(S.imgs.has(e.img))images.set(e.img,S.imgs.get(e.img));
      for(const layer of [...(S.clip||[]),...(keep||[])])if(layer.img&&S.imgs.has(layer.img))images.set(layer.img,S.imgs.get(layer.img));
      st={res,seq,imgs:images,model:null,slots:[],cur:0,sel:null,light:S.light,fx:null,maskEdit:false};
      const draft=workshopDraft(st,root);
      if(doc?.model.kind==='import')await draft.importModel(null,Local.validGlb(b64(doc.model.glb),true));
      else if(mode==='import'){
        if(arg.file)need(arg.file.size<=100*1048576,'large');
        await draft.importModel(arg.file,arg.buf);
      }else await draft.loadGun(doc?doc.model.id:arg,keep);
      need(st.model&&st.slots.length&&root.children.length,'asset');
      if(doc)await readLayers(doc,st,draft);
      cleanDraft(st);
      if(doc&&Local.original(doc))sources.set(st.model,Local.original(doc));
      return {root,st,added:draft.added()};
    }catch(err){
      if(st)release(root,st.slots);
      throw err;
    }
  }
  function journal(){return {cursor,checkpoint};}
  function adopt(ids){
    provisional=null;revision++;
    cursor=ids?.cursor??revision;checkpoint=ids?.checkpoint??cursor;
    displayDirty();
  }
  function confirmWritten(at){
    checkpoint=at;displayDirty();
  }
  async function replace(mode,arg,keep=null){
    if(Fitting?.active())throw Error(Fitting.word('returnFirst'));
    need(!loading&&!LabInput.active()&&!M.edit,'busy');
    const current=S.model,stamp=revision;
    loading=true;
    let committed=false;busy('…');
    let ready;
    try{
      ready=await stage(mode,arg,keep);
      const {root,st,added}=ready;
      need(S.model===current&&revision===stamp&&!LabInput.active()&&!M.edit,'change');
      // All asynchronous preparation finished. Only now touch the live model.
      const before={...S},children=[...holder.children],offset=holder.position.clone();
      const oldSlot=M.addSlot,exploded=EX.t,compare=CMP.on,priorRoot=new THREE.Group();
      if(M.on)exitModel();
      exReset();
      try{
        for(const c of children)priorRoot.add(c);
        for(const c of [...root.children])holder.add(c);
        M.addSlot=added;
        Object.assign(S,st,{light:before.light,hist:[],fut:[],dirty:false});
        syncUvTris();frame();recomposeAll();renderAll();historyUI();
        $('#projName').textContent=S.model.name;
      }catch(err){
        for(const c of [...holder.children])root.add(c);
        for(const c of children)holder.add(c);
        Object.assign(S,before);M.addSlot=oldSlot;holder.position.copy(offset);
        CMP.on=compare;if(exploded)setExplode(exploded);
        recomposeAll();renderAll();historyUI();
        throw err;
      }
      committed=true;provisional=null;checkpoint=cursor=++revision;
      if(keep?.length)cursor=++revision;
      displayDirty();
      release(priorRoot,before.slots);
      M.objs.clear();M.active=null;M.em=null;
      if(mode==='import'&&$('#dImp').open)$('#dImp').close();
      if(compare)setCompare(false);
      emit('gunloaded');scheduleSave();
      if(mode!=='project')toast('✓ '+S.model.name);
      return true;
    }finally{
      if(ready&&!committed)release(ready.root,ready.st.slots);
      loading=false;busy(false);
    }
  }
  async function attempt(mode,arg,keep){
    try{return await replace(mode,arg,keep);}
    catch(e){info(t('failed'),[String(e.message||e)]);return false;}
  }
  function saveText(){
    const doc=projectDoc(true);
    check(doc);
    const text=JSON.stringify(doc);
    need(new Blob([text]).size<=300*1048576,'large');
    return text;
  }
  async function saveNow(){
    if(Fitting?.active())return Fitting.save();
    if(!S.model||!S.slots.length)return toast(t('bad'));
    if(saving||loading||LabInput.active())return toast(t('busy'));
    saving=true;
    try{
      const written=cursor,model=S.model;
      const name=Local.safeName(S.model.name)+'.skin.json';
      const data=saveText();
      if(await download(name,data)){
        if(S.model===model){checkpoint=written;displayDirty();}
        toast('✓ '+name);emit('saved');
      }
    }catch(e){info(t('failed'),[String(e.message||e)]);}
    finally{saving=false;}
  }

  function positions(m){
    const g=m.geometry,p=g.attributes.position;
    need(p&&p.itemSize===3,'geometry');
    if(EX.t){
      const c=EX.cache.get(m);
      need(c&&c.geo===g&&c.n===p.count&&c.orig?.length===3*p.count,'geometry');
      return c.orig;
    }
    if(!p.isInterleavedBufferAttribute)return p.array;
    const out=new Float32Array(3*p.count);
    for(let i=0;i<p.count;i++)out.set([p.getX(i),p.getY(i),p.getZ(i)],3*i);
    return out;
  }
  function texture(source,image){
    const tx=new THREE.Texture(image);
    if(source){
      for(const k of ['flipY','encoding','wrapS','wrapT','mapping','minFilter','magFilter','rotation'])tx[k]=source[k];
      for(const k of ['repeat','offset','center'])tx[k].copy(source[k]);
    }
    tx.needsUpdate=true;return tx;
  }
  function snapshot(withPaint){
    const gc=new Set(),root=new THREE.Group();
    const dispose=()=>{for(const x of gc)try{x.dispose();}catch{}};
    try{
      const materials=new Map(),layers=[],used=new Set();
      const nm=Local.safeName(S.model.name);
      const project=withPaint?saveText():null;
      const visible=[];
      holder.traverseVisible(m=>{if(m.isMesh&&!m.userData.overlay)visible.push(m);});
      need(visible.length>0,'visible');
      if(withPaint){
        const bytes=S.slots.reduce((sum,s)=>sum+(s.mask?2:1)*S.res*S.res*4,0);
        need(bytes<=512*1048576,'large');
        for(const [i,s] of S.slots.entries()){
          const image=makeCanvas(S.res);
          stillFrame(()=>composeTo(s,image.getContext('2d',{willReadFrequently:true}),S.res));
          const mat=s.mat.clone();gc.add(mat);
          mat.wireframe=false;
          mat.map=texture(s.tex,image);gc.add(mat.map);
          if(mat.normalMap){
            mat.normalMap=texture(s.mat.normalMap,s.mat.normalMap.image);gc.add(mat.normalMap);
          }
          materials.set(s.mat,mat);
          const base=Local.safeName(s.name);
          let label=base,n=1;
          while(used.has(label.toLowerCase()))label=base+'_'+(++n);
          used.add(label.toLowerCase());
          layers.push({label,image,mask:s.mask?clonePaint(s.mask,S.res):null,
            finish:[i+1,s.name,s.finish,s.rough,s.metal,s.nstr].join(' · ')});
        }
      }
      holder.updateMatrixWorld(true);
      // A single-object export must never bake the fit, including non-uniform
      // scale, into the detached optic. Keep its native model coordinates.
      const native=Fitting?.active()?S.model.root.parent.matrixWorld.clone().invert():null;
      for(const [i,m] of visible.entries()){
        need(!m.isSkinnedMesh&&!m.isInstancedMesh,'geometry');
        const g=m.geometry.clone();gc.add(g);
        g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(positions(m)),3));
        g.computeBoundingSphere();g.computeBoundingBox();
        const mats=Array.isArray(m.material)?m.material:[m.material];
        function add(geo,mat,part){
          const mesh=new THREE.Mesh(geo,mat);
          mesh.name=(m.name||'part_'+(i+1))+part;mesh.matrixAutoUpdate=false;
          mesh.matrix.copy(m.matrixWorld);if(native)mesh.matrix.premultiply(native);mesh.matrixWorld.copy(mesh.matrix);
          mesh.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);
          root.add(mesh);
        }
        if(withPaint){
          const frozen=mats.map(x=>materials.get(x));
          need(frozen.every(Boolean),'geometry');
          add(g,Array.isArray(m.material)?frozen:frozen[0],'');
        }else if(mats.length>1&&g.groups.length){
          // r147 OBJExporter does not split an array of materials by group.
          const ix=g.index?.array;
          for(const [j,group] of g.groups.entries()){
            const {start,count,materialIndex=0}=group;
            need(mats[materialIndex]&&count%3===0&&start>=0&&start+count<=(ix?.length??g.attributes.position.count),'geometry');
            const part=new THREE.BufferGeometry();gc.add(part);
            for(const [k,a] of Object.entries(g.attributes))part.setAttribute(k,a);
            part.setIndex(new THREE.BufferAttribute(Uint32Array.from({length:count},(_,k)=>ix?ix[start+k]:start+k),1));
            add(part,mats[materialIndex],'_'+(j+1));
          }
        }else add(g,mats[0],'');
      }
      root.updateMatrixWorld(true);
      return {root,nm,project,layers,dispose};
    }catch(err){dispose();throw err;}
  }
  async function blobBytes(c){
    const p=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
    need(p&&p.size>0);
    return new Uint8Array(await p.arrayBuffer());
  }
  async function exportCurrent(zip){
    if(Fitting?.active()&&!confirm(Fitting.word('single')))return;
    if(writing||loading||LabInput.active())return toast(t('busy'));
    if(!S.model||!S.slots.length)return toast(t('bad'));
    writing=true;let frozen;
    try{
      frozen=snapshot(zip);
      const {root,nm,project,layers}=frozen,enc=new TextEncoder();
      if(!zip){
        const obj=new THREE.OBJExporter().parse(root);
        need(/^f /m.test(obj),'geometry');
        if(await download(nm+'.obj',enc.encode(obj)))toast('✓ '+nm+'.obj');
        return;
      }
      const glb=await Local.glbOf(root),prefix=nm+'/';
      const files=Object.create(null);
      files[prefix+nm+'.glb']=[new Uint8Array(glb),{level:0}];
      files[prefix+nm+'.skin.json']=enc.encode(project);
      for(const {label,image,mask} of layers){
        files[prefix+label+'_color_'+image.width+'.png']=[await blobBytes(image),{level:0}];
        if(mask)files[prefix+label+'_camo_mask.png']=[await blobBytes(mask),{level:0}];
      }
      files[prefix+'README.txt']=enc.encode(['Ironsight Weapon Workshop '+VERSION,'GLB · visible parts, assembled','JSON · editable project','PNG · base colour and masks','',...layers.map(l=>l.finish)].join('\r\n'));
      const data=fflate.zipSync(files);
      if(await download(nm+'_workshop.zip',data)){emit('saved');toast('✓ '+nm+'_workshop.zip');}
    }catch(err){info(t('failed'),[String(err.message||err)]);}
    finally{if(frozen)frozen.dispose();writing=false;}
  }
  // Read the frame into a separate canvas synchronously. No asynchronous work,
  // including a save picker, can observe a changed camera or renderer.
  function capture(w,h,clean=false,preview=null,viewCam=null){
    const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
    const rect=renderer.getScissor(new THREE.Vector4()),view=renderer.getViewport(new THREE.Vector4());
    const aspect=cam.aspect,projection=cam.projectionMatrix.clone(),inv=cam.projectionMatrixInverse.clone();
    const test=renderer.getScissorTest(),compare=CMP.on,hidden=[];
    const target=makeCanvas(w,h);
    try{
      if(clean)scene.traverse(obj=>{
        if(obj.visible&&(obj.userData.overlay||obj===mg||obj===tc)){
          hidden.push(obj);obj.visible=false;
        }
      });
      CMP.on=false;renderer.setScissorTest(false);
      if(w!==canvas.width||h!==canvas.height){
        renderer.setPixelRatio(1);renderer.setSize(w,h,false);
        cam.aspect=w/h;cam.updateProjectionMatrix();
      }
      renderer.setViewport(0,0,w/renderer.getPixelRatio(),h/renderer.getPixelRatio());
      renderer.render(preview||scene,viewCam||cam);
      target.getContext('2d').drawImage(canvas,0,0,w,h);
      return target;
    }finally{
      hidden.forEach(o=>o.visible=true);
      CMP.on=compare;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(!renderer.getSize(new THREE.Vector2()).equals(size))renderer.setSize(size.x,size.y,false);
      cam.aspect=aspect;cam.projectionMatrix.copy(projection);cam.projectionMatrixInverse.copy(inv);
      renderer.setScissor(rect);renderer.setViewport(view);renderer.setScissorTest(test);dirty();
    }
  }
  async function pictureOfScene(studio){
    if(!S.model||loading||writing||LabInput.active())return toast(t('busy'));
    const nm=Local.safeName(S.model.name)+(studio?'_studio.png':'_shot.png');
    writing=true;
    try{
      const copy=studio?capture(1600,1000,true):capture(canvas.width,canvas.height);
      const data=await blobBytes(copy);
      if(await download(nm,data))toast('✓ '+nm);
    }catch(e){info(t('failed'),[String(e.message||e)]);}
    finally{writing=false;}
  }
  function votingPicture(){
    const keep=[S.checker,S.showmask,S.wire];
    S.checker=S.showmask=S.wire=false;
    try{
      const tex=makeCanvas(S.res);
      stillFrame(()=>{
        composeTo(S.slots[0],tex.getContext('2d'),S.res);
        for(const x of S.slots){composeTo(x,x.comp.getContext('2d'),x.comp.width);x.tex.needsUpdate=true;}
      });
      return {tex,view:capture(canvas.width,canvas.height,true)};
    }finally{
      [S.checker,S.showmask,S.wire]=keep;recomposeAll();
    }
  }
  async function flatExport(f,label){
    if(Fitting?.active())return info(label,[Fitting.word('single'),t('flatWarning')]);
    if(loading||saving||writing||LabInput.active())return toast(t('busy'));
    if(S.model?.id?.startsWith('legacy-'))return info(t('legacy'),[t('localOnly')]);
    if(!confirm(label+'\n'+t('flatWarning')))return;
    writing=true;
    try{await f();}
    catch(e){info(t('failed'),[String(e.message||e)]);}
    finally{writing=false;}
  }
  function compare(){
    if(Fitting?.active())Fitting.updateMatrix();
    if(!CMP.on||!S.slots.length)return renderer.render(scene,cam);
    const ms=meshes(),old=ms.map(m=>m.material),byMat=new Map();
    const prevRect=renderer.getScissor(new THREE.Vector4()).clone();
    const prevView=renderer.getViewport(new THREE.Vector4()).clone();
    const tested=renderer.getScissorTest();
    const w=canvas.clientWidth,h=canvas.clientHeight,x=Math.round(w*CMP.at);
    const restore=()=>ms.forEach((m,i)=>{m.material=old[i];});
    try{
      for(const s of S.slots){
        const prev=origMat(s);
        if(prev.map&&prev.map!==s.tex)originals.set(s,prev.map);
        for(const k of ['envMapIntensity','roughness','metalness','wireframe'])prev[k]=s.mat[k];
        if(s.mat.normalScale)prev.normalScale.copy(s.mat.normalScale);
        byMat.set(s.mat,prev);
      }
      const lookup=m=>byMat.get(m)||m;
      renderer.setScissorTest(true);renderer.setViewport(0,0,w,h);
      if(x>0){
        for(const m of ms)m.material=Array.isArray(m.material)?m.material.map(lookup):lookup(m.material);
        renderer.setScissor(0,0,x,h);renderer.render(scene,cam);restore();
      }
      if(x<w){renderer.setScissor(x,0,w-x,h);renderer.render(scene,cam);}
    }finally{
      restore();renderer.setViewport(prevView);renderer.setScissor(prevRect);renderer.setScissorTest(tested);
    }
  }
  function rebuildUV(){
    for(const s of S.slots){s.uvTris=[];s._isl=null;}
    const byMat=new Map(S.slots.map(s=>[s.mat,s]));
    for(const m of meshes()){
      const g=m.geometry,a=g.attributes.uv;
      if(!a){channels.delete(m);continue;}
      const indices=g.index?.array,count=indices?.length??a.count;
      let position=g.attributes.position;
      if(EX.t)position=new THREE.BufferAttribute(positions(m),3);
      const table=new Map();channels.set(m,{g,table});
      const uv=a.isInterleavedBufferAttribute?Float32Array.from({length:a.count*2},(_,i)=>i%2?a.getY(i>>1):a.getX(i>>1)):a.array;
      const groups=Array.isArray(m.material)&&g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
      for(const group of groups){
        const mat=Array.isArray(m.material)?m.material[group.materialIndex||0]:m.material;
        const s=byMat.get(mat);
        if(!s)continue;
        const start=group.start,end=Math.min(count,start+group.count);
        const record={uv,position,n:a.count,slot:s,idx:indices?indices.subarray(start,end):Uint32Array.from({length:end-start},(_,i)=>start+i),mesh:m,start};
        s.uvTris.push(record);for(let i=start;i+2<end;i+=3)table.set(i/3,record);
      }
    }
    uvDraw();
  }
  const area=q=>(q[2]-q[0])*(q[5]-q[1])-(q[3]-q[1])*(q[4]-q[0]);
  function islands(s){
    if(s._isl?.src===s.uvTris)return s._isl;
    const tris=[],parent=[],edge=new Map(),verticesByMesh=new Map();
    // A duplicated corner is common in GLBs (split normals, non-indexed faces).
    // Weld an edge only when both its 3D endpoints AND both its UVs agree.
    function weld(r,k){
      let ids=verticesByMesh.get(r.mesh);
      if(!ids){ids={keys:new Map(),table:new Uint32Array(r.n)};verticesByMesh.set(r.mesh,ids);}
      if(ids.table[k])return ids.table[k];
      const p=r.position;
      const key=[p.getX(k),p.getY(k),p.getZ(k),r.uv[k*2],r.uv[k*2+1]].join('/');
      if(!ids.keys.has(key))ids.keys.set(key,ids.keys.size+1);
      return ids.table[k]=ids.keys.get(key);
    }
    const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    for(const r of s.uvTris){
      r.offset=tris.length;
      const idx=r.idx,uv=r.uv;
      for(let i=0;i+2<idx.length;i+=3){
        const id=tris.length,q=[],vertices=[];
        const tile=axis=>Math.floor((uv[2*idx[i]+axis]+uv[2*idx[i+1]+axis]+uv[2*idx[i+2]+axis])/3);
        const u0=tile(0),v0=tile(1);
        for(let j=0;j<3;j++){
          const k=idx[i+j],u=uv[k*2]-u0,v=uv[k*2+1]-v0;
          q.push(u,s.flipY?1-v:v);
          vertices.push(weld(r,k));
        }
        parent.push(id);tris.push(q);
        if(!(Math.abs(area(q))>1e-12))continue;
        for(let j=0;j<3;j++){
          const a=vertices[j],b=vertices[(j+1)%3];
          const token=r.mesh.id+'/'+Math.min(a,b)+'/'+Math.max(a,b)+'/'+u0+'/'+v0;
          if(edge.has(token))parent[find(id)]=find(edge.get(token));
          else edge.set(token,id);
        }
      }
    }
    return s._isl={src:s.uvTris,tris,root:parent.map((_,i)=>find(i))};
  }
  function hitInfo(m,face,s){
    const lookup=channels.get(m);
    if(!lookup||lookup.g!==m.geometry||!Number.isInteger(face))return null;
    const r=lookup.table.get(face);if(!r||r.slot!==s)return null;
    const table=islands(s),index=r.offset+face-r.start/3;
    if(!table.tris[index]||!(Math.abs(area(table.tris[index]))>1e-12))return null;
    return {triangle:index,island:table.root[index]};
  }
  const read64=v=>typeof v==='string'?b64(v):v;
  async function packed(meta){
    // Retain just the two most recently selected model packs.
    const [pack,start,length]=meta.at;
    need(typeof pack==='string'&&Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(length)&&length>0,'asset');
    let job=packs3.get(pack);
    if(job)packs3.delete(pack);
    else job=(async()=>{
      const r=await Local.read('data/'+pack);
      need(r.ok,'asset');
      const blob=await r.blob();need(blob.size<=256*1048576,'large');
      return new Uint8Array(b64((await blob.text()).trim()));
    })();
    packs3.set(pack,job);
    if(packs3.size>2)packs3.delete(packs3.keys().next().value);
    let data;
    try{data=await job;}catch(error){
      if(packs3.get(pack)===job)packs3.delete(pack);
      throw error;
    }
    need(start+length<=data.length,'asset');
    const stream=new Blob([data.subarray(start,start+length)]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader=stream.getReader(),chunks=[];
    let total=0;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      if((total+=value.length)>192*1048576){await reader.cancel();throw Error(t('large'));}
      chunks.push(value);
    }
    const raw=await new Blob(chunks).arrayBuffer();
    const header=new DataView(raw).getUint32(0,true);
    need(header<=16777216&&header+4<=raw.byteLength,'asset');
    const page=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(raw,4,header)));
    function entry(item){
      if(!item?.$)return item;
      const [offset,size,mime]=item.$,base=4+header+offset;
      need(Number.isSafeInteger(offset)&&Number.isSafeInteger(size)&&offset>=0&&size>0&&base+size<=raw.byteLength,'asset');
      if(mime==='bin')return raw.slice(base,base+size);
      return new Blob([new Uint8Array(raw,base,size)],{type:mime||'image/png'});
    }
    for(const tx of page.tex||[])for(const key of ['d','m','nm','edge'])if(tx[key])tx[key]=entry(tx[key]);
    for(const pt of page.parts||[])for(const key of ['pos','nrm','idx','uv'])pt[key]=entry(pt[key]);
    return page;
  }
  async function picture(input){
    const temporary=input instanceof Blob;
    const url=temporary?URL.createObjectURL(input):Local.asset(input);
    need(url,'asset');
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve;img.onerror=()=>reject(Error(t('asset')));img.src=url;
      });
      need(img.naturalWidth&&img.naturalHeight&&img.naturalWidth*img.naturalHeight<=67108864,'large');
      return img;
    }finally{if(temporary)URL.revokeObjectURL(url);}
  }
  function checkGame(g,res){
    need(g&&Array.isArray(g.parts)&&g.parts.length&&(g.v==null||g.v===1||g.v===3),'asset');
    if(g.v===3){
      need(Array.isArray(g.tex)&&g.tex.length>0&&g.tex.length<=256,'asset');
      need(g.tex.length*res*res*8<=512*1048576,'large');
    }
    for(const p of g.parts){
      if(g.v===3)need(Number.isInteger(p.tex)&&p.tex>=0&&p.tex<g.tex.length,'asset');
      const raw=key=>{const a=read64(p[key]);need(a instanceof ArrayBuffer,'asset');return a;};
      const pos=new Float32Array(raw('pos')),count=pos.length/3,idx=new Uint16Array(raw('idx'));
      need(Number.isInteger(count)&&count>=3&&pos.every(Number.isFinite)&&raw('nrm').byteLength===pos.length&&raw('uv').byteLength===count*4,'asset');
      need(idx.length>0&&idx.length%3===0&&idx.every(i=>i<count),'asset');
    }
  }
  function catalog(){
    const all=()=>[...GUNS,...ALT,...ATT];
    return {
      ready:()=>!!(!Fitting?.active()&&S.model&&S.slots.length&&!loading&&!LabInput.active()),
      name:()=>S.model?.name||'',
      snapshot:()=>saveText(),
      thumbnail(){try{return Local.preview(renderer,scene,cam,canvas,[mg,tc]);}finally{dirty();}},
      proceed:()=>!Fitting?.active()&&(!S.dirty||confirm(t('current'))),
      open:f=>attempt('file',f),
      count:()=>GUNS.length+ALT.length+ATT.length,
      list(){
        return all().map((meta,index)=>({meta,index,id:String(meta.id??''),label:meta.name,group:meta.kind_of}));
      },
      async refresh(){
        await camoReady;
        camoReady=loadCamos();await Promise.all([camoReady,loadIndex()]);
        if(!S.model&&GUNS.length)await startDefault();
      },
      async check({meta}){
        const staging=new THREE.Group(),st={res:128,light:S.light,slots:[],seq:1,cur:0};
        try{
          await workshopDraft(st,staging).loadGun(meta.id);
          need(st.model?.id===meta.id&&st.slots.length>0,'asset');
          let triangles=0;
          staging.traverse(obj=>{
            if(!obj.isMesh)return;
            const g=obj.geometry;
            need(st.slots.some(s=>s.mat===obj.material&&s.mat.map===s.tex),'asset');
            triangles+=(g.index?.count||g.attributes.position.count)/3;
          });
          return triangles;
        }finally{release(staging,st.slots);}
      }
    };
  }
  return {stage,capture,texture,coverage,journal,adopt,saveText,confirmWritten,release,source:m=>sources.get(m),stamp:()=>revision,
    occupied:()=>loading||saving||writing,pictureOfScene,votingPicture,flatExport,checkGame,picture,packed,catalog,loading:()=>loading,mark,cancelModel,copy,paste,track,check,replace,attempt,saveNow,snapshot,positions,exportCurrent,compare,rebuildUV,islands,hitInfo,area};
}
