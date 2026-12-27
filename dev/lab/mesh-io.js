// Keep the first editable state identical to a reloaded project. Convert a
// temporary mesh *before* replacing its authored materials with painter canvases.
// Never evaluate a file or resolve an external asset through the launcher.
function localMeshIO(T,local){
  'use strict';
  const {need,t}=local;
  const utf8=new TextDecoder('utf-8',{fatal:true});
  const MiB=1048576;
  function inspect(root,res=0){
    const materials=new Set(),textures=new Set();
    let vertices=0,indices=0,pixels=0;
    root.updateMatrixWorld(true);
    root.traverse(node=>{
      if(!node.isMesh)return;
      need(node.matrixWorld.elements.every(v=>Number.isFinite(v)),'meshBad');
      const g=node.geometry,a=g?.attributes.position;
      const count=g?.index?.count??a?.count;
      need(a?.itemSize===3&&a.count>0&&count>0&&count%3===0,'meshBad');
      vertices+=a.count;indices+=count;
      need(vertices<=4000000&&indices<=12000000,'large');
      for(const [key,attr] of Object.entries(g.attributes)){
        need(attr.count===a.count&&attr.itemSize>0&&attr.itemSize<=4,'meshBad');
        if(key==='uv')need(attr.itemSize===2,'meshBad');
        if(key==='normal')need(attr.itemSize===3,'meshBad');
        const values=attr.isInterleavedBufferAttribute?attr.data.array:attr.array;
        if(values instanceof Float32Array||values instanceof Float64Array)need(values.every(Number.isFinite),'meshBad');
      }
      if(g.index)need(g.index.itemSize===1&&g.index.array.every(i=>i>=0&&Number.isInteger(i)&&i<a.count),'meshBad');
      const list=[].concat(node.material);
      if(list.length>1){
        let offset=0;
        for(const x of g.groups){
          need(x.start===offset&&Number.isInteger(x.count)&&x.count>0&&x.count%3===0&&Number.isSafeInteger(x.materialIndex)&&list[x.materialIndex],'meshBad');
          offset+=x.count;
        }
        need(offset===count,'meshBad');
      }
      for(const m of list){
        need(!!m,'meshBad');materials.add(m);
        for(const k of Object.values(m))if(k?.isTexture&&!textures.has(k)){
          textures.add(k);const w=k.image?.width,h=k.image?.height;
          need(w>0&&h>0,'asset');pixels+=w*h;
          need(w<=8192&&h<=8192&&w*h<=16777216&&pixels*4<=384*MiB,'large');
        }
      }
    });
    need(vertices>0,'meshBad');
    if(res){
      const canvasBytes=materials.size*res*res*8+[...materials].filter(m=>m.map).length*4*MiB;
      need(materials.size<=256&&canvasBytes<=512*MiB,'large');
    }
    return {materials,vertices,indices};
  }
  function profile(doc,standalone){
    need(doc?.asset?.version==='2.0','glb');
    for(const item of [...(doc.buffers||[]),...(doc.images||[])]){
      if(item.uri!=null)need(typeof item.uri==='string'&&/^data:/i.test(item.uri),'dependent');
    }
    if(standalone)for(const buffer of doc.buffers||[])need(buffer.uri,'dependent');
    // Check declared allocations *before* invoking the decoder. Its sparse
    // accessors can be much larger than the file that stores the changes.
    let cost=0;
    const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
    for(const a of doc.accessors||[]){
      const n=sizes[a.type];
      need(Number.isInteger(n)&&Number.isSafeInteger(a.count)&&a.count>0,'meshBad');
      cost+=n*a.count*4;need(cost<=512*MiB,'large');
    }
    for(const item of doc.buffers||[])need(Number.isSafeInteger(item.byteLength)&&item.byteLength>0&&item.byteLength<=192*MiB,'large');
    const seen=new Set(),stack=new Set();
    function walk(k,depth){
      need(depth<=96&&!stack.has(k)&&Number.isSafeInteger(k)&&k>=0&&doc.nodes?.[k],'meshBad');
      if(seen.has(k))return;
      stack.add(k);for(const child of doc.nodes[k].children||[])walk(child,depth+1);
      stack.delete(k);seen.add(k);
    }
    for(const scene of doc.scenes||[])for(const k of scene.nodes||[])walk(k,0);
  }
  function tracker(){
    const manager=new T.LoadingManager();
    let failed=false,active=false,resolve;
    const done=new Promise(ok=>{resolve=ok;});
    manager.onStart=()=>{active=true;};
    manager.onLoad=()=>{active=false;resolve();};
    manager.onError=()=>{failed=true;};
    manager.setURLModifier(url=>{
      if(!/^(?:data:|blob:)/i.test(url)){failed=true;throw Error(t('dependent'));}
      return url;
    });
    async function finish(){
      let timer;
      try{
        if(active)await Promise.race([done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(t('asset'))),45000);})]);
        need(!failed,'asset');
      }finally{clearTimeout(timer);}
    }
    return {manager,finish};
  }
  // r147 adds siblings as promises resolve, e.g. whichever PNG decoded first.
  // Slot indices, history, selected components and snapshots all depend on
  // traversal order. Reconstruct the declared hierarchy using the loader's
  // cached node handles, including repeated mesh instances and unnamed nodes.
  async function order(model){
    const {parser,scene}=model,doc=parser.json;
    const sceneDef=doc.scenes?.[doc.scene??0];
    need(scene&&sceneDef,'meshBad');
    async function arrange(parent,ids=[]){
      if(!ids.length)return;
      const list=await Promise.all(ids.map(id=>parser.getDependency('node',id)));
      const inList=new Set(list);
      need(inList.size===ids.length&&list.every(n=>n.parent===parent),'meshBad');
      let k=0;
      for(let i=0;i<parent.children.length;i++)
        if(inList.has(parent.children[i]))parent.children[i]=list[k++];
      need(k===list.length,'meshBad');
      await Promise.all(list.map((n,i)=>arrange(n,doc.nodes[ids[i]].children)));
    }
    await arrange(scene,sceneDef.nodes);
    return scene;
  }
  function editable(scene){
    const shared=new Set();
    scene.traverse(node=>{
      if(!node.isMesh)return;
      // Editing or exploding one instance must not deform another. Native
      // position, normal and UV tools use contiguous floating point arrays.
      let g=node.geometry;
      if(shared.has(g))node.geometry=g=g.clone();
      shared.add(g);
      for(const key of ['position','normal','uv']){
        const a=g.attributes[key];
        if(!a||!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array&&!a.normalized)continue;
        const v=new Float32Array(a.itemSize*a.count);
        for(let i=0;i<a.count;i++){
          const p=i*a.itemSize;
          v[p]=a.getX(i);v[p+1]=a.getY(i);
          if(a.itemSize===3)v[p+2]=a.getZ(i);
        }
        need(v.every(Number.isFinite),'meshBad');
        g.setAttribute(key,new T.BufferAttribute(v,a.itemSize));
      }
    });
  }
  async function gltf(bytes,res){
    const {manager,finish}=tracker();
    const model=await new Promise((resolve,reject)=>new T.GLTFLoader(manager).parse(bytes,'',resolve,reject));
    await finish();
    await order(model);
    inspect(model.scene,res);
    if(res)editable(model.scene);
    return model.scene;
  }
  async function decode(buf,ext,res=0){
    need(buf?.byteLength>0&&buf.byteLength<=192*MiB,'large');
    if(ext==='glb'){
      local.validGlb(buf,true);
      return {scene:await gltf(buf,res),glb:buf};
    }
    let object;
    if(ext==='gltf'){
      profile(Revival.parseText(utf8.decode(buf)),true);
      object=await gltf(buf,res);
    }else if(ext==='fbx'){
      const {manager,finish}=tracker();
      object=new T.FBXLoader(manager).parse(buf,'');
      await finish();
    }else if(ext==='obj'){
      const text=utf8.decode(buf);
      if(/^\s*mtllib\s+\S/im.test(text)&&!confirm(t('mtl')))throw Error(t('dependent'));
      object=new T.OBJLoader().parse(text);
    }else throw Error(t('modelType'));
    const source=inspect(object,res);
    const visited=new Set(),maps=new Set(),converted=new Map();
    function asStandard(mat){
      if(mat.isMeshStandardMaterial||mat.isMeshBasicMaterial)return mat;
      if(converted.has(mat))return converted.get(mat);
      // OBJ and FBX use Phong/Lambert. The r147 exporter otherwise silently
      // substitutes a different material model. Preserve authored channels
      // and approximate specular width once, before any editing.
      const out=new T.MeshStandardMaterial();
      for(const k of ['name','side','opacity','transparent','alphaTest','vertexColors',
        'map','normalMap','aoMap','emissiveMap','emissiveIntensity','flatShading'])
        if(mat[k]!==undefined)out[k]=mat[k];
      for(const k of ['color','normalScale','emissive'])if(mat[k])out[k].copy(mat[k]);
      out.metalness=0;
      out.roughness=Number.isFinite(mat.shininess)?Math.max(.04,Math.pow(2/(Math.max(0,mat.shininess)+2),.25)):1;
      converted.set(mat,out);
      return out;
    }
    object.traverse(m=>{
      if(!m.isMesh)return;
      if(ext!=='gltf'){
        m.material=Array.isArray(m.material)?m.material.map(asStandard):asStandard(m.material);
        for(const mat of [].concat(m.material))for(const x of Object.values(mat))if(x?.isTexture&&!maps.has(x)){
          x.flipY=false;maps.add(x);
        }
      }
      if(visited.has(m.geometry))return;
      const g=m.geometry;
      visited.add(g);
      // r147 emits one whole non-indexed mesh per material group unless it
      // has an explicit index. Preserve the original draw ranges exactly.
      if(!g.index&&g.groups.length>1){
        const idx=new Uint32Array(g.attributes.position.count);
        for(let i=0;i<idx.length;i++)idx[i]=i;
        g.setIndex(new T.BufferAttribute(idx,1));
      }
      if(ext!=='gltf'){
        for(const [key,attr] of Object.entries(g.attributes))if(/^uv\d*$/.test(key)){
          const uv=new Float32Array(2*attr.count);
          for(let i=0;i<attr.count;i++){
            uv[2*i]=attr.getX(i);uv[2*i+1]=1-attr.getY(i);
          }
          g.setAttribute(key,new T.BufferAttribute(uv,2));
        }
      }
    });
    // Keep the source material parameters, names and embedded image data.
    // Parse this exact canonical GLB on initial import and every subsequent open.
    const glb=await local.glbOf(object);
    const scene=await gltf(glb,res);
    const restored=inspect(scene,res);
    need(restored.indices===source.indices&&restored.materials.size===source.materials.size,'meshBad');
    return {scene,glb};
  }
  return {inspect,decode,profile,order};
}
