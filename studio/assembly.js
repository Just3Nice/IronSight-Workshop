// Versioned local package. Placement v1 stays strict. Asset association, UI state
// and native editable skins live in separate members with exact content hashes.
function assemblyArchive(Revival,Archive,zipSync){
  'use strict';
  const {A,parseText}=Revival,enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
  const MiB=1048576,cap=320*MiB;
  const fail=code=>{throw Object.assign(Error(code),{code});};
  const check=(ok,code='invalid')=>{if(!ok)fail(code);};
  const record=(x,keys)=>check(!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)));
  const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(s);
  const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
  const triple=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);
  async function sha(bytes){
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const makeId=()=>crypto.randomUUID().replaceAll('-','');
  async function assetId(doc){
    check(doc.format==='ironsight-skin'&&doc.version===1&&doc.model);
    const kind=doc.model.kind;
    check(['import','game'].includes(kind));
    const key=kind==='import'?doc.model.glb:doc.model.id;
    check(typeof key==='string'&&key.length);
    return (kind==='import'?'glb-':'catalog-')+(await sha(enc.encode(key))).slice(0,40);
  }
  function validate(manifest,side){
    record(manifest,['format','version','hostDocumentId','activeDocumentId','documents','mount','placementHash']);
    const m=manifest;
    check(m.format==='revival-local-assembly'&&m.version===1,'version');
    check(m.hostDocumentId===side.hostDocumentId&&hash(m.placementHash));
    check(Array.isArray(m.documents)&&m.documents.length===1+side.placements.length&&m.documents.length<=2);
    const ids=new Set();
    for(const doc of m.documents){
      record(doc,['id','assetId','kind','sample','checksum','sourceHash','slot','layerId']);
      check(id(doc.id)&&!ids.has(doc.id)&&id(doc.assetId)&&hash(doc.checksum));
      check(doc.sourceHash===null||hash(doc.sourceHash));
      check(doc.kind==='game'||doc.kind==='import');
      check(doc.sample===null||['arc','nova','halo','pulse'].includes(doc.sample));
      check(Number.isSafeInteger(doc.slot)&&doc.slot>=0&&typeof doc.layerId==='string'&&doc.layerId.length<=512);
      ids.add(doc.id);
    }
    const body=m.documents[0],optic=m.documents[1];
    check(body.id===side.hostDocumentId&&body.assetId===side.hostAssetId&&ids.has(m.activeDocumentId));
    check(body.sample===null||['arc','nova'].includes(body.sample));
    if(optic){
      const p=side.placements[0],x=m.mount;
      check(p.moduleDocumentId===optic.id&&p.moduleAssetId===optic.assetId&&p.mountType==='scope');
      check(optic.sample===null||['halo','pulse'].includes(optic.sample));
      record(x,['anchor','pivot','visible','initial']);
      check(triple(x.anchor)&&triple(x.pivot)&&typeof x.visible==='boolean');
      check(x.visible||m.activeDocumentId===body.id);
      check(side.compatibility.length===1,'link');
      const initial=A.reposition(side,p.id,x.initial).placements[0].transform;
      for(const tr of [initial,p.transform]){
        check(triple(tr.position)&&tr.scale.every(s=>s>=.00001&&s<=1e5));
      }
      // A file is never evidence of a real in-game socket.
      if(p.source.kind==='socket'){
        check(body.sample&&optic.sample&&p.source.socketId==='demo_top'&&p.source.evidence==='Local sample v1','link');
        check(!(body.sample==='nova'&&optic.sample==='pulse'),'link');
      }
    }else check(m.mount===null&&m.activeDocumentId===body.id&&side.compatibility.length===0);
    return m;
  }
  const path=(id,original)=>'documents/'+id+(original?'/original.skin.json':'/project.skin.json');
  async function prepare({side,documents,activeDocumentId,mount}){
    const attachments=A.serialize(side);
    const files=Object.create(null);
    const placements=enc.encode(attachments);
    files['placements.json']=placements;
    let total=placements.length;
    const docs=[];
    for(const d of documents){
      const {id,slot,layerId,sample=null,text,original=null}=d;
      const bytes=enc.encode(text);
      const parsed=parseText(text);
      const asset=await assetId(parsed);
      check(parsed.slots?.[slot]?.layers?.some(l=>l.id===layerId),'link');
      total+=bytes.length;
      check(bytes.length<=300*MiB&&total<=cap,'large');
      files[path(id,false)]=[bytes,{level:1}];
      let sourceHash=null;
      if(original!=null){
        const originalDoc=parseText(original);
        check(await assetId(originalDoc)===asset,'link');
        const src=enc.encode(original);sourceHash=await sha(src);
        total+=src.length;check(src.length<=300*MiB&&total<=cap,'large');
        files[path(id,true)]=[src,{level:1}];
      }
      docs.push({id,assetId:asset,kind:parsed.model.kind,checksum:await sha(bytes),sourceHash,sample,slot,layerId});
    }
    const manifest=validate({format:'revival-local-assembly',version:1,hostDocumentId:side.hostDocumentId,activeDocumentId,
      documents:docs,mount,placementHash:await sha(placements)},A.parse(attachments));
    files['assembly.json']=enc.encode(JSON.stringify(manifest,null,2));
    check(total+files['assembly.json'].length<=cap,'large');
    return {manifest,files};
  }
  async function pack(config){
    const {manifest,files}=await prepare(config);
    return {manifest,bytes:zipSync(files,{level:1})};
  }
  async function open(file,repair=null){
    const entries=new Map();let total=0;
    await Archive.zip(file,item=>{
      check(Archive.safe(item.name)&&!entries.has(item.name));
      total+=item.size;check(total<=cap&&entries.size<6,'large');
      entries.set(item.name,item);
    });
    const read=async(name,limit)=>{
      const it=entries.get(name);check(it,'link');entries.delete(name);
      return Archive.readZip(file,it,limit);
    };
    const meta=parseText(dec.decode(await read('assembly.json',65536)));
    const placements=await read('placements.json',1048576);
    check(await sha(placements)===meta.placementHash,'hash');
    const side=A.parse(dec.decode(placements));
    validate(meta,side);
    const docs=[];
    for(const [i,d] of meta.documents.entries()){
      async function load(original,checksum){
        const name=path(d.id,original);
        let bytes;
        if(!entries.has(name)&&!original&&i===1){
          if(!repair)fail('missingModule');
          check(repair.size+total<=cap&&repair.size<=300*MiB,'large');
          bytes=new Uint8Array(await repair.arrayBuffer());
        }else bytes=await read(name,300*MiB);
        check(await sha(bytes)===checksum,'hash');
        const text=dec.decode(bytes),obj=parseText(text);
        check(await assetId(obj)===d.assetId&&obj.model.kind===d.kind,'link');
        return {text,obj};
      }
      const {text,obj}=await load(false,d.checksum);
      const original=d.sourceHash?(await load(true,d.sourceHash)).text:null;
      check(obj.slots?.[d.slot]?.layers?.some(l=>l.id===d.layerId),'link');
      docs.push({...d,text,original,obj});
    }
    check(!entries.size);
    return {side,documents:docs,activeDocumentId:meta.activeDocumentId,mount:meta.mount};
  }
  return {open,pack,prepare,validate,sha,assetId,makeId};
}
if(typeof module==='object'&&module.exports)module.exports=assemblyArchive;
