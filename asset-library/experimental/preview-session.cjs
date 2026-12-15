'use strict';
// Experimental, not loaded by Workshop. Owns a dedicated preview backend,
// never the main editor viewer. The factory must create a new independent backend.
function createPreviewSession({createBackend,resolveAsset,timeoutMs=5000,maxEntries=96}){
 if(typeof createBackend!=='function'||typeof resolveAsset!=='function')throw new TypeError('preview dependencies required');
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0||!Number.isInteger(maxEntries)||maxEntries<1)throw new RangeError('invalid limits');
 let epoch=0,active=null,backend=null,closed=false;
 const cache=new Map();
 function dispose(b){if(b)try{b.dispose();}catch{/* isolated backend only */}}
 function invalidate(){
  epoch++;const old=active;active=null;
  if(old){old.controller.abort();old.cancel();}
  const b=backend;backend=null;dispose(b);
 }
 function clear(){invalidate();cache.clear();}
 function close(){closed=true;clear();}
 function contextLost(){clear();}
 async function capture({id,revision}){
  if(closed)throw Error('closed');
  if(typeof id!=='string'||!id||typeof revision!=='string'||!revision)throw Error('asset id and revision required');
  if(active)throw Error('busy');
  const key=JSON.stringify([id,revision]);
  if(cache.has(key)){const image=cache.get(key);cache.delete(key);cache.set(key,image);return image;}
  const ticket=epoch,controller=new AbortController();
  let timer,cancel;
  const interrupted=new Promise((_,reject)=>{cancel=()=>reject(Error('cancelled'));});
  const job={controller,cancel};active=job;
  const current=()=>active===job&&ticket===epoch&&!closed;
  const check=()=>{if(!current())throw Error('cancelled');};
  const run=async()=>{
   const asset=await resolveAsset({id,revision,signal:controller.signal});
   check();
   if(!asset||asset.id!==id||asset.revision!==revision)throw Error('asset identity mismatch');
   backend??=createBackend();
   const local=backend;
   const image=await local.render(asset,{signal:controller.signal});
   check();
   if(typeof image!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(image))throw Error('invalid preview');
   return image;
  };
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('preview timeout')),timeoutMs);});
  try{
   const image=await Promise.race([run(),interrupted,deadline]);check();
   if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);
   cache.set(key,image);return image;
  }catch(err){if(current())invalidate();throw err;}
  finally{clearTimeout(timer);if(active===job)active=null;}
 }
 return {capture,invalidate,clear,close,contextLost,stats:()=>({cached:cache.size,busy:!!active,closed})};
}
module.exports={createPreviewSession};
