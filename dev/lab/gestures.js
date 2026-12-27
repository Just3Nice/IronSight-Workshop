// Reversible paint gestures and resource-aware history for the generated copy.
// One entry represents one committed gesture, even on a brand-new paint layer.
function skinGestures(){
  const TILE=64,HISTORY=128*1048576;
  let pending=null,pointer=null,deferred=false;
  const active=()=>!!(Fitting?.locked()||stroke||armed||uvDrag||M.modal||tc.dragging||gz);
  function target(create){
    const state={before:null};
    pending=state;
    try{
      const selected=paintTarget(create);
      if(selected)selected.created=state.before;
      return selected;
    }finally{pending=null;}
  }
  function bytes(list){
    let size=0;
    const seen=new Set();
    for(const e of list){
      if(e.kind==='px')size+=e.data.data.byteLength;
      if(e.kind==='tiles')for(const tile of e.tiles)size+=tile.data.data.byteLength;
      if(e.kind==='model')for(const obj of e.objs){
        const geo=obj.geo;
        for(const a of Object.values(geo.attributes).concat(geo.index)){
          const b=a?.array?.buffer;
          if(b&&!seen.has(b)){size+=b.byteLength;seen.add(b);}
        }
      }
      if(e.kind==='resolution')for(const {c} of e.planes){
        if(!seen.has(c)){size+=c.width*c.height*4;seen.add(c);}
      }
    }
    return size;
  }
  function trim(back=true){
    const old=back?S.hist:S.fut,other=back?S.fut:S.hist;
    while(old.length+other.length>60||bytes(old)+bytes(other)>HISTORY){
      if(old.length)old.shift();
      else if(other.length>1)other.shift();
      else break;
    }
  }
  function record(entry){
    if(pending){pending.before=entry;return;}
    LabSkin.mark(entry);S.hist.push(entry);S.fut.length=0;
    trim();Fitting?.prune();historyUI();scheduleSave();
  }
  function start(T,s){
    stroke={s,L:T.L,c:T.c,field:T.field,created:T.created,tiles:new Map(),last:null,lastM:null,n:0};
    controls.enabled=false;
  }
  function keep(c,px,py,r){
    if(!stroke||stroke.c!==c||stroke.created)return;
    const left=Math.max(0,Math.floor((px-r-2)/TILE))*TILE;
    const top=Math.max(0,Math.floor((py-r-2)/TILE))*TILE;
    const ctx=c.getContext('2d');
    for(let y=top;y<c.height&&y<=py+r+2;y+=TILE){
      for(let x=left;x<c.width&&x<=px+r+2;x+=TILE){
        const key=y*c.width+x;
        if(stroke.tiles.has(key))continue;
        const data=ctx.getImageData(x,y,Math.min(TILE,c.width-x),Math.min(TILE,c.height-y));
        stroke.tiles.set(key,{x,y,data});
      }
    }
  }
  function undoTiles(e,s){
    const layer=layerOf(s,e.layer),c=layer&&(e.field==='lmask'?layer.lmask:layer.canvas);
    if(!c||c.width!==e.w||c.height!==e.h)return null;
    const ctx=c.getContext('2d'),tiles=e.tiles.map(({x,y,data})=>({x,y,data:ctx.getImageData(x,y,data.width,data.height)}));
    for(const {x,y,data} of e.tiles)ctx.putImageData(data,x,y);
    return {...e,tiles};
  }
  function changed(c,{x,y,data}){
    const a=c.getContext('2d').getImageData(x,y,data.width,data.height).data;
    const b=data.data;
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])return true;
    return false;
  }
  function abandon(st){
    if(st.created){
      st.s.layers=st.created.layers;S.sel=st.created.sel;
      renderLayers();renderProps();
    }else{
      const ctx=st.c.getContext('2d');
      for(const {x,y,data} of st.tiles.values())ctx.putImageData(data,x,y);
    }
    recompose(st.s);
  }
  function finish(){
    if(!stroke)return;
    const st=stroke;
    stroke=null;controls.enabled=true;
    if(!st.n)return abandon(st);
    const tiles=Array.from(st.tiles.values()).filter(tile=>changed(st.c,tile));
    if(!st.created&&!tiles.length)return;
    record(st.created||{kind:'tiles',slot:st.s.id,layer:st.L.id,field:st.field,w:st.c.width,h:st.c.height,tiles});
    emit(st.field==='lmask'?'masked':'painted');
  }
  function cancel(){
    if(!stroke&&!armed&&!uvDrag&&!altOrbit&&pointer==null)return false;
    const held=pointer;pointer=null;
    if(stroke){const st=stroke;stroke=null;abandon(st);}
    if(uvDrag?.sticker){
      const l=uvDrag.sticker,before=uvDrag.before.layers.find(x=>x.id===l.id);
      if(before){l.x=before.x;l.y=before.y;recompose();renderProps();}
    }
    uvDrag=null;armed=false;controls.enabled=true;
    if(altOrbit){altOrbit=false;setTool(S.tool);}
    if(held!=null)for(const element of [canvas,uvc]){
      try{if(element.hasPointerCapture(held))element.releasePointerCapture(held);}catch{}
    }
    if(deferred)scheduleSave();
    return true;
  }
  function bind(){
    function capture(e){
      if(pointer!=null&&e.pointerId!==pointer){
        if(stroke||armed||uvDrag||e.target===canvas||e.target===uvc)e.stopImmediatePropagation();
        return;
      }
      if(e.type==='pointerdown'){
        if(e.target===uvc||(e.target===canvas&&e.button===0&&!M.on&&S.tool!=='orbit'&&!e.altKey)){
          if(LabSkin.loading()){e.preventDefault();e.stopImmediatePropagation();return;}
          pointer=e.pointerId;
        }
      }else if(e.type==='pointerup'&&e.pointerId===pointer){
        pointer=null;
        if(deferred)scheduleSave();
      }
    }
    for(const type of ['pointerdown','pointermove','pointerup'])addEventListener(type,capture,true);
    for(const type of ['pointercancel','lostpointercapture'])addEventListener(type,e=>{
      if(pointer===e.pointerId)cancel();
    },true);
    addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
    addEventListener('keydown',e=>{
      if(!(armed||stroke||uvDrag))return;
      if(e.key==='Escape'){e.preventDefault();cancel();}
      e.stopImmediatePropagation();
    },true);
  }
  function beforeResize(){
    const planes=[];
    for(const s of S.slots)for(const l of s.layers)for(const key of ['canvas','lmask']){
      if(l[key])planes.push({slot:s.id,layer:l.id,key,c:l[key]});
    }
    return {kind:'resolution',slot:slot()?.id,res:S.res,planes};
  }
  function setSize(size){
    if(!Number.isInteger(size)||size<1||size>4096||active()||LabSkin.loading())return toast(Local.t('busy'));
    if(size===S.res)return;
    const state=beforeResize();
    const required=(state.planes.length+S.slots.length*2)*size*size*4;
    if(required>512*1048576||bytes([state])>HISTORY){renderProps();return toast(Local.t('large'));}
    resizeTargets(size);
    if(state.slot)record(state);
    recomposeAll();renderProps();
  }
  function restoreSize(entry){
    const current=beforeResize(),list=[];
    for(const item of entry.planes){
      const s=S.slots.find(o=>o.id===item.slot),l=s&&layerOf(s,item.layer);
      if(!l||!l[item.key])return null;
      list.push([l,item]);
    }
    if(list.length!==current.planes.length)return null;
    resizeTargets(entry.res);
    for(const [l,item] of list)l[item.key]=item.c;
    recomposeAll();
    return current;
  }
  function autosave(){
    if(Fitting?.active()){$('#saved').textContent='· '+Fitting.word('session');return;}
    if(active()||LabSkin.loading()){deferred=true;scheduleSave();return;}
    deferred=false;
    const status=$('#saved');
    if(!S.model)return;
    if(S.model.kind!=='game'){status.textContent='· '+Local.t('saveFile');return;}
    try{
      const doc=projectDoc(false);
      if(S.model.edited&&!doc.geo)throw Error();
      const data=JSON.stringify(doc);
      if(data.length>4000000||!store.set('rvLab03_skin_autosave',data))throw Error();
      status.textContent='· '+Local.t('kept');
    }catch{status.textContent='· '+Local.t('saveFile');}
  }
  return {record,trim,bytes,active,target,start,keep,undoTiles,finish,cancel,bind,setSize,restoreSize,autosave};
}
