'use strict';
(function installTransferIntegration104(){
 const mount=()=>{
  const desk=document.getElementById('desk104');if(!desk||document.getElementById('transfer104'))return false;
  const bar=document.createElement('div');bar.id='transfer104';bar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0';desk.after(bar);
  const output=document.createElement('output');output.id='transferStatus104';output.setAttribute('role','status');
  const dialog=document.createElement('dialog');dialog.id='transferDialog104';dialog.style.cssText='width:min(96vw,1300px);max-width:96vw;height:92vh;max-height:92vh;padding:8px';document.body.append(dialog);
  const close=document.createElement('button');close.textContent='Close / Закрыть';close.type='button';const host=document.createElement('div');host.style.cssText='height:calc(100% - 40px)';dialog.append(close,host);
  let source=null,target=null,busy=false,frame=null,session=0,bridge=null;
  const buttons={};const btn=(id,ru,en,fn)=>{const b=document.createElement('button');b.id=id;b.type='button';b.textContent=ru+' / '+en;b.onclick=fn;bar.append(b);buttons[id]=b;return b};
  function sync(){buttons.transferOpen104.disabled=busy||!source||!target;buttons.transferSource104.disabled=buttons.transferTarget104.disabled=buttons.transferClear104.disabled=busy;output.textContent=(source?'Source: '+source.model.id:'Source: —')+' · '+(target?'Target: '+target.model.id:'Target: —')}
  async function capture(side){
   if(busy||!projectEnabled||$('main').inert||paint.on||undoBusy||restoringProject) {output.textContent='Finish the current edit first';return}
   busy=true;sync();try{
    const i=state.gun,asset=WS.guns[i],ticket=gunWant;
    if(!asset||asset.lazy)throw Error('Select and load the model first');
    const g=geo(i);if(!g?.parts?.length)throw Error('Decoded model unavailable');
    const snap=TransferSnapshot104.model(asset.id,g.parts);
    if(side==='source'){
     const raw=g.g?.d;if(typeof raw!=='string')throw Error('Original diffuse unavailable');
     const dims=imageDimensions104(raw);if(dims.width*dims.height>4096*4096)throw Error('Diffuse pixel budget');
     const im=new Image();im.src=raw;await im.decode();
     if(im.naturalWidth!==dims.width||im.naturalHeight!==dims.height)throw Error('Diffuse dimension mismatch');
     const scale=Math.min(1,512/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);const data=ctx.getImageData(0,0,c.width,c.height).data;let binary='';for(let k=0;k<data.length;k+=8192)binary+=String.fromCharCode(...data.subarray(k,k+8192));snap.texture={width:c.width,height:c.height,base64:btoa(binary)};c.width=c.height=1;
    }
    if(state.gun!==i||WS.guns[i]!==asset||gunWant!==ticket)throw Error('Active model changed; capture again');
    if(side==='source')source=snap;else target=snap;busy=false;sync();
   }catch(e){busy=false;sync();output.textContent=e.message}
  }
  function dispose(){session++;bridge=null;if(frame){frame.remove();frame=null}host.replaceChildren()}
  function open(){
   if(busy||!source||!target)return;try{
    const json=TransferSnapshot104.bundle(source,target);dispose();const token=String(++session)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    frame=document.createElement('iframe');frame.id='transferFrame104';frame.title='Skin Transfer Studio';frame.setAttribute('sandbox','allow-scripts allow-downloads');frame.style.cssText='border:0;width:100%;height:100%;background:#17202d';bridge={token,json,sent:false};frame.srcdoc=TRANSFER_LAB_HTML104.replace('<!--BRIDGE_TOKEN104-->',token);host.append(frame);dialog.showModal();
   }catch(e){dispose();output.textContent=e.message}
  }
  window.addEventListener('message',e=>{if(!bridge||!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.token!==bridge.token)return;if(e.data.type==='workshop-transfer-ready-v1'&&!bridge.sent){bridge.sent=true;frame.contentWindow.postMessage({type:'workshop-transfer-bundle-v1',token:bridge.token,json:bridge.json},'*');bridge.json=null}else if(e.data.type==='workshop-transfer-status-v1')output.textContent=String(e.data.message).slice(0,300)});
  close.onclick=()=>dialog.close();dialog.addEventListener('close',dispose);
  btn('transferSource104','Источник','Source',()=>capture('source'));btn('transferTarget104','Цель','Target',()=>capture('target'));btn('transferOpen104','Перенос скина','Transfer Studio',open);btn('transferClear104','Сбросить','Clear',()=>{source=target=null;sync()});bar.append(output);sync();return true
 };
 if(!mount()){const observer=new MutationObserver(()=>{if(mount())observer.disconnect()});observer.observe(document.body,{childList:true,subtree:true})}
})();
