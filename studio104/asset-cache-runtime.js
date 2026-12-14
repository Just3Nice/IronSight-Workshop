const importedGeometrySnapshots104=createWeakSnapshotCache104();
const resourceLoadGate104=createLimiter104(4);
const verifiedReads104=createVerifiedReads104(read94Uncached104,copyAsset104,{gate:resourceLoadGate104});
async function read94(row,file){return verifiedReads104.get(row,file,arguments[2])}
const remoteReads104=createPending104(copyAsset104,resourceLoadGate104);
const bridgeIdentity104=createIdentityToken104('bridge');
function catalogSource104(id){
 const row=rows94.find(r=>r.id===id);
 return [importedModels.get(id)||null,files94.get(id)||null,row?.hash||null,row?.bytes||null,LB||null,id]
}
async function readCatalog104(id,key,{signal}={}){
 const [local,file,hash,bytes,bridge]=key;
 if(local)return copyAsset104(local);
 if(file){const row=rows94.find(r=>r.id===id);if(!row||row.hash!==hash||row.bytes!==bytes)throw Error('stale resource');return read94(row,file,{signal})}
 return remoteReads104.get(JSON.stringify([bridgeIdentity104(bridge),id]),async requestSignal=>{
  if(bridge)return bridge.call('gun',{gun:id});
  const response=await fetch('guns/'+encodeURIComponent(id)+'.json',{signal:requestSignal});return response.ok?response.json():null
 },{signal})
}
async function readSharedShape104(id,key,{signal}={}){
 const [local,file,hash,bytes]=key;
 if(local)return createGeometryView104(importedGeometrySnapshots104.get(local));
 if(file){
  const row=rows94.find(r=>r.id===id);
  if(!row||row.hash!==hash||row.bytes!==bytes)throw Error('stale resource');
  return createGeometryView104(await verifiedReads104.getShared(row,file,{signal}));
 }
 return createGeometryView104(freezeAsset104(await readCatalog104(id,key,{signal})));
}
function geometryCacheStats104(){return {importedSnapshots:importedGeometrySnapshots104.stats(),decodedParts:decodedPartCache104.stats()}}
const loadGun104=createGunLoader104({slots:()=>WS.guns,source:catalogSource104,read:readCatalog104,shape:readSharedShape104,
 valid:(g,data)=>!!data&&Array.isArray(data.parts)&&Array.isArray(data.pieces)&&data.name===(g.sourceName||g.name),
 commit:(g,data)=>Object.assign(g,data,{name:g.name,lazy:false})});
function loadGun(i){return loadGun104(i)}
