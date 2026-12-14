const verifiedReads104=createVerifiedReads104(read94Uncached104);
async function read94(row,file){return verifiedReads104.get(row,file)}
const remoteReads104=createPending104();
function catalogSource104(id){
 const row=rows94.find(r=>r.id===id);
 return [importedModels.get(id)||null,files94.get(id)||null,row?.hash||null,row?.bytes||null,LB||null,id]
}
async function readCatalog104(id,key){
 const [local,file,hash,bytes,bridge]=key;
 if(local)return copyAsset104(local);
 if(file){const row=rows94.find(r=>r.id===id);if(!row||row.hash!==hash||row.bytes!==bytes)throw Error('stale resource');return read94(row,file)}
 return remoteReads104.get(JSON.stringify([bridge?'bridge':'http',id]),async()=>{
  if(bridge)return bridge.call('gun',{gun:id});
  const response=await fetch('guns/'+encodeURIComponent(id)+'.json');return response.ok?response.json():null
 })
}
const loadGun104=createGunLoader104({slots:()=>WS.guns,source:catalogSource104,read:readCatalog104,shape:readCatalog104,
 valid:(g,data)=>!!data&&Array.isArray(data.parts)&&Array.isArray(data.pieces)&&data.name===(g.sourceName||g.name),
 commit:(g,data)=>Object.assign(g,data,{name:g.name,lazy:false})});
function loadGun(i){return loadGun104(i)}
