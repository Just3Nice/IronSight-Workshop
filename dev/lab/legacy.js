// Read data from a local legacy catalogue. No JavaScript execution, HTML,
// dynamic imports or file-system extraction. Data are fetched lazily per entry.
async function legacyModels(file,progress,Local){
  const {t,need}=Local;
  const CAP=8*1048576,entries=[],stems=new Set(),decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0;
  await Archive.zip(file,item=>{
    const m=/(?:^|\/)guns\/([A-Za-z0-9_-]{1,100})\.js$/i.exec(item.name);
    if(!m)return;
    const key=m[1].toLowerCase();
    need(Archive.safe(item.name)&&!stems.has(key),'catalog');
    stems.add(key);
    total+=item.size;
    need(total<=768*1048576&&entries.length<1500&&item.size<=CAP,'large');
    entries.push({key,item});
  });
  need(entries.length,'catalog');
  const models=[],readers=new Map();
  async function extract({key,item}){
    const bytes=await Archive.readZip(file,item,CAP);
    const raw=decoder.decode(bytes).trim();
    const prefix='window.workshopCatalogModel(';
    let text;
    if(raw.startsWith(prefix)&&raw.endsWith(');'))text=raw.slice(prefix.length,-2);
    else{
      // The supplementary entry contains unrelated statements. Only accept the
      // known file, read its one JSON literal and discard all other bytes.
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      need(hash==='dcc09953055b7338a932ec1c45d5ba7352e98e481f796b1d86defb650ad960e4','catalog');
      const start=raw.indexOf(' = {',raw.indexOf('\n')),end=raw.indexOf(';\nwindow.WS_DATA.');
      need(start>0&&end>start,'catalog');text=raw.slice(start+3,end);
    }
    const x=Revival.parseText(text);
    need(!x.v&&(!x.id||x.id===key)&&Array.isArray(x.parts)&&x.parts.length&&typeof x.name==='string'&&x.name.trim(),'catalog');
    need(typeof x.d==='string'&&x.d.startsWith('data:image/'),'asset');
    // Some older single-model records carry only a 4px placeholder in d.
    // Use the explicit 1:1 section order. Distinct UV sets may intentionally
    // reuse the same bitmap. Never infer slot identity from name or colour.
    if(x.sectionImages?.length){
      need(x.sectionImages.length===x.parts.length&&x.parts.length<=256,'asset');
      const tex=x.sectionImages.map((d,i)=>{
        need(typeof d==='string'&&/^data:image\/(jpeg|png|webp);base64,/i.test(d),'asset');
        return {d,name:'Section '+(i+1),main:i===0};
      });
      const parts=x.parts.map((p,tex)=>({...p,name:'Section '+(tex+1),tex}));
      text=JSON.stringify({v:3,tex,parts});
    }
    return {x,text};
  }
  for(const [i,entry] of entries.entries()){
    const {x}=await extract(entry),id='legacy-'+entry.key;
    const tris=x.parts.reduce((sum,p)=>sum+atob(p.idx).length/6,0);
    need(Number.isSafeInteger(tris)&&tris>0,'geometry');
    const variant=typeof x.base==='string'&&x.base;
    const kind_of=variant?'alt':'gun';
    const fallback=t('legacy');
    models.push({id,name:x.name.slice(0,140),kind_of,tris,cat:typeof x.cat==='string'?x.cat.slice(0,100):fallback,
      base:variant?x.base.slice(0,100):'',variant:String(x.variant||x.name).slice(0,128),legacy:true});
    readers.set('guns/'+id+'.json',async()=>new Response((await extract(entry)).text,{status:200}));
    if(i%6===0||i+1===entries.length){
      progress(i+1,entries.length);await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  readers.set('data/catalog.json',new Blob([JSON.stringify({models})],{type:'application/json'}));
  return readers;
}

// Older option/collection packs are assignments of one JSON array. Validate
// every integer link. Ignore no suffix: extra statements reject the whole pack.
async function legacyPacks(files,progress,Local){
  const {need,t}=Local;
  const packs=[],models=[],out=new Map(),used=new Set();
  const names=['charm','charm','charm','drone','mount','sound','lower','misc'];
  async function unpack(encoded){
    need(typeof encoded==='string'&&encoded.length<8*1048576,'large');
    const buf=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const r=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const parts=[];let n=0;
    for(;;){
      const item=await r.read();if(item.done)break;
      n+=item.value.length;
      if(n>16*1048576){await r.cancel();throw Error(t('large'));}
      parts.push(item.value);
    }
    const doc=Revival.parseText(new TextDecoder('utf-8',{fatal:true}).decode(await new Blob(parts).arrayBuffer()));
    need(doc.parts?.length&&doc.parts.length<=128,'geometry');
    return doc;
  }
  async function addPack(f){
    need(f.size<=48*1048576,'large');
    const raw=(await f.text()).trim(),head=raw.match(/^window\.(opt|pack80)\s*=\s*/);
    need(head&&raw.endsWith(';')&&!used.has(head[1]),'catalog');used.add(head[1]);
    const list=Revival.parseText('{"pack":'+raw.slice(head[0].length,-1)+'}').pack;
    need(Array.isArray(list)&&list.length===4,'catalog');
    const [catalog,geo,images]=list;
    need([catalog,geo,images].every(x=>Array.isArray(x)&&x.length&&x.length<=4096),'catalog');
    const counts=new Map();
    for(const [i,row] of catalog.entries()){
      need(Array.isArray(row)&&row.length===5,'catalog');
      const [stem,kind,g,j,thumb]=row;
      need(typeof stem==='string'&&/^[a-z0-9_ -]{1,90}$/i.test(stem),'catalog');
      need(Number.isInteger(kind)&&kind>=0&&kind<8&&((kind>=4)===(head[1]==='opt')),'catalog');
      need(Number.isInteger(g)&&g>=0&&g<geo.length&&Number.isInteger(j)&&j>=0&&j<images.length,'catalog');
      need([images[j],thumb].every(x=>typeof x==='string'&&/^data:image\/(webp|png|jpeg);base64,/i.test(x)),'asset');
      const id='legacy-'+head[1]+'-'+stem.toLowerCase().replaceAll(' ','-'),path='guns/'+id+'.json';
      need(!out.has(path),'repeated');
      if(!counts.has(g)){
        const x=await unpack(geo[g]);
        const triangles=x.parts.reduce((n,p)=>n+atob(p.idx).length/6,0);
        need(Number.isSafeInteger(triangles)&&triangles>0,'geometry');
        counts.set(g,triangles);
      }
      out.set(path,async()=>new Response(JSON.stringify({...await unpack(geo[g]),d:images[j]}),{status:200}));
      models.push({id,name:stem.replaceAll('_',' '),kind_of:'att',kind:t(names[kind]),group:t(names[kind]),family:names[kind],
        tris:counts.get(g),legacy:true,preview:thumb});
      if(i%24===0)progress(i+1,catalog.length);
    }
  }
  need(files.length&&files.length<=6,'catalog');
  let gunFile;
  for(const f of files){
    if(/\.js$/i.test(f.name))packs.push(f);
    else if(/\.zip$/i.test(f.name)){
      const embedded=[];let guns=false;
      await Archive.zip(f,entry=>{
        if(/(^|\/)guns\/[^/]+\.js$/i.test(entry.name))guns=true;
        if(/(^|\/)(?:opt90|pack8090|gallery90)\.js$/i.test(entry.name))embedded.push(entry);
      });
      need(embedded.length<=3&&(guns||embedded.length),'catalog');
      for(const it of embedded)packs.push(new Blob([await Archive.readZip(f,it,48*1048576)]));
      if(guns){need(!gunFile,'catalog');gunFile=f;}
    }else throw Error(t('catalog'));
  }
  if(gunFile){
    const readers=await legacyModels(gunFile,progress,Local);
    models.push(...JSON.parse(await readers.get('data/catalog.json').text()).models);
    for(const [path,data] of readers)out.set(path,data);
  }
  for(const f of packs)await addPack(f);
  need(models.length>0,'catalog');
  out.set('data/catalog.json',new Blob([JSON.stringify({models})],{type:'application/json'}));
  return out;
}
