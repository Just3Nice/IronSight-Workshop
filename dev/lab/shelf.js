// Local, opt-in project copies. Only user actions create or delete records.
// Metadata and data are separate so listing many projects does not decode them.
function projectShelf({kind,t,save,project,need,safeName},adapter){
  let connection=null,running=false,all=[],chosen=new Set(),message='';
  const ext='.'+kind+'.json';
  function db(){
    if(connection)return Promise.resolve(connection);
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('RevivalLab-'+kind+'-v1',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('meta',{keyPath:'key'});
        req.result.createObjectStore('content');
      };
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(Error(t('storeError')));
      req.onsuccess=()=>{
        connection=req.result;
        connection.onversionchange=()=>{connection?.close();connection=null;};
        resolve(connection);
      };
    });
  }
  async function transaction(fn,writing=false){
    const base=await db();
    return new Promise((resolve,reject)=>{
      const tx=base.transaction(['meta','content'],writing?'readwrite':'readonly');
      let request;
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error||Error(t('storeError')));
      try{request=fn(tx.objectStore('meta'),tx.objectStore('content'));}
      catch(e){tx.abort();reject(e);}
    });
  }
  const blobOf=key=>transaction((_,data)=>data.get(key));
  function add(parent,tag,text='',id=''){
    const e=document.createElement(tag);
    if(id)e.id='shelf-'+id;
    e.textContent=text;parent.append(e);return e;
  }
  function action(parent,label,id,fn){
    const b=add(parent,'button',t(label),id);b.type='button';b.onclick=fn;return b;
  }
  add(document.head,'style',[
    '#shelf-dialog{background:#121e2c;color:#e4f1fb;max-width:min(815px,96vw);width:815px;padding:0;border-radius:14px;border:1px solid #40576b;max-height:93vh;overflow:auto}',
    '#shelf-dialog::backdrop{background:#040913ba}',
    '#shelf-wrap{display:grid;gap:14px;padding:clamp(14px,2.3vw,24px)}',
    '#shelf-head,#shelf-row,#shelf-tools,#shelf-footer,.shelf-ops{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '#shelf-head h2{margin:0;font:650 22px/1.4 system-ui;color:#eff6fe}',
    '#shelf-head small,#shelf-wrap p,#shelf-dialog .shelf-meta{margin:0;color:#b2c5d7;font:13px/1.5 system-ui}',
    '#shelf-dialog button{padding:7px 11px;min-height:32px;font:13px/1.3 system-ui;white-space:normal;height:auto;justify-content:center}',
    '#shelf-close{margin-left:auto}#shelf-dialog #shelf-add{background:#86e1cc;color:#0e2425;border-color:#86e1cc;font-weight:650}',
    '#shelf-dialog input:not([type=checkbox]){display:block;flex:1;min-width:min(205px,100%);width:auto;height:35px;border:1px solid #3a4f68;border-radius:6px;padding:5px 10px;background:#0b1521;color:#f1f7fb}',
    '#shelf-dialog #shelf-input{display:none!important}#shelf-dialog input[type=checkbox]{accent-color:#78e9d2}',
    '#shelf-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(209px,100%),1fr));max-height:48vh;overflow:auto;align-content:start;padding:1px 4px 2px 0}',
    '#shelf-grid article{display:flex;flex-direction:column;gap:8px;margin:0;min-width:0;padding:11px;border-radius:9px;border:1px solid #354960;background:#1c2b3d}',
    '#shelf-grid article:has(input:checked){border-color:#8ff2d2;background:#1b363e}',
    '#shelf-grid label{display:flex;align-items:center;gap:8px;line-height:1.45;font-weight:650;overflow-wrap:anywhere;min-height:26px;cursor:pointer;white-space:normal}',
    '#shelf-grid img{width:100%;aspect-ratio:16/9;object-fit:contain;display:block;background:#0e151e;border-radius:6px}',
    '#shelf-wrap .shelf-ops{margin-top:auto}#shelf-grid button{flex:1 1 auto}#shelf-grid .shelf-remove{color:#ffc4ac}',
    '#shelf-result{font:13px/1.5 system-ui;color:#a1e5d7;flex:1;min-width:150px;overflow-wrap:anywhere}',
    '#shelf-dialog [hidden]{display:none!important}#shelf-toggle{color:#a1e5d7;white-space:nowrap}'
  ].join('\n'));
  const dlg=add(document.body,'dialog','','dialog'),wrap=add(dlg,'div','','wrap'),head=add(wrap,'div','','head');
  dlg.setAttribute('aria-labelledby','shelf-title');
  add(head,'h2',t('shelf'),'title');
  const count=add(head,'small');
  const close=action(head,'exit','close',()=>dlg.close());
  add(wrap,'p',t('storeNote'));
  const bar=add(wrap,'div','','row'),name=add(bar,'input','','name');
  name.maxLength=110;name.placeholder=t('copyName');name.setAttribute('aria-label',t('copyName'));
  const capture=action(bar,'newCopy','add',()=>run(storeCurrent));
  const tools=add(wrap,'div','','tools'),filter=add(tools,'input','','filter');
  filter.type='search';filter.placeholder=t('search');filter.setAttribute('aria-label',t('search'));
  const picker=add(tools,'input','','input');picker.type='file';picker.accept='.json,.zip';picker.multiple=true;
  const imp=action(tools,'bring','bring',()=>picker.click());
  const grid=add(wrap,'div','','grid'),footer=add(wrap,'div','','footer');
  const notice=add(footer,'div','','result');notice.setAttribute('role','status');
  const more=action(footer,'more','more',()=>{shown+=24;draw();});
  const backup=action(footer,'backup','backup',()=>run(exportSelected));
  let shown=24;
  const launch=action(document.getElementById('menu'),'shelf','toggle',()=>{
    if(dlg.open||running)return;
    shown=24;filter.value='';name.value=adapter.name()||'';chosen.clear();
    dlg.showModal();run(async()=>{});
  });
  const after=document.querySelector('#menu .menubar');
  if(after)after.after(launch);
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  dlg.addEventListener('cancel',e=>{if(running)e.preventDefault();});
  filter.oninput=()=>{shown=24;draw();};
  picker.onchange=()=>{
    const selected=Array.from(picker.files);picker.value='';
    if(selected.length)run(()=>restoreFiles(selected));
  };
  const kb=n=>!n?'0 KiB':n>=1048576?(n/1048576).toFixed(1)+' MiB':Math.max(1,Math.round(n/1024))+' KiB';
  const view=()=>all.filter(e=>e.title.toLocaleLowerCase().includes(filter.value.trim().toLocaleLowerCase()));
  function buttons(){
    count.textContent=all.length+' · '+kb(all.reduce((a,b)=>a+b.bytes,0));
    notice.textContent=message||(chosen.size?t('chosen')+' · '+chosen.size:'');
    capture.disabled=running||!adapter.ready();imp.disabled=running;close.disabled=running;
    backup.disabled=running||!chosen.size;more.disabled=running;filter.disabled=running;name.disabled=running;
    grid.inert=running;
  }
  function draw(){
    grid.replaceChildren();const filtered=view();more.hidden=filtered.length<=shown;
    for(const m of filtered.slice(0,shown)){
      const card=add(grid,'article');
      const title=add(card,'label'),c=add(title,'input');c.type='checkbox';c.checked=chosen.has(m.key);
      c.onchange=()=>{if(c.checked)chosen.add(m.key);else chosen.delete(m.key);message='';buttons();};
      title.append(document.createTextNode(m.title));
      if(m.poster&&m.poster.startsWith('data:image/jpeg;base64,')){
        const pic=add(card,'img');pic.alt='';pic.src=m.poster;
      }
      const meta=add(card,'div',new Date(m.time).toLocaleString()+' · '+kb(m.bytes));
      meta.className='shelf-meta';
      const actions=add(card,'div');actions.className='shelf-ops';
      action(actions,'restore','',()=>run(()=>restore(m)));
      action(actions,'getFile','',()=>run(()=>exportOne(m)));
      const remove=action(actions,'remove','',()=>{
        if(!running&&confirm(t('reallyDelete')+'\n'+m.title))run(async()=>{
          await transaction((a,b)=>{a.delete(m.key);b.delete(m.key);},true);
          chosen.delete(m.key);message=t('removed');
        });
      });
      remove.className='shelf-remove';
    }
    if(!filtered.length)add(grid,'p',all.length?t('nothingFound'):t('emptyShelf'));
    buttons();
  }
  async function run(action){
    if(running)return;
    running=true;message='…';buttons();
    try{
      message='';await action();
      if(dlg.open){
        all=(await transaction(a=>a.getAll())).sort((a,b)=>b.time-a.time);
        chosen=new Set([...chosen].filter(k=>all.some(item=>item.key===k)));
      }
    }catch(e){
      message=e instanceof DOMException?t('storeError'):String(e.message||t('failed'));
    }finally{running=false;if(dlg.open)draw();}
  }
  async function keep(title,blob,poster=null){
    need(blob&&blob.size>0&&blob.size<=(kind==='map'?192:300)*1048576,'large');
    const meta={title:String(title||'Project').slice(0,110),time:Date.now(),key:crypto.randomUUID(),bytes:blob.size,poster};
    await transaction((a,b)=>{a.add(meta);b.add(blob,meta.key);},true);
  }
  async function storeCurrent(){
    need(adapter.ready(),'busy');
    const text=adapter.snapshot(),title=name.value.trim()||adapter.name();
    let poster=null;
    try{poster=adapter.thumbnail();}catch{}
    await keep(title,new Blob([text],{type:'application/json'}),poster);
    message=t('kept');filter.value='';shown=24;
  }
  async function restore(m){
    const blob=await blobOf(m.key);
    need(blob,'bad');
    if(!adapter.proceed())return;
    dlg.close();
    const file=new File([blob],safeName(m.title)+ext);
    await adapter.open(file);
  }
  const send=async(filename,blob)=>{
    const complete=await save(filename,blob,notice=>message=notice);
    if(complete)message='✓ '+filename;
  };
  async function exportOne(m){
    const blob=await blobOf(m.key);need(blob,'bad');await send(safeName(m.title)+ext,blob);
  }
  async function exportSelected(){
    const rows=all.filter(x=>chosen.has(x.key));
    need(rows.length>0);need(rows.reduce((n,v)=>n+v.bytes,0)<=256*1048576,'batch');
    const data=Object.create(null);
    for(const [i,m] of rows.entries()){
      const blob=await blobOf(m.key);need(blob,'bad');
      const prefix=String(i+1).padStart(4,'0')+'/';
      data[prefix+safeName(m.title)+ext]=[new Uint8Array(await blob.arrayBuffer()),{level:0}];
    }
    const zip=fflate.zipSync(data);
    await send(kind==='map'?'Maps.zip':'Skins.zip',new Blob([zip],{type:'application/zip'}));
  }
  async function restoreFiles(files){
    let n=0,failed=0;
    const load=async f=>{
      try{
        const doc=await project(f,kind);
        need(doc&&doc.format==='ironsight-'+kind&&doc.version===1);
        if(kind==='skin')need(doc.model&&Array.isArray(doc.slots)&&doc.slots.length);
        else need(Array.isArray(doc.objects));
        await keep(f.name.split('/').at(-1).replace(/\.(?:skin|map)\.json$/i,'').replace(/\.json$/i,''),f);
        n++;
      }catch(e){if(e?.name==='QuotaExceededError')throw e;failed++;}
    };
    for(const file of files){
      if(!/\.zip$/i.test(file.name)){await load(file);continue;}
      try{
        const items=[];
        await Archive.zip(file,x=>{if(Archive.safe(x.name)&&x.name.toLowerCase().endsWith(ext)&&!/(^|\/)(__MACOSX\/|\._)/i.test(x.name))items.push(x);});
        if(!items.length)throw Error(t('bad'));
        need(items.reduce((a,b)=>a+b.size,0)<=256*1048576,'batch');
        for(const item of items){
          const bytes=await Archive.readZip(file,item,256*1048576);
          await load(new File([bytes],item.name,{type:'application/json'}));
        }
      }catch(e){if(e?.name==='QuotaExceededError')throw e;failed++;}
    }
    filter.value='';shown=24;message=t('brought')+' '+n+' · '+t('skipped')+' '+failed;
  }
}
