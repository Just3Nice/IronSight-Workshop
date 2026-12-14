'use strict';
(function installTransferIntegration104(){
 const mount=()=>{
  const desk=document.getElementById('desk104');if(!desk||document.getElementById('transfer104'))return false;
  const bar=document.createElement('div');bar.id='transfer104';bar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0';desk.after(bar);
  const mode=document.createElement('select');mode.id='transferMode104';mode.add(new Option('Исходная текстура / Original diffuse','original'));mode.add(new Option('Сведённый дизайн / Composed color','composed'));mode.add(new Option('Выбранный растровый слой / Selected raster layer','layer'));bar.append(mode);const output=document.createElement('output');output.id='transferStatus104';output.setAttribute('role','status');
  const dialog=document.createElement('dialog');dialog.id='transferDialog104';dialog.style.cssText='width:min(96vw,1300px);max-width:96vw;height:92vh;max-height:92vh;padding:8px';document.body.append(dialog);
  const close=document.createElement('button');close.textContent='Close / Закрыть';close.type='button';const host=document.createElement('div');host.style.cssText='height:calc(100% - 40px)';dialog.append(close,host);
  let source=null,target=null,targetBinding=null,staged=null,busy=false,frame=null,session=0,bridge=null;const stageInfo=document.createElement('output');stageInfo.id='transferStage104';stageInfo.setAttribute('role','status');
  const buttons={};const btn=(id,ru,en,fn)=>{const b=document.createElement('button');b.id=id;b.type='button';b.textContent=ru+' / '+en;b.onclick=fn;bar.append(b);buttons[id]=b;return b};
  const bindingValid=b=>!!b&&state.gun===b.i&&WS.guns[b.i]===b.asset&&gunWant===b.ticket&&projectRevision===b.revision&&projectEnabled&&!restoringProject&&!undoBusy;
  function sync(){buttons.transferApply104.disabled=busy||!staged;output.dataset.busy=String(busy);mode.disabled=busy;buttons.transferOpen104.disabled=busy||!source||!target;buttons.transferSource104.disabled=buttons.transferTarget104.disabled=buttons.transferClear104.disabled=busy;output.textContent=(source?'Source: '+source.model.id:'Source: —')+' · '+(target?'Target: '+target.model.id:'Target: —')}
  async function capture(side){
   if(busy||!projectEnabled||$('main').inert||paint.on||undoBusy||restoringProject) {output.dataset.error='Finish the current edit first';output.textContent=output.dataset.error;return}
   busy=true;delete output.dataset.error;sync();try{
    const i=state.gun,asset=WS.guns[i],ticket=gunWant,revision=projectRevision,textureMode=mode.value;const stable=()=>state.gun===i&&WS.guns[i]===asset&&gunWant===ticket&&projectRevision===revision&&projectEnabled&&!paint.on&&!restoringProject;
    if(!asset||asset.lazy)throw Error('Select and load the model first');
    const g=geo(i);if(!g?.parts?.length)throw Error('Decoded model unavailable');
    const snap=TransferSnapshot104.model(asset.id,g.parts);
    if(side==='source'){
     let im=null,selected=null;
     if(textureMode==='layer'){selected=TransferSnapshot104.selectedRaster(currentSurface());}
     else{
      const raw=g.g?.d;if(typeof raw!=='string')throw Error('Original diffuse unavailable');if(textureMode==='composed'&&state.moving)throw Error('Stop animation before capturing composed color');
      const dims=imageDimensions104(raw);if(dims.width*dims.height>4096*4096)throw Error('Diffuse pixel budget');
      im=new Image();im.src=raw;await im.decode();
      if(im.naturalWidth!==dims.width||im.naturalHeight!==dims.height)throw Error('Diffuse dimension mismatch');
     }
     if(!stable())throw Error('Active model or design changed; capture again');
     const columns=snap.meta.uvColumns,side=512/columns,c=document.createElement('canvas');c.width=side*columns;c.height=side;
     try{const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      if(selected){ctx.globalAlpha=selected.meta.opacity/100;for(let col=0;col<columns;col++)ctx.drawImage(selected.canvas,col*side,0,side,side);ctx.globalAlpha=1;snap.layerMeta=selected.meta}
      else{const surface=textureMode==='composed'?currentSurface():null,base=surface?composite(surface):im;
       for(let col=0;col<columns;col++)ctx.drawImage(base,col*side,0,side,side);
       if(textureMode==='composed'){if(bakeTimer){clearTimeout(bakeTimer);bakeTimer=0}bake([0,0]);viewer.setBake(bk);for(let col=0;col<columns;col++)ctx.drawImage(bk,col*N,0,N,N,col*side,0,side,side)}
      }
      const data=ctx.getImageData(0,0,c.width,c.height).data;let binary='';for(let k=0;k<data.length;k+=8192)binary+=String.fromCharCode(...data.subarray(k,k+8192));snap.texture={width:c.width,height:c.height,base64:btoa(binary)};snap.textureMode=textureMode;
     }finally{c.width=c.height=1}
    }
    if(!stable())throw Error('Active model or design changed; capture again');
    staged=null;stageInfo.textContent='';if(side==='source')source=snap;else{target=snap;targetBinding={i,asset,ticket,revision}}busy=false;sync();
   }catch(e){busy=false;sync();output.dataset.error=String(e.message||e);output.textContent=output.dataset.error}
  }
  function dispose(){session++;bridge=null;if(frame){frame.remove();frame=null}host.replaceChildren()}
  function open(){
   if(busy||!source||!target)return;try{
    const json=TransferSnapshot104.bundle(source,target);staged=null;stageInfo.textContent='';sync();dispose();const token=String(++session)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    frame=document.createElement('iframe');frame.id='transferFrame104';frame.title='Skin Transfer Studio';frame.setAttribute('sandbox','allow-scripts allow-downloads');frame.style.cssText='border:0;width:100%;height:100%;background:#17202d';bridge={token,json,sent:false,canStage:[1,2].includes(target.meta.uvColumns)&&bindingValid(targetBinding)};frame.srcdoc=TRANSFER_LAB_HTML104.replace('<!--BRIDGE_TOKEN104-->',token);host.append(frame);dialog.showModal();
   }catch(e){dispose();output.textContent=e.message}
  }
  window.addEventListener('message',e=>{if(!bridge||!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.token!==bridge.token)return;if(e.data.type==='workshop-transfer-ready-v1'&&!bridge.sent){bridge.sent=true;frame.contentWindow.postMessage({type:'workshop-transfer-bundle-v1',token:bridge.token,json:bridge.json,canStage:bridge.canStage},'*');bridge.json=null}else if(e.data.type==='workshop-transfer-status-v1')output.textContent=String(e.data.message).slice(0,300);else if(e.data.type==='workshop-transfer-stage-v1'){
   let message;staged=null;sync();try{if(!bridge.sent||!bridge.canStage||!bindingValid(targetBinding)||!dialog.open)throw Error('Target project changed or native UV domain unsupported');const result=TransferSnapshot104.layerPayload(e.data,target);staged={...result,binding:targetBinding};message='Layer staged: '+result.visible+' visible texels. '+(result.columns===2?'Identical shared UV overlays verified. ':'')+'Close studio, enter Paint mode, then explicitly apply.';sync()}catch(err){message=String(err.message||err)}
   stageInfo.textContent=message;frame.contentWindow.postMessage({type:'workshop-transfer-stage-status-v1',token:bridge.token,message},'*')
  }});
  function applyLayer(){
   if(!staged||busy||dialog.open)return;let low=null,layer=null;
   try{
    if(!bindingValid(staged.binding)){staged=null;sync();throw Error('Target project changed; recapture and bake again')}
    if(!paint.on||paint.gi!==state.gun||$('main').inert||state.moving||stencilImage||alpha104||drag104||paint.box)throw Error('Enter Paint mode and finish all active edits');
    const s=currentSurface();if(!s||s.layers.length>=8||Array.from(surfaces.values()).reduce((n,v)=>n+v.layers.length,0)>=256)throw Error('No free native layer slot');
    if(!confirm('Add accepted base-color pixels as a new editable layer? Existing layers stay unchanged. Padding and unmatched pixels are transparent. Zone patterns may cover it.'))return;
    low=mk(staged.width,staged.height);low.getContext('2d').putImageData(new ImageData(staged.pixels,staged.width,staged.height),0,0);
    layer=newInk('Transfer '+staged.targetId.slice(0,30));const ctx=layer.canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(low,0,0,GT,GT);
    const oldLayers=s.layers.slice(),oldSelected=s.selected,oldUndo=paint.undo.slice(),oldRedo=paint.redo.slice();
    try{recordInk();s.selected=s.layers.push(layer)-1;editInk()}catch(err){s.layers=oldLayers;s.selected=oldSelected;paint.undo.splice(0,paint.undo.length,...oldUndo);paint.redo.splice(0,paint.redo.length,...oldRedo);try{renderInk();showSurface();drawUV()}catch{}throw err}
    staged=null;sync();stageInfo.textContent='Transfer added as editable raster layer. Use Paint Undo/Redo.';
   }catch(err){stageInfo.textContent=String(err.message||err)}finally{if(low)low.width=low.height=1;if(layer&&!currentSurface()?.layers.includes(layer))layer.canvas.width=layer.canvas.height=1}
  }
  close.onclick=()=>dialog.close();dialog.addEventListener('close',dispose);
  btn('transferSource104','Источник','Source',()=>capture('source'));btn('transferTarget104','Цель','Target',()=>capture('target'));btn('transferOpen104','Перенос скина','Transfer Studio',open);btn('transferClear104','Сбросить','Clear',()=>{source=target=targetBinding=staged=null;stageInfo.textContent='';sync()});btn('transferApply104','Добавить слой','Apply staged layer',applyLayer);bar.append(output,stageInfo);sync();return true
 };
 if(!mount()){const observer=new MutationObserver(()=>{if(mount())observer.disconnect()});observer.observe(document.body,{childList:true,subtree:true})}
})();
