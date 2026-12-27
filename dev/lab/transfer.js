// A transfer is a proposed change to one existing native material. No automatic
// correspondence across weapon meshes or UV indices. Never replace the base.
function layerTransfer(){
  'use strict';
  const {need,t}=Local,T=THREE,word=transferWords(Local.locale());
  const meta=new WeakMap();
  const finish=['finish','rough','metal','nstr'];
  const bound=l=>!!l.lmask||['sticker','paint','image'].includes(l.type);
  const noTarget=(l,s)=>l.type==='wear'&&!s.edge||s.noUV&&l.type!=='fill';
  const noMask=(l,s)=>['camo','nocamo'].includes(l.where)&&!s.mask;
  const block=()=>LabInput.active()||LabSkin.occupied()||M.edit||!slot();
  const foreign=()=>S.clip&&meta.get(S.clip)?.source!==slot()?.id;
  function remember(){
    const source=slot(),layers=S.clip;
    const props=Object.fromEntries(finish.map(k=>[k,source[k]]));
    const imgs=new Map();
    for(const l of layers)if(l.img)imgs.set(l.img,S.imgs.get(l.img));
    meta.set(layers,{source:source.id,model:S.model.name,slot:source.name,layers,imgs,...props});
  }
  function sourceFile(doc){
    LabSkin.check(doc,true);
    return doc.slots.map((s,i)=>({
      name:s.name||'#'+(i+1),index:i,count:s.layers.filter(l=>l.type!=='base').length
    }));
  }
  function giveFile(doc,i){
    const s=doc?.slots?.[i];
    need(s);
    return {...s,model:doc.model.name,slot:s.name,layers:s.layers.filter(l=>l.type!=='base'),imgs:doc.imgs};
  }
  function describe(a,target){
    return a.layers.map((l,i)=>({i,type:l.type,name:l.name||l.type,
      uv:bound(l),unavailable:noTarget(l,target),missing:noMask(l,target),
      moving:l.anim&&l.anim.type!=='none',where:l.where??'all'}));
  }
  function token(){
    need(!block(),'busy');
    return {model:S.model,slot:slot(),res:S.res,stamp:LabSkin.stamp()};
  }
  function live(id){
    need(!block()&&id.model===S.model&&id.slot===slot()&&id.res===S.res&&id.stamp===LabSkin.stamp(),'change');
  }
  async function plane(value,size){
    const im=typeof value==='string'?await LabSkin.picture(value):value;
    need(im?.width&&im?.height,'asset');
    const c=makeCanvas(size);
    c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0,size,size);
    return c;
  }
  async function prepare(a,options,marker=token()){
    live(marker);
    const target=marker.slot;
    const {selected,withFinish=false,unmask=false,factor=1}=options;
    need(Array.isArray(selected)&&new Set(selected).size===selected.length&&selected.every(i=>Number.isInteger(i)&&!!a.layers[i]));
    need((selected.length||withFinish)&&target.layers.length+selected.length<=1024);
    need(Number.isFinite(factor)&&factor>=.05&&factor<=16);
    const keys=new Set(selected);
    const items=a.layers.filter((l,i)=>keys.has(i));
    const planeCount=list=>list.reduce((n,l)=>n+Number(!!l.lmask)+Number(!!l.canvas),0);
    const planes=S.slots.reduce((n,s)=>n+planeCount(s.layers)+2,planeCount(items));
    need(planes*marker.res*marker.res*4<=512*1048576,'large');
    const images=new Map(),mapping=new Map(),incoming=[];
    let imageBytes=0;
    for(const original of items){
      need(original.type!=='base'&&!noTarget(original,target),'asset');
      const l={...original,id:'lt'+crypto.randomUUID().replaceAll('-','')};
      if(l.anim)l.anim={...l.anim};
      if(noMask(l,target)){need(unmask,'missingMask');l.where='all';}
      if(l.type==='camo'){
        const scale=(l.scale??1)*factor;
        if(factor!==1){
          need(scale>=.1&&scale<=6);
          l.scale=scale;
        }
      }
      for(const k of ['lmask','canvas'])if(l[k])l[k]=await plane(l[k],marker.res);
      if(l.img){
        if(!mapping.has(l.img)){
          const src=a.imgs instanceof Map?a.imgs.get(l.img):a.imgs?.[l.img];
          need(src&&typeof src.src==='string'&&/^(?:camos\/|data:image\/)/i.test(src.src),'asset');
          const same=[...S.imgs].find(([id,v])=>v.src===src.src&&v.name===src.name);
          let key=same?.[0];
          if(!key){
            key='it'+crypto.randomUUID().replaceAll('-','');
            const im=await LabSkin.picture(src.src);
            imageBytes+=im.naturalWidth*im.naturalHeight*4+src.src.length;
            need(imageBytes<=256*1048576,'large');
            images.set(key,{img:im,src:src.src,name:src.name||'image'});
          }
          mapping.set(l.img,key);
        }
        l.img=mapping.get(l.img);
      }
      incoming.push(l);
    }
    const props={};
    if(withFinish)for(const k of finish)if(a[k]!=null)props[k]=a[k];
    live(marker);
    const hypothetical={...target,...props,layers:target.layers.concat(incoming)};
    return {marker,images,incoming,props,hypothetical};
  }
  function raster(plan,size=512,clock=0){
    live(plan.marker);
    const old=S.imgs,tick=ANIM.t;
    const image=makeCanvas(size);
    try{
      S.imgs=new Map([...old,...plan.images]);ANIM.t=clock;
      composeTo(plan.hypothetical,image.getContext('2d',{willReadFrequently:true}),size);
      return image;
    }finally{S.imgs=old;ANIM.t=tick;}
  }
  function preview(plan,w=480,h=192){
    live(plan.marker);
    const target=plan.marker.slot,s=plan.hypothetical;
    const world=new T.Scene(),model=S.model.root;
    world.background=new T.Color(0x232932);world.environment=scene.environment;
    for(const light of scene.children)if(light.isLight)world.add(light.clone());
    const img=raster(plan,Math.min(1024,S.res)),mat=target.mat.clone();
    const tex=LabSkin.texture(target.tex,img);
    mat.map=tex;mat.roughness=s.rough;mat.metalness=s.metal;
    if(mat.normalScale)mat.normalScale.setScalar(s.nstr);
    const temp=new Set();
    try{
      model.updateWorldMatrix(true,true);
      const inv=model.matrixWorld.clone().invert(),bounds=new T.Box3();
      const replace=m=>m===target.mat?mat:m;
      model.traverseVisible(m=>{
        if(!m.isMesh||m.userData.overlay)return;
        let geo=m.geometry;
        if(EX.t){
          geo=geo.clone();temp.add(geo);
          geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(LabSkin.positions(m)),3));
          geo.computeBoundingBox();geo.computeBoundingSphere();
        }
        const a=new T.Mesh(geo,Array.isArray(m.material)?m.material.map(replace):replace(m.material));
        a.matrix.copy(inv).multiply(m.matrixWorld);a.matrixAutoUpdate=false;world.add(a);bounds.expandByObject(a);
      });
      need(!bounds.isEmpty(),'geometry');
      const mid=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
      const horiz=Math.max(size.x,size.z),r=Math.max(.001,size.length());
      const y=Math.max(horiz*h/w,size.y)*.56,x=y*w/h;
      const camera=new T.OrthographicCamera(-x,x,y,-y,r*.001,r*8);
      const images=[];
      for(const d of [1,-1]){
        const axis=size.x>=size.z?new T.Vector3(0,0,d):new T.Vector3(d,0,0);
        camera.position.copy(mid).addScaledVector(axis,2*r);camera.lookAt(mid);
        images.push(LabSkin.capture(w,h,false,world,camera));
      }
      return images;
    }finally{
      temp.forEach(g=>g.dispose());tex.dispose();mat.dispose();dirty();
    }
  }
  function apply(plan){
    live(plan.marker);
    const s=plan.marker.slot;
    // First check the aggregate budget (existing images, layers, embedded
    // model and new paint). Never create a result we already know cannot save.
    const d=projectDoc(true);
    const dest=d.slots[S.cur];
    for(const [k,im] of plan.images)d.imgs[k]={name:im.name,src:im.src};
    for(const l of plan.incoming){
      const q={...l};
      for(const k of ['canvas','lmask'])if(q[k])q[k]=q[k].toDataURL();
      dest.layers.push(q);
    }
    Object.assign(dest,plan.props);LabSkin.check(d);
    need(new Blob([JSON.stringify(d)]).size<=300*1048576,'large');
    commitProps(()=>{
      for(const [id,img] of plan.images)S.imgs.set(id,img);
      Object.assign(s,plan.props);applyFinish(s);s.layers.push(...plan.incoming);
      if(plan.incoming.length)S.sel=plan.incoming.at(-1).id;
      S.maskEdit=false;
    });
    renderAll();Fitting?.sync();toast('✓ '+word('added')+' '+plan.incoming.length);
  }
  const api={prepare,apply,preview,raster,describe,sourceFile,giveFile,remember,foreign,token,live};
  const ui=transferPanel(api,word,()=>meta.get(S.clip),()=>slot(),S,Local,toast);
  return {...api,open:ui.open,paste:ui.paste};
}
