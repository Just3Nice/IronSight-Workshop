let desk104=null;
function install104(){
 const labels={
  new:['New tab','Новая вкладка','Nouvel onglet','Neuer Tab','새 탭'],
  copy:['Duplicate','Создать копию','Dupliquer','Duplizieren','복제'],
  rename:['Rename','Переименовать','Renommer','Umbenennen','이름 변경'],
  close:['Close','Закрыть','Fermer','Schließen','닫기'],
  compare:['Compare','Сравнить','Comparer','Vergleichen','비교'],
  save:['Save tabs','Сохранить вкладки','Enregistrer les onglets','Tabs speichern','탭 저장'],
  restore:['Restore tabs','Вернуть вкладки','Restaurer les onglets','Tabs wiederherstellen','탭 복원'],
  saved:['Tabs saved on this device','Вкладки сохранены на устройстве','Onglets enregistrés sur cet appareil','Tabs auf diesem Gerät gespeichert','이 기기에 탭을 저장했습니다'],
  error:['Could not complete this action','Не удалось выполнить действие','Échec de l’opération','Aktion fehlgeschlagen','작업을 완료하지 못했습니다'],
  discard:['Close and discard unsaved changes?','Закрыть и потерять несохранённые правки?','Fermer sans enregistrer les modifications ?','Ungespeicherte Änderungen verwerfen und schließen?','저장하지 않은 변경 사항을 버리고 닫을까요?'],
  wait:['Finish the current edit first','Сначала завершите редактирование','Terminez la modification en cours','Schließe zuerst die Bearbeitung ab','현재 편집을 먼저 마치세요'],
  replace:['Replace the saved set of tabs on this device?','Заменить сохранённый набор вкладок на этом устройстве?','Remplacer les onglets enregistrés sur cet appareil ?','Gespeicherte Tabs auf diesem Gerät ersetzen?','이 기기에 저장된 탭을 덮어쓸까요?'],
  hint:['Still previews · select two tabs','Снимки проектов · выберите две вкладки','Aperçus fixes · choisissez deux onglets','Standbilder · zwei Tabs auswählen','미리보기 이미지 · 탭 두 개를 선택하세요'],
  tabs:['Projects','Проекты','Projets','Projekte','프로젝트']
 };
 const t=k=>labels[k][lang60],bar=document.createElement('div'),strip=document.createElement('div'),actions=document.createElement('div');
 bar.id='desk104';bar.translate=false;strip.className='tabs104';strip.setAttribute('role','tablist');actions.className='actions104';
 bar.append(strip,actions);$('#spaces100').before(bar);
 const dialog=document.createElement('dialog');dialog.id='compare104';dialog.translate=false;document.body.append(dialog);
 const key='workspace104',docs=[],fresh=clone(captureProject());
 let serial=0,current,busy=false,checkpoint=false;
 class DocumentSession104{
  constructor(data,title){
   this.id=++serial;this.data=data;this.title=title;this.asset=data.active;
   this.assetId=data.models.find(m=>m.name===data.active)?.id;
   this.undo=[];this.redo=[];this.dirty=false;this.view=null;this.photo=''
  }
 }
 const make=(data,title='')=>new DocumentSession104(data,title);
 current=make(fresh);docs.push(current);current.data=null;
 const name=d=>d.title||d.asset;
 const preview=()=>{try{return viewer.capture(800,450)?.toDataURL('image/webp',.9)||''}catch{return ''}};
 const nodes=new Map(),buttons={};
 function refresh(){
  current.asset=gunName();current.assetId=WS.guns[state.gun].id;current.dirty=projectDirty;
  strip.ariaLabel=t('tabs');
  for(const d of docs){
   let b=nodes.get(d.id);
   if(!b){
    b=document.createElement('button');b.dataset.doc=d.id;b.setAttribute('role','tab');
    b.onclick=()=>run(()=>activate(d));
    b.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
     e.preventDefault();e.stopPropagation();
     const i=docs.indexOf(d),j=e.key==='Home'?0:e.key==='End'?docs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+docs.length)%docs.length;
     nodes.get(docs[j].id).focus()
    };
    strip.append(b);nodes.set(d.id,b)
   }
   const caption=(d.dirty?'● ':'')+d.id+' · '+name(d);
   if(b.textContent!==caption)b.textContent=caption;
   b.dataset.asset=d.assetId;b.title=name(d)+' · '+d.asset;b.setAttribute('aria-selected',String(current===d));b.tabIndex=current===d?0:-1
  }
  for(const [k,b] of Object.entries(buttons))b.textContent=(k==='new'?'+ ':'')+t(k);
  buttons.close.disabled=buttons.compare.disabled=docs.length===1;
  buttons.restore.hidden=!checkpoint
 }
 // Keep undo identities, detach rasters that already exist in the saved project.
 function suspendInk(map){
  const histories=new Map(),plans=[];
  for(const [name,s] of map){
   const undo=Array.isArray(s.undo)?s.undo:[];
   const redo=Array.isArray(s.redo)?s.redo:[];
   if(!undo.length&&!redo.length)continue;
   requireProject(Array.isArray(s.layers),"Некорректные слои поверхности при сохранении истории.");
   const refs=s.layers.slice(),bindings=[],seen=new Map();
   for(const [i,l] of refs.entries()){
    requireProject(l&&typeof l==="object","Некорректный слой поверхности.");
    for(const k of ["canvas","mask"]){
     if(!l[k])continue;
     for(const step of [...undo,...redo]){
      requireProject(step&&typeof step==="object","Некорректная запись истории кисти.");
      const stack=step.stack??[];
      requireProject(Array.isArray(stack),"Некорректный стек истории кисти.");
      for(const slot of stack){
       requireProject(slot&&typeof slot==="object"&&slot.data&&typeof slot.data==="object",
        "Повреждённый снимок истории кисти.");
       if(slot.data[k]===l[k]){
        let keys=seen.get(slot.data);
        if(!keys)seen.set(slot.data,keys=new Set());
        if(!keys.has(k)){keys.add(k);bindings.push([slot.data,k,i])}
       }
      }
     }
    }
    for(const key of Object.keys(l)){
     const descriptor=Object.getOwnPropertyDescriptor(l,key);
     requireProject(descriptor?.configurable!==false,"Нельзя безопасно освободить слой поверхности.");
    }
   }
   for(const [obj,k] of bindings){
    const descriptor=Object.getOwnPropertyDescriptor(obj,k);
    requireProject(descriptor
      ? descriptor.writable||typeof descriptor.set==="function"
      : Object.isExtensible(obj),"Нельзя безопасно отсоединить снимок истории кисти.");
   }
   plans.push({name,refs,bindings,undo:s.undo,redo:s.redo});
  }
  const journal=[];
  try{
   for(const plan of plans){
    for(const [obj,k] of plan.bindings){
     journal.push([obj,k,Object.getOwnPropertyDescriptor(obj,k)]);
     obj[k]=null;
    }
    for(const layer of plan.refs)for(const key of Object.keys(layer)){
     journal.push([layer,key,Object.getOwnPropertyDescriptor(layer,key)]);
     if(!delete layer[key])throw Error("Не удалось освободить снимок слоя.");
    }
    histories.set(plan.name,{refs:plan.refs,bindings:plan.bindings,undo:plan.undo,redo:plan.redo});
   }
  }catch(error){
   let rollbackError=null;
   for(let i=journal.length-1;i>=0;i--){
    const [obj,key,descriptor]=journal[i];
    try{
     if(descriptor)Object.defineProperty(obj,key,descriptor);
     else delete obj[key];
    }catch(e){rollbackError??=e}
   }
   if(rollbackError){
    const wrapped=new Error("Не удалось откатить освобождение памяти истории кисти.");
    wrapped.cause=error;wrapped.rollbackError=rollbackError;throw wrapped;
   }
   throw error;
  }
  return histories
 }
 function resumeInk(histories){
  for(const [name,h] of histories){
   const s=surfaces.get(name);requireProject(s&&s.layers.length===h.refs.length);
   for(const [obj,k,i] of h.bindings)obj[k]=s.layers[i][k];
   s.layers=s.layers.map((l,i)=>Object.assign(h.refs[i],l));
   s.undo=h.undo;s.redo=h.redo
  }
 }
 function retained(){
  const seen=new Set(),work=docs.filter(d=>d!==current).flatMap(d=>[d.undo,d.redo,d.ink,d.pics]);
  let bytes=0,rasters=0;
  while(work.length){
   const v=work.pop();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);
   if(v instanceof HTMLCanvasElement||v instanceof HTMLImageElement||typeof ImageData!=='undefined'&&v instanceof ImageData){
    bytes+=v.width*v.height*4;rasters++
   }else if(v instanceof Map)work.push(...v.values());
   else if(!ArrayBuffer.isView(v))for(const x of Object.values(v))work.push(x)
  }
  return {bytes,rasters}
 }
 function snap(){
  if(paint.on)stopPaint();
  if(bakeTimer){clearTimeout(bakeTimer);doBake()}
  return {data:clone(captureProject()),view:viewer.camera?.(),photo:preview(),undo:hist.slice(),redo:future.slice(),
   pics:new Map(PICS),ink:surfaces,dirty:projectDirty,asset:gunName(),assetId:WS.guns[state.gun].id,time:flowT}
 }
 async function load(d,activation=null){
  let committed104=false;
  try{
   requireProject(d.assetId&&d.data.models.some(g=>g.id===d.assetId&&g.name===d.data.active));
   if(!await openProject(clone(d.data),true,activation))throw Error(t('error'));
   committed104=true;
   if(d.ink){if(d.live)surfaces=d.ink;else resumeInk(d.ink);showSurface()}
   if(d.pics)for(const [id,pic] of d.pics)PICS.set(id,pic);
   hist.push(...d.undo);future.push(...d.redo);syncUndo();
   flowT=d.time||0;if(d.view)viewer.restoreCamera?.(d.view);else if(!WS.guns[state.gun].zone90&&!WS.guns[state.gun].id?.startsWith("game80-"))viewer.reset();
   projectDirty=d.dirty;requestBake(true);viewer.dirty()
  }catch(error){
   if(committed104||error?.committed104){
    let marked=error;
    if(!marked||(typeof marked!=="object"&&typeof marked!=="function")){
     marked=new Error(String(error));marked.cause=error
    }
    try{marked.committed104=true}catch{}
    try{if(marked.committed104!==true){
     const wrapped=new Error(String(error));wrapped.cause=error;wrapped.committed104=true;marked=wrapped
    }}catch{
     const wrapped=new Error(String(error));wrapped.cause=error;wrapped.committed104=true;marked=wrapped
    }
    throw marked
   }
   throw error
  }
 }
 async function activate(next,add=false,copy=false){
  if(next===current)return;
  const old=current,backup=snap(),oldState={...old},nextState={...next};
  const activation={},find=$('#gunFind').value,skin=$('#skinFind').value;
  let loaded104=false,suspended104=null;
  try{
   if(copy)Object.assign(next,{data:backup.data,assetId:backup.assetId,asset:backup.asset,view:backup.view,time:backup.time,dirty:true});
   await load(next,activation);
   loaded104=true;
   suspended104=suspendInk(backup.ink);
   backup.ink=suspended104;
   for(const id of Object.keys(backup.data.pictures))backup.pics.delete(id);
   Object.assign(old,backup);
   if(add)docs.push(next);
   current=next;
   Object.assign(next,{data:null,ink:null,pics:null,photo:'',undo:[],redo:[]});
   projectStatus.textContent=name(next)
  }catch(error){
   let rollbackError=null;
   if(loaded104||error?.committed104){
    try{
     activation.revertCatalog?.();
     await load(suspended104
      ? {...backup,ink:suspended104,live:false}
      : {...backup,live:true});
    }catch(e){rollbackError=e}
   }
   $('#gunFind').value=find;$('#skinFind').value=skin;
   Object.assign(old,oldState);
   Object.assign(next,nextState);
   current=old;
   if(add){
    const index=docs.indexOf(next);
    if(index>=0)docs.splice(index,1)
   }
   if(rollbackError){
    const fatal=new Error("Не удалось восстановить предыдущую вкладку после ошибки переключения.");
    fatal.cause=error;fatal.rollbackError=rollbackError;throw fatal
   }
   throw error
  }
 }
 async function run(fn,external=false){
  if(busy||undoBusy||stencilImage||(!external&&(!projectEnabled||$('main').inert))){projectStatus.textContent=t('wait');return false}
  busy=true;
  const panel=$('main'),proj=$('#projects'),prev=[panel.inert,proj.inert,projectEnabled];
  projectEnabled=false;panel.inert=proj.inert=bar.inert=true;
  clearTimeout(projectTimer);projectRevision++;
  let operationFailed=false;
  try{await fn();return true}
  catch(e){operationFailed=true;const message=e&&typeof e.message==='string'&&e.message?e.message:String(e??'Unknown error');projectStatus.textContent=t('error')+' · '+message;if(external)throw e&&(typeof e==='object'||typeof e==='function')?e:new Error(message);return false}
  finally{
   [panel.inert,proj.inert,projectEnabled]=prev;bar.inert=busy=false;refresh();
   nodes.get(current.id)?.scrollIntoView({block:'nearest',inline:'nearest'});
   if(projectEnabled&&projectDirty&&!operationFailed)markProject()
  }
 }
 function compare(){
  if(bakeTimer){clearTimeout(bakeTimer);doBake()}
  const shot=preview();dialog.replaceChildren();
  const label=document.createElement('strong'),grid=document.createElement('section'),close=document.createElement('button');
  label.textContent=t('hint');close.textContent=t('close');close.onclick=()=>dialog.close();
  for(const choice of [current,docs.find(x=>x!==current)]){
   const fig=document.createElement('figure'),sel=document.createElement('select'),img=new Image();
   for(const d of docs)sel.add(new Option(d.id+' · '+name(d),d.id));
   sel.value=String(choice.id);
   sel.onchange=()=>{const d=docs.find(x=>x.id===+sel.value);img.alt=name(d);img.src=d===current?shot:d.photo};
   sel.onchange();fig.append(sel,img);grid.append(fig)
  }
  dialog.append(label,grid,close);dialog.showModal()
 }
 async function save(){
  if((checkpoint||await draftStore(null,key,true))&&!confirm(t('replace')))return;
  const live=snap();
  const records=docs.map(d=>{
   const s=d===current?live:d;
   return {assetId:s.assetId,title:d.title,view:s.view,photo:s.photo,data:s.data,time:s.time}
  });
  await draftStore({records,active:docs.indexOf(current)},key);
  checkpoint=true;projectDirty=false;for(const d of docs)d.dirty=false;
  projectStatus.textContent=t('saved')
 }
 async function restore(){
  const pack=await draftStore(null,key);
  requireProject(Array.isArray(pack?.records)&&Number.isInteger(pack.active)&&pack.records[pack.active]);
  const incoming=[];
  for(const item of pack.records){
   requireProject(item.data.models.some(g=>g.id===item.assetId&&g.name===item.data.active));
   requireProject(item.data.format==='Workshop'&&[1,2,3,4,5,6].includes(item.data.version)&&item.data.design&&item.data.patterns?.length===2);
   requireProject(typeof item.title==='string'&&typeof item.photo==='string'&&(!item.photo||/^data:image\/(png|webp|jpeg);base64,/.test(item.photo)));
   requireProject(!item.view||['yaw','pitch','zoom'].every(k=>Number.isFinite(item.view[k])));
   validateProjectLimits104(item.data);
   incoming.push({...make(item.data,item.title),photo:item.photo,view:item.view,time:item.time})
  }
  const chosen=incoming[pack.active];
  await activate(chosen);docs.push(...incoming)
 }
 const handlers={
  new:()=>activate(make(fresh),true),
  copy:()=>activate(make(fresh,current.title),true,true),
  rename:()=>{const value=prompt(t('rename'),name(current));if(value!==null){current.title=value.trim().slice(0,56);projectDirty=true}},
  compare,save,restore,
  close:async()=>{
   if(docs.length<2||projectDirty&&!confirm(t('discard')))return;
   const d=current,i=docs.indexOf(d);
   await activate(docs[i+1]||docs[i-1]);
   docs.splice(i,1);nodes.get(d.id).remove();nodes.delete(d.id)
  }
 };
 for(const [k,fn] of Object.entries(handlers)){
  const b=document.createElement('button');b.dataset.act=k;b.onclick=()=>run(fn);actions.append(b);buttons[k]=b
 }
 desk104={refresh,retained,pending:()=>docs.some(d=>d!==current&&d.dirty),
  importData:(data,title)=>run(()=>activate(make(data,title),true),true)};
 $('#language60').addEventListener('change',()=>{refresh();if(paint.on)renderInk()});refresh();
 draftStore(null,key,true).then(v=>{if(v){checkpoint=true;refresh()}}).catch(()=>{})
}
