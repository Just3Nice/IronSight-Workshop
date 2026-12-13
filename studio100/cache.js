// A saved package and its metadata change in the same transaction. Storage is opt-in.
function resourceDB100(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('WorkshopResources100',1);
  r.onupgradeneeded=()=>{for(const k of ['packages','info'])r.result.createObjectStore(k)};
  r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
 })
}
async function resource100(key,op,value){
 const db=await resourceDB100();
 try{
  return await new Promise((resolve,reject)=>{
   const write=op==='put'||op==='delete';
   const tx=db.transaction(['packages','info'],write?'readwrite':'readonly');
   const data=tx.objectStore('packages'),info=tx.objectStore('info');
   let req;
   tx.oncomplete=()=>resolve(req?.result);
   tx.onabort=()=>reject(tx.error||Error('storage'));
   try{
    if(op==='put'){
     data.put(value.files.map(file=>({name:file.name,blob:file.slice(0,file.size,file.type)})),key);
     info.put({name:value.name,size:value.size,count:value.files.length},key)
    }else if(op==='delete'){data.delete(key);info.delete(key)}
    else req=(op==='info'?info:data).get(key)
   }catch(e){tx.abort();reject(e)}
  })
 }finally{db.close()}
}
function installCache100({key,host,open,inputs,read}){
 const root=document.createElement('details');root.className='resource100';root.translate=false;
 root.innerHTML='<summary><span data-w100="store"></span><small></small></summary><div><button data-w100="keep" class="btn small"></button><button data-w100="restore" class="btn small"></button><button data-w100="forget" class="btn small"></button></div><p data-w100="device"></p><output role="status"></output>';
 host.append(root);
 const [save,restore,del]=root.querySelectorAll('button'),status=root.querySelector('output'),note=root.querySelector('small');
 let info,source,busy=false,auto=true,message='';
 const size=x=>(x/1048576).toFixed(1)+' MiB';
 function render(){
  labels100(root);note.textContent=busy?' …':info?' · '+info.name+' · '+size(info.size):' · '+t100('empty');
  save.disabled=busy||!source;restore.disabled=del.disabled=busy||!info;
  if(source)save.textContent=t100('keep')+' · '+size(source.size);
  status.textContent=message?t100(message):''
 }
 function attach(files,name){
  auto=false;message='';source=files.length?{files,name,size:files.reduce((n,f)=>n+f.size,0)}:null;render()
 }
 const init=resource100(key,'info').then(x=>{info=x;render()}).catch(()=>{message='unavailable';render()});
 async function run(fn){
  if(busy||inputs.some(n=>n.disabled))return;
  busy=true;message='';
  const old=inputs.map(n=>n.disabled);inputs.forEach(n=>n.disabled=true);render();
  try{await fn()}catch(e){message=e.name==='QuotaExceededError'?'quota':'unavailable';root.open=true}
  finally{busy=false;inputs.forEach((n,i)=>n.disabled=old[i]);render()}
 }
 save.onclick=()=>run(async()=>{
  const data=source;if(!data)return;
  const estimate=await navigator.storage?.estimate?.().catch(()=>null);
  if(estimate?.quota&&estimate.quota-(estimate.usage||0)<data.size){message='quota';return}
  await resource100(key,'put',data);info=await resource100(key,'info');message='saved';auto=false
 });
 restore.onclick=()=>run(async()=>{
  const records=await resource100(key,'get');
  if(!records?.length||!info||records.length!==info.count||records.some(r=>!(r.blob instanceof Blob)||typeof r.name!=='string'))throw Error('storage');
  const files=records.map(r=>new File([r.blob],r.name,{type:r.blob.type}));
  await read(files);source=null;auto=false;message='active'
 });
 del.onclick=()=>{if(info&&confirm(t100('remove')))run(async()=>{await resource100(key,'delete');info=null;auto=false})};
 open.addEventListener('click',async()=>{await init;if(info&&auto&&!busy&&!inputs.some(n=>n.disabled)){auto=false;restore.click()}});
 $('#language60').addEventListener('change',render);
 render();return {attach}
}
