(() => {
"use strict";
window.installIronSightAssetLibrary92 = function(api) {
  if (window.__ironSightAssetLibrary92) return;
  window.__ironSightAssetLibrary92 = true;
  const style = document.createElement("style");
  style.textContent = "#assetLibraryOpen92{border-color:#b9782c;color:#ffc06c}" +
    "#assetLibraryDialog92{width:min(1040px,96vw);max-height:88vh;padding:0;border:1px solid #46515f;border-radius:14px;background:#121820;color:#e7edf5}" +
    "#assetLibraryDialog92::backdrop{background:#05080dcc}#assetLibraryDialog92 .alHead{display:flex;gap:10px;align-items:center;padding:14px;border-bottom:1px solid #303a46}" +
    "#assetLibraryDialog92 .alHead h2{margin:0;font:700 18px system-ui}#assetLibraryDialog92 .alHead button{margin-left:auto}" +
    "#assetLibraryDialog92 .alTools{display:grid;grid-template-columns:1fr 180px 150px auto;gap:8px;padding:12px 14px}" +
    "#assetLibraryDialog92 input,#assetLibraryDialog92 select,#assetLibraryDialog92 button{font:inherit;color:inherit;background:#202a35;border:1px solid #46515f;border-radius:8px;padding:8px;min-width:0}" +
    "#assetLibraryDialog92 input,#assetLibraryDialog92 select{background:#0c1117}#assetLibraryDialog92 button{cursor:pointer}" +
    "#assetLibraryDialog92 button:disabled{opacity:.5;cursor:wait}#assetLibraryDialog92 .alGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:9px;padding:12px 14px;overflow:auto;max-height:62vh}" +
    "#assetLibraryDialog92 .alCard{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid #303b48;border-radius:9px;background:#18212b}" +
    "#assetLibraryDialog92 .alCard strong{font-size:13px;overflow-wrap:anywhere}#assetLibraryDialog92 .alCard small{font-size:11px;color:#9eacbb}" +
    "#assetLibraryDialog92 .alTag{font-size:10px;border-radius:20px;padding:3px 7px;background:#293746;color:#dce7f1;margin-right:4px}" +
    "#assetLibraryDialog92 .alLoad{margin-top:auto;background:#80511e;border-color:#a46e2e;font-weight:650}#assetLibraryDialog92 .alFoot{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-top:1px solid #303a46;color:#9eabb9;font-size:12px}" +
    "#assetLibraryDialog92 .alEmpty{grid-column:1/-1;padding:26px;text-align:center;color:#9eabb9}@media(max-width:650px){#assetLibraryDialog92 .alTools{grid-template-columns:1fr 1fr}#assetLibraryDialog92 .alTools input{grid-column:1/-1}}";
  style.textContent += "#assetLibraryDialog92 .alPreview{position:relative;display:grid;place-items:center;aspect-ratio:16/9;overflow:hidden;border:1px solid #344252;border-radius:8px;background:radial-gradient(ellipse at 50% 40%,#283442 0%,#151d26 58%,#0d1218 100%)}" +
    "#assetLibraryDialog92 .alPreview img{width:100%;height:100%;object-fit:contain;display:block}" +
    "#assetLibraryDialog92 .alPreviewHint{position:absolute;inset:0;display:grid;place-items:center;padding:8px;color:#91a0b0;font:600 10px system-ui;text-align:center;text-transform:uppercase;background:#18222dbb}" +
    "#assetLibraryDialog92 .alPreview[data-state=ready] .alPreviewHint{display:none}" +
    "#assetLibraryDialog92 .alPreviewTag{position:absolute;left:7px;top:7px;padding:3px 6px;border:1px solid #48596b;border-radius:5px;background:#111923d9;color:#cbd7e3;font:700 9px system-ui}";
  document.head.append(style);

  const open = document.createElement("button");
  open.id="assetLibraryOpen92"; open.type="button"; open.className="btn small"; open.textContent="Asset Library";
  const anchor=document.querySelector("#gunFind");
  if(anchor && anchor.parentElement) anchor.insertAdjacentElement("afterend",open);
  else document.querySelector("#guns")?.append(open);

  const dialog=document.createElement("dialog"); dialog.id="assetLibraryDialog92";
  const head=document.createElement("div"); head.className="alHead";
  const h=document.createElement("h2"); h.textContent="Asset Library";
  const close=document.createElement("button"); close.type="button"; close.textContent="×"; close.setAttribute("aria-label","Close"); close.onclick=()=>{void closeAfterPreviews();};
  head.append(h,close);
  const tools=document.createElement("div"); tools.className="alTools";
  const search=document.createElement("input"); search.type="search"; search.placeholder="Search weapon, skin or ID…";
  const category=document.createElement("select"), kind=document.createElement("select");
  [["all","All assets"],["base_model","Base models"],["variant","Skins / variants"]].forEach(x=>{const o=document.createElement("option");o.value=x[0];o.textContent=x[1];kind.append(o);});
  const reload=document.createElement("button"); reload.type="button"; reload.textContent="Reload";
  tools.append(search,category,kind,reload);
  const grid=document.createElement("div"); grid.className="alGrid";
  const foot=document.createElement("div"); foot.className="alFoot";
  const status=document.createElement("span"); status.setAttribute("role","status"); status.setAttribute("aria-live","polite"); status.textContent="Catalog not loaded.";
  const count=document.createElement("span"); foot.append(status,count);
  dialog.append(head,tools,grid,foot); document.body.append(dialog);

  let index=null, records=[], meta=new Map();
  let previewQueue=Promise.resolve(), previewsPaused=true, previewEpoch=0, busy=false;
  const previewCache=new Map(), previewJobs=new Map();
  const previewObserver=typeof IntersectionObserver==="function"
    ? new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(!entry.isIntersecting) continue;
          previewObserver.unobserve(entry.target);
          requestPreview(entry.target);
        }
      },{root:grid,rootMargin:"220px 0px"})
    : null;
  function invalidatePreviews(){
    previewEpoch++;previewJobs.clear();
    if(previewObserver)previewObserver.disconnect();
  }
  function pausePreviews(){previewsPaused=true;invalidatePreviews();}
  async function closeAfterPreviews(){
    if(busy||!dialog.open)return;
    busy=true;close.disabled=true;pausePreviews();
    status.textContent="Finishing active 3D preview…";
    try{await previewQueue.catch(()=>null);dialog.close();}
    finally{busy=false;close.disabled=false;}
  }
  dialog.addEventListener("cancel",event=>{event.preventDefault();void closeAfterPreviews();});
  dialog.addEventListener("close",()=>{if(!dialog.open)pausePreviews();});
  function option(v,t){const o=document.createElement("option");o.value=v;o.textContent=t;return o;}
  function requestPreview(frame){
    const id=frame.dataset.assetId,image=frame.querySelector("img"),hint=frame.querySelector(".alPreviewHint");
    if(!id||!image||!dialog.open||previewsPaused||!frame.isConnected||frame.dataset.previewRequested==="true")return;
    const epoch=previewEpoch, current=()=>epoch===previewEpoch&&!previewsPaused&&dialog.open&&frame.isConnected;
    frame.dataset.previewRequested="true";
    if(previewCache.has(id)){image.src=previewCache.get(id);frame.dataset.state="ready";return;}
    const existing=previewJobs.get(id);
    if(existing){existing.then(data=>{if(data&&current()){image.src=data;frame.dataset.state="ready";}else if(current()){frame.dataset.state="unavailable";if(hint)hint.textContent="3D preview unavailable";}}).catch(()=>{if(current()){frame.dataset.state="unavailable";if(hint)hint.textContent="3D preview unavailable";}});return;}
    frame.dataset.state="loading";if(hint)hint.textContent="Preparing 3D preview…";
    const job=previewQueue.catch(()=>null).then(async()=>{
      if(!current()||typeof api.captureAssetPreview!=="function")return null;
      const data=await api.captureAssetPreview(id,420,236);
      if(current()&&typeof data==="string"&&data.startsWith("data:image/")){previewCache.set(id,data);return data;}
      return null;
    });
    previewJobs.set(id,job);previewQueue=job.catch(()=>null);
    job.then(data=>{if(data&&current()){image.src=data;frame.dataset.state="ready";}else if(current()){frame.dataset.state="unavailable";if(hint)hint.textContent="3D preview unavailable";}})
      .catch(()=>{if(current()){frame.dataset.state="unavailable";if(hint)hint.textContent="3D preview unavailable";}})
      .finally(()=>{if(previewJobs.get(id)===job)previewJobs.delete(id);});
  }
  function scanVisiblePreviews(){
    if(previewObserver||previewsPaused||!dialog.open)return;
    const bounds=grid.getBoundingClientRect();
    grid.querySelectorAll(".alPreview").forEach(frame=>{
      if(frame.dataset.previewRequested==="true")return;
      const rect=frame.getBoundingClientRect();
      if(rect.bottom>=bounds.top-220&&rect.top<=bounds.bottom+220)requestPreview(frame);
    });
  }
  function watchPreview(frame){
    if(previewCache.has(frame.dataset.assetId)){frame.querySelector("img").src=previewCache.get(frame.dataset.assetId);frame.dataset.state="ready";}
    else if(previewObserver)previewObserver.observe(frame);
    else requestAnimationFrame(scanVisiblePreviews);
  }
  function register(data){
    if(!data || !Array.isArray(data.guns) || !Array.isArray(data.variants)) throw new Error("guns/index.json must contain guns[] and variants[].");
    const ws=api.WS;
    const definitions=Array.isArray(api.catalogDefinitions)?api.catalogDefinitions:[];
    const definitionsById=new Map(definitions.filter(x=>x&&x.id).map(x=>[x.id,x]));
    data.guns.forEach(x=>{
      if(!x || !x.id || !x.name) return;
      const definition=definitionsById.get(x.id);
      const g=ws.guns.find(y=>y.id===x.id) ||
        ws.guns.find(y=>y.name===x.name && !y.variantOf) ||
        (definition?ws.guns.find(y=>y.name===definition.name && !y.variantOf):null);
      if(g){
        if(!g.id)g.id=x.id;
        if(!g.cat || g.cat==="Other")g.cat=x.cat||definition?.cat||"Other";
      }else ws.guns.push({id:x.id,name:x.name,sourceName:x.name,cat:x.cat||definition?.cat||"Other",lazy:true});
    });
    data.variants.forEach(x=>{
      if(!x || !x.id || !x.name || ws.guns.some(y=>y.id===x.id)) return;
      const definition=definitionsById.get(x.base_id);
      let base=ws.guns.find(y=>y.id===x.base_id && !y.variantOf);
      if(!base && definition){
        base=ws.guns.find(y=>y.name===definition.name && !y.variantOf);
        // Built-in models such as M4 ACC-M are shipped inline without an id.
        // Attach the authoritative GUN_INDEX id so their skins stay linked.
        if(base && !base.id)base.id=x.base_id;
      }
      const baseName=base?.name||definition?.name||x.base||null;
      ws.guns.push({id:x.id,name:x.name,sourceName:x.name,cat:x.cat||base?.cat||definition?.cat||"Other",
        lazy:true,variantOf:baseName,variantName:x.variant||x.name,menuName:x.name,workshopSkin:true,maskless:x.maskless===true});
    });
    api.fillGunMenu(document.querySelector("#gunMenu"));
    api.syncGunMenu(api.getCurrentGunIndex());
  }
  function render(){
    if(!index) return;
    const q=search.value.trim().toLocaleLowerCase(), cat=category.value, filter=kind.value;
    const rows=records.filter(r=>(!cat || r.category===cat) && (filter==="all" || r.type===filter) &&
      (!q || [r.name,r.id,r.category,r.baseId,r.variant].join(" ").toLocaleLowerCase().includes(q)));
    invalidatePreviews();
    grid.replaceChildren();
    if(!rows.length){const e=document.createElement("div");e.className="alEmpty";e.textContent="No assets match these filters.";grid.append(e);}
    rows.forEach(r=>{
      const card=document.createElement("article");card.className="alCard";
      const preview=document.createElement("div");preview.className="alPreview";preview.dataset.assetId=r.id;preview.dataset.state="idle";
      const previewImage=document.createElement("img");previewImage.alt=r.name+" 3D preview";previewImage.decoding="async";
      const previewHint=document.createElement("span");previewHint.className="alPreviewHint";previewHint.textContent=r.type==="variant"?"3D skin preview":"3D model preview";
      const previewTag=document.createElement("span");previewTag.className="alPreviewTag";previewTag.textContent=r.type==="variant"?"SKIN VIEW":"MODEL VIEW";
      preview.append(previewImage,previewHint,previewTag);
      const badge=document.createElement("span");badge.className="alTag";badge.textContent=r.type==="variant"?"SKIN":"MODEL";
      const name=document.createElement("strong");name.textContent=r.name;
      const detail=document.createElement("small");detail.textContent=r.type==="variant"?"Variant of "+(r.baseId||"unknown base"):r.category;
      const tags=document.createElement("div"),tag=document.createElement("span");tag.className="alTag";tag.textContent=r.category;tags.append(tag);
      const m=meta.get(r.id);if(m){const t=document.createElement("span");t.className="alTag";t.textContent=(m.parts||0)+" part(s)";tags.append(t);const t2=document.createElement("span");t2.className="alTag";t2.textContent=(m.vertices||0)+" vertices";tags.append(t2);}
      const load=document.createElement("button");load.type="button";load.className="alLoad";load.textContent="Load in editor";
      load.onclick=async()=>{
        if(busy||!dialog.open)return;
        busy=true;load.disabled=true;close.disabled=true;pausePreviews();
        status.textContent="Loading "+r.name+"…";
        try{
          await previewQueue.catch(()=>null);
          const ok=await api.selectGunById(r.id);
          if(!ok)throw new Error("Could not load "+r.name+". Check its guns JSON and geo files.");
          status.textContent="Loaded "+r.name+".";dialog.close();
        }catch(e){status.textContent=e && e.message ? e.message : String(e);}
        finally{
          busy=false;load.disabled=false;close.disabled=false;
          if(dialog.open&&index){previewsPaused=false;render();}
        }
      };
      card.append(preview,badge,name,detail,tags,load);grid.append(card);
      watchPreview(preview);
    });
    count.textContent=rows.length+" / "+records.length+" assets";
    if(!previewObserver)requestAnimationFrame(scanVisiblePreviews);
  }
  async function loadCatalog(){
    reload.disabled=true;status.textContent="Loading catalog…";
    try{
      if(location.protocol==="file:")throw new Error("Use tools/prepare_asset_library.bat. The browser blocks fetch() from file://.");
      const response=await fetch("./guns/index.json",{cache:"no-cache"});if(!response.ok)throw new Error("guns/index.json: HTTP "+response.status);
      index=await response.json();
      const mr=await fetch("./asset-library/weapon-manifest.json",{cache:"no-cache"}).catch(()=>null);
      if(mr && mr.ok){const m=await mr.json();(m.assets||[]).forEach(x=>meta.set(x.id,x));}
      register(index);
      records=(index.guns||[]).map(x=>({id:x.id,name:x.name,category:x.cat||"Other",type:"base_model"}))
        .concat((index.variants||[]).map(x=>({id:x.id,name:x.name,category:x.cat||"Other",type:"variant",baseId:x.base_id,variant:x.variant})));
      const keep=category.value;category.replaceChildren(option("","All categories"));
      [...new Set(records.map(x=>x.category))].sort().forEach(x=>category.append(option(x,x)));
      if(records.some(x=>x.category===keep))category.value=keep;
      render();status.textContent="Ready: "+index.guns.length+" base models, "+index.variants.length+" skins.";
    }catch(e){status.textContent=e && e.message ? e.message : String(e);grid.replaceChildren();}
    finally{reload.disabled=false;}
  }
  open.onclick=()=>{if(busy||dialog.open)return;previewsPaused=false;dialog.showModal();if(!index)loadCatalog();else render();search.focus();};
  reload.onclick=loadCatalog;search.oninput=render;category.onchange=render;kind.onchange=render;
  grid.addEventListener("scroll",scanVisiblePreviews,{passive:true});
};
})();