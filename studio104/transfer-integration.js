'use strict';
(function installTransferIntegration104(){
 const mount=()=>{
  const desk=document.getElementById('desk104');if(!desk||document.getElementById('transfer104'))return false;
  const bar=document.createElement('div');bar.id='transfer104';bar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0';desk.after(bar);
  const mode=document.createElement('select');mode.id='transferMode104';mode.add(new Option('Исходная текстура / Original diffuse','original'));mode.add(new Option('Сведённый дизайн / Composed color','composed'));mode.add(new Option('Выбранный растровый слой / Selected raster layer','layer'));mode.add(new Option('Слой и маска / Layer + mask','masked'));mode.add(new Option('Стопка до 3 слоёв / Stack up to 3 layers','stack'));mode.add(new Option('Диапазон от выбранного слоя / Range from selected layer','range'));bar.append(mode);const range=document.createElement('select');range.id='transferRange104';range.setAttribute('aria-label','Количество слоёв от выбранного / Layers from selected');for(let i=1;i<=3;i++)range.add(new Option(String(i)+' layer(s)',String(i)));range.value='3';range.hidden=true;range.title='From selected layer, in native stack order; masks count toward the three-canvas limit';bar.append(range);mode.onchange=()=>{range.hidden=mode.value!=='range'};const output=document.createElement('output');output.id='transferStatus104';output.setAttribute('role','status');
  const dialog=document.createElement('dialog');dialog.id='transferDialog104';dialog.style.cssText='width:min(96vw,1300px);max-width:96vw;height:92vh;max-height:92vh;padding:8px';document.body.append(dialog);
  const close=document.createElement('button');close.textContent='Close / Закрыть';close.type='button';const host=document.createElement('div');host.style.cssText='height:calc(100% - 40px)';dialog.append(close,host);
  let source=null,target=null,targetBinding=null,staged=null,busy=false,frame=null,session=0,bridge=null,queue=null,queueMapping=null;const stageInfo=document.createElement('output');stageInfo.id='transferStage104';stageInfo.setAttribute('role','status');
  const planInfo=document.createElement('output');planInfo.id='transferPlan104';planInfo.setAttribute('role','status');const buttons={};const btn=(id,ru,en,fn)=>{const b=document.createElement('button');b.id=id;b.type='button';b.textContent=ru+' / '+en;b.onclick=fn;bar.append(b);buttons[id]=b;return b};
  const bindingValid=b=>!!b&&state.gun===b.i&&WS.guns[b.i]===b.asset&&gunWant===b.ticket&&projectRevision===b.revision&&projectEnabled&&!restoringProject&&!undoBusy;
  function sync(){buttons.transferApply104.disabled=busy||!staged;output.dataset.busy=String(busy);mode.disabled=range.disabled=busy||!!queue;buttons.transferOpen104.disabled=busy||!source||!target;buttons.transferSource104.disabled=busy||!!queue;buttons.transferTarget104.disabled=busy||!!queue?.status().bound;buttons.transferClear104.disabled=busy;buttons.transferPlanButton104.disabled=busy||!!queue;buttons.transferQueue104.disabled=busy||!!queue;output.textContent=(source?'Source: '+source.model.id:'Source: —')+' · '+(target?'Target: '+target.model.id:'Target: —')}
  function showPlan(){
   if(queue)return;
   try{
    if(busy||!projectEnabled||$('main').inert||paint.on||undoBusy||restoringProject)throw Error('Finish the current edit first');
    const p=TransferSnapshot104.planRanges(currentSurface());
    planInfo.dataset.result='ready';planInfo.textContent='Пакеты / Batches ('+p.layers+' layers): '+p.batches.map(b=>(b.start+1)+'–'+(b.start+b.count)+' ['+b.canvases+' canvases, '+b.maps+' maps, '+(b.nativeBytes/1048576)+' MiB]').join('; ')+'. Select the first layer of each range, choose Range and count, capture and apply in order. Native allocation estimate only; check free target slots. No automatic transfer.';
   }catch(e){planInfo.dataset.result='rejected';planInfo.textContent=String(e.message||e)}
  }
  function takeStructured(snap,entries){
      const columns=snap.meta.uvColumns,side=512/columns;
      const c=document.createElement('canvas');c.width=side*columns;c.height=side;
      const take=(canvas,smooth=true)=>{const ctx=c.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=smooth;ctx.imageSmoothingQuality='high';for(let col=0;col<columns;col++)ctx.drawImage(canvas,col*side,0,side,side);const data=ctx.getImageData(0,0,c.width,c.height).data;return {width:c.width,height:c.height,data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)}};
      const takeScalar=canvas=>{const tmp=mk(1024);try{const ctx=tmp.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0);const im=ctx.getImageData(0,0,1024,1024);for(let i=0;i<im.data.length;i+=4){im.data[i+1]=im.data[i+2]=im.data[i];im.data[i+3]=255}ctx.putImageData(im,0,0);return take(tmp)}finally{tmp.width=tmp.height=1}};
      const takeNormal=canvas=>{const data=canvas.getContext('2d').getImageData(0,0,1024,1024).data;for(let i=0;i<data.length;i+=4)if(data[i+3]!==255||data[i+2]<153)throw Error('Native Normal capture requires opaque coefficients with Z >= 153');return take(canvas,false)};
      try{snap.texture=take(entries[0].canvas);snap.textureMode='structured';snap.layerManifest=entries.map(x=>x.meta);snap.channels=[];for(const [i,x] of entries.entries()){if(i)snap.channels.push({id:x.meta.id,kind:'baseColor',...take(x.canvas)});if(x.mask)snap.channels.push({id:x.meta.maskId,kind:'mask',component:'a',...take(x.mask)});for(const [key,map] of Object.entries(x.maps))snap.channels.push(key==='Normal'?{id:x.meta.material.maps[key],kind:'workshopNormal',convention:'workshop-cotangent-v1',...takeNormal(map)}:{id:x.meta.material.maps[key],kind:TransferSnapshot104.scalarKinds[key],component:'r',...takeScalar(map)})}}
      finally{c.width=c.height=1}
   return snap
  }
  function queueStatus(){const p=queue.status();planInfo.dataset.result=p.done?'complete':'queued';planInfo.textContent=(p.done?'Queue complete: ':'Queue: batch '+(p.index+1)+'/'+p.totalBatches+'; ')+p.applied+'/'+p.layers+' layers applied. '+(p.done?'Clear to begin another transfer.':'Review and bake each batch; apply explicitly. Clear cancels only unapplied batches.');}
  async function capture(side){
   if(queue&&(side!=='target'||queue.status().bound)){output.textContent='Clear the current queue first';return}
   if(busy||!projectEnabled||$('main').inert||paint.on||undoBusy||restoringProject) {output.dataset.error='Finish the current edit first';output.textContent=output.dataset.error;return}
   busy=true;delete output.dataset.error;sync();try{
    const i=state.gun,asset=WS.guns[i],ticket=gunWant,revision=projectRevision,textureMode=mode.value;const stable=()=>state.gun===i&&WS.guns[i]===asset&&gunWant===ticket&&projectRevision===revision&&projectEnabled&&!paint.on&&!restoringProject;
    if(!asset||asset.lazy)throw Error('Select and load the model first');
    const g=geo(i);if(!g?.parts?.length)throw Error('Decoded model unavailable');
    const snap=TransferSnapshot104.model(asset.id,g.parts);
    let pendingQueue=null;
    if(side==='queue'){
     const surface=currentSurface(),plan=TransferSnapshot104.planRanges(surface),maps=plan.batches.reduce((n,p)=>n+p.canvases+p.maps,0),mapBytes=512*(512/snap.meta.uvColumns)*4;
     if(maps*mapBytes>32*1024*1024)throw Error('Queue capture budget: use smaller explicit ranges');
     const snapshots=plan.batches.map(p=>takeStructured({...snap},TransferSnapshot104.stackSources({...surface,selected:p.start},false,p.count)));
     pendingQueue=TransferSnapshot104.batchQueue(plan,snapshots);
    }else if(side==='source'){
     if(textureMode==='masked'||textureMode==='stack'||textureMode==='range'){
      takeStructured(snap,TransferSnapshot104.stackSources(currentSurface(),textureMode==='masked',textureMode==='range'?Number(range.value):null));
     }else{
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
      const data=ctx.getImageData(0,0,c.width,c.height).data;snap.texture={width:c.width,height:c.height,data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)};snap.textureMode=textureMode;
     }finally{c.width=c.height=1}
     }
    }
    if(!stable())throw Error('Active model or design changed; capture again');
    const nextBinding={i,asset,ticket,revision};if(side==='target'&&queue){const surface=currentSurface(),count=surface?.layers.length||1,global=Array.from(surfaces.values()).reduce((n,v)=>n+v.layers.length,0)+(surface?0:1);queue.bind(nextBinding,8-count,256-global)}
    staged=null;stageInfo.textContent='';if(side==='queue'){queue=pendingQueue;source=queue.current();target=targetBinding=null;queueStatus()}else if(side==='source')source=snap;else{target=snap;targetBinding=nextBinding}busy=false;sync();
   }catch(e){busy=false;sync();output.dataset.error=String(e.message||e);output.textContent=output.dataset.error}
  }
  function dispose(){session++;bridge=null;if(frame){frame.remove();frame=null}host.replaceChildren()}
  function open(){
   if(busy||!source||!target)return;try{
    if(queue){queue.verify(source,targetBinding);if(!bindingValid(targetBinding))throw Error('Queue target changed; clear the remaining queue and recapture')}
    const packet=TransferSnapshot104.binaryBundle(source,target);staged=null;stageInfo.textContent='';sync();dispose();const token=String(++session)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    frame=document.createElement('iframe');frame.id='transferFrame104';frame.title='Skin Transfer Studio';frame.setAttribute('sandbox','allow-scripts allow-downloads');frame.style.cssText='border:0;width:100%;height:100%;background:#17202d';bridge={token,packet,sent:false,canStage:[1,2].includes(target.meta.uvColumns)&&bindingValid(targetBinding)};frame.srcdoc=TRANSFER_LAB_HTML104.replace('<!--BRIDGE_TOKEN104-->',token);host.append(frame);dialog.showModal();
   }catch(e){dispose();output.textContent=e.message}
  }
  window.addEventListener('message',e=>{if(!bridge||!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.token!==bridge.token)return;if(e.data.type==='workshop-transfer-ready-v1'&&!bridge.sent){bridge.sent=true;const p=bridge.packet;bridge.packet=null;frame.contentWindow.postMessage({type:'workshop-transfer-binary-v1',token:bridge.token,bundle:p.bundle,canStage:bridge.canStage,queueMapping:queueMapping},'*',p.buffers);output.dataset.transport='binary';output.dataset.mapBytes=String(p.bytes);output.dataset.legacyMapBytes=String(p.legacyMapBytes)}else if(e.data.type==='workshop-transfer-status-v1')output.textContent=String(e.data.message).slice(0,300);else if(e.data.type==='workshop-transfer-stage-v1'){
   let message;staged=null;stageInfo.dataset.result='validating';sync();try{if(!bridge.sent||!bridge.canStage||!bindingValid(targetBinding)||!dialog.open)throw Error('Target project changed or native UV domain unsupported');if(queue)queue.verify(source,targetBinding);if(source.textureMode==='structured'){const layers=TransferSnapshot104.batchPayload(e.data.outputs,source.layerManifest,target,source,e.data.plan);let mapping=null;const p=e.data.plan;if(queue&&p?.format==='workshop-reprojection'&&p.version===1&&p.sourceId===source.model.id&&p.targetId===target.model.id&&Array.isArray(p.pairs)&&p.pairs.length>0&&p.pairs.length<=512&&p.pairs.every(x=>x?.confirmed===true)){const json=JSON.stringify({format:p.format,version:p.version,sourceId:p.sourceId,targetId:p.targetId,pairs:p.pairs,exclusions:[]});if(json.length<=1048576)mapping=json}staged={layers,binding:targetBinding,queueSource:queue?source:null,queueMapping:mapping};message='Layer stack staged: '+layers.length+' layer(s). Close studio, enter Paint mode, then explicitly apply.'}else{const result=TransferSnapshot104.layerPayload(e.data,target);staged={...result,binding:targetBinding};message='Layer staged: '+result.visible+' visible texels. '+(result.columns===2?'Identical shared UV overlays verified. ':'')+'Close studio, enter Paint mode, then explicitly apply.'}sync();stageInfo.dataset.result='staged'}catch(err){message=String(err.message||err);stageInfo.dataset.result='rejected'}
   stageInfo.textContent=message;frame.contentWindow.postMessage({type:'workshop-transfer-stage-status-v1',token:bridge.token,message},'*')
  }});
  function applyLayer(){
   if(!staged||busy||dialog.open)return;let low=null;const created=[];
   try{
    if(!bindingValid(staged.binding)){staged=null;sync();throw Error(queue?'Queue target changed; clear the remaining queue and recapture':'Target project changed; recapture and bake again')}
    if(queue)queue.verify(staged.queueSource,staged.binding);
    if(!paint.on||paint.gi!==state.gun||$('main').inert||state.moving||stencilImage||alpha104||drag104||paint.box)throw Error('Enter Paint mode and finish all active edits');
    const s=currentSurface(),payloads=staged.layers||[staged];
    if(!s||s.layers.length+payloads.length>8||Array.from(surfaces.values()).reduce((n,v)=>n+v.layers.length,0)+payloads.length>256)throw Error('No free native layer slot');
    if(!confirm('Add accepted base-color pixels as '+(staged.layers?'an ordered editable layer stack (with separate masks)':'a new editable layer')+'? Existing layers stay unchanged. Padding and unmatched pixels are transparent. Zone patterns may cover it.'))return;
    const paintPixels=(dst,p,bytes)=>{low=mk(p.width,p.height);try{low.getContext('2d').putImageData(new ImageData(bytes,p.width,p.height),0,0);const ctx=dst.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(low,0,0,dst.width,dst.height)}finally{low.width=low.height=1;low=null}};
    for(const p of payloads){const layer=newInk(p.meta?p.meta.name:'Transfer '+p.targetId.slice(0,30));created.push(layer);paintPixels(layer.canvas,p,p.pixels);
     if(p.meta){layer.visible=p.meta.visible;layer.opacity=p.meta.opacity;layer.inverted=p.meta.inverted;layer.bypass=p.meta.bypass;layer.blend=p.meta.blend;if(Object.keys(p.meta.tone||{}).length)layer.tone={...p.meta.tone};if(p.mask){layer.mask=mk(GT);paintPixels(layer.mask,p,p.mask)}if(p.meta.material){const v=p.meta.material;layer.mat={enabled:v.enabled,clip:v.clip,levels:[...v.levels],maps:{}};for(const [key,bytes] of Object.entries(p.materialMaps)){const c=mk(MS);layer.mat.maps[key]=c;paintPixels(c,p,bytes)}}}
    }
    const oldLayers=s.layers.slice(),oldSelected=s.selected,oldUndo=paint.undo.slice(),oldRedo=paint.redo.slice();
    try{recordInk();s.selected=s.layers.push(...created)-1;editInk()}catch(err){s.layers=oldLayers;s.selected=oldSelected;paint.undo.splice(0,paint.undo.length,...oldUndo);paint.redo.splice(0,paint.redo.length,...oldRedo);try{renderInk();showSurface();drawUV()}catch{}throw err}
    const count=created.length;if(queue){const previous=targetBinding;targetBinding={...previous,revision:projectRevision};source=queue.advance(staged.queueSource,previous,targetBinding,count);queueMapping=source?staged.queueMapping:null;if(!source)target=targetBinding=null;queueStatus()}staged=null;sync();stageInfo.textContent=count===1?'Transfer added as editable raster layer. Use Paint Undo/Redo.':'Transfer added '+count+' editable layers. One Paint Undo/Redo restores the entire stack.';
   }catch(err){stageInfo.textContent=String(err.message||err)}finally{if(low)low.width=low.height=1;for(const l of created)if(!currentSurface()?.layers.includes(l)){l.canvas.width=l.canvas.height=1;if(l.mask)l.mask.width=l.mask.height=1;for(const c of Object.values(l.mat?.maps||{}))c.width=c.height=1}}
  }
  close.onclick=()=>dialog.close();dialog.addEventListener('close',dispose);
  btn('transferSource104','Источник','Source',()=>capture('source'));btn('transferTarget104','Цель','Target',()=>capture('target'));btn('transferOpen104','Перенос скина','Transfer Studio',open);btn('transferPlanButton104','План пакетов','Plan batches',showPlan);btn('transferQueue104','Захватить очередь','Capture queue',()=>capture('queue'));btn('transferClear104','Сбросить','Clear',()=>{if(queue)queue.cancel();queue=null;queueMapping=null;source=target=targetBinding=staged=null;stageInfo.textContent='';planInfo.textContent='';delete planInfo.dataset.result;sync()});btn('transferApply104','Добавить слой','Apply staged layer',applyLayer);bar.append(output,stageInfo,planInfo);sync();return true
 };
 if(!mount()){const observer=new MutationObserver(()=>{if(mount())observer.disconnect()});observer.observe(document.body,{childList:true,subtree:true})}
})();
