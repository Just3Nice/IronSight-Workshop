# STAB-010: stage model and pattern resources before committing the live selection.
# Only initial no-WebGL startup is an intentional 2D-only fallback.
change('  if (!gl) { $("#noGL").hidden = false;',
       '  api.fallbackSetGun104=noop.setGun;\n  if (!gl) { $("#noGL").hidden = false;')
change('  api.online103=true;', '  api.online103=true;api.hadRenderer104=true;')
change('async setGun(i,valid104) {', 'async setGun(i,valid104,before104,after104) {')
change('      want = i; $("#glLoading").hidden = false;',
       '      if(valid104&&!valid104())return false;\n      want = i; $("#glLoading").hidden = false;')
change('      const entering=WS.guns[g.gi]?.zone90',
       '      if(before104&&!before104())return false;\n      const entering=WS.guns[g.gi]?.zone90')
# Snapshot the live GPU selection; invoke the synchronous editor commit before
# cache eviction, so a failed commit cannot evict the rollback target.
change('      cur = g;\n      for(const [j,job] of cache){',
       '      cur = g;\n      if(after104&&!after104())return false;\n      for(const [j,job] of cache){')
change('    camera() { return {yaw,pitch,zoom}; },', '''    selectionCheckpoint104() {
      const previous=cur,view={yaw,pitch,zoom},generation=want;
      return ()=>{
        if(signal.aborted)throw Error("Renderer context lost during selection rollback");
        cur=previous;want=previous?.gi??generation;
        ({yaw,pitch,zoom}=view);dirty=pickDirty=true;
      };
    },
    camera() { return {yaw,pitch,zoom}; },''')
# STAB-010: trim settled GPU entries on EVERY exit, not only successful commits.
# Pending builds must remain addressable until settled; do not evict a live
# renderer or the latest requested model. WeakMap does not retain evicted jobs.
change('  const cache = new Map();\n  const buf = data =>', '''  const cache = new Map(),readyCache104=new WeakMap();
  function trimCache104(){
    if(signal.aborted)return;
    for(const [j,job] of cache){
      if(cache.size<=7)break;
      if(j===cur?.gi||j===want||!readyCache104.has(job))continue;
      const old=readyCache104.get(job);
      cache.delete(j);readyCache104.delete(job);
      if(!old||old===cur)continue;
      for(const p of old.parts)for(const k of ['pos','nrm','uv','ib','piece','zone','ppos','pid'])if(p[k])gl.deleteBuffer(p[k]);
      for(const tex of [old.dTex,old.eTex,old.nTex])gl.deleteTexture(tex);
    }
  }
  const buf = data =>''')
change('    cache.set(i,job);job.catch(()=>{if(cache.get(i)===job)cache.delete(i)});',
       '    cache.set(i,job);job.then(g=>{if(cache.get(i)===job){readyCache104.set(job,g);trimCache104()}},()=>{if(cache.get(i)===job)cache.delete(i);trimCache104()});')
change('      const g = await build(i);\n      if (signal.aborted || !g || want !== i || (valid104&&!valid104())) return false;',
       '      try {\n      const g = await build(i);\n      if (signal.aborted || !g || want !== i || (valid104&&!valid104())) return false;')
change('''      for(const [j,job] of cache){
       if(cache.size<=7)break;
       if(j===g.gi)continue;
       cache.delete(j);job.then(old=>{
        if(signal.aborted||!old||old===cur)return;
        for(const p of old.parts)for(const k of ['pos','nrm','uv','ib','piece','zone','ppos','pid'])if(p[k])gl.deleteBuffer(p[k]);
        for(const tex of [old.dTex,old.eTex,old.nTex])gl.deleteTexture(tex);
       }).catch(()=>{});
      }
      dirty = true; pickDirty = true; $("#glLoading").hidden = true;
      return true;
    },''','''      dirty = true; pickDirty = true; $("#glLoading").hidden = true;
      return true;
      } finally { trimCache104(); }
    },''')
start=s.index('async function selectGun(i) {')
end=s.index('\n/* sliders that edit the selected layer:',start)
s=s[:start]+'''function selectionJournal104(target){
  const savedState={...state},savedDesign=design,designData={...design};
  // visit100 mutates these dictionaries in place, but not the stored values.
  const books=['moduleZones','visits100','last100'].map(key=>[key,design[key],design[key]&&{...design[key]}]);
  const savedBank=new Map(bank101),savedStacks=stacks.map(stack=>({stack,data:{...stack},pre:{...stack.pre}}));
  const savedSurfaces=[...new Set([currentSurface(),surfaces.get(gunName(target))].filter(Boolean))].map(surface=>[surface,surface.output]);
  const savedPaint={...paint},savedMode=viewer.mode,savedUI={...ui91},savedExplode=d92.explode,savedSpread=spread90;
  const savedIds=[...partUI.ids],savedFilter=workshopTools.filter.value;
  const savedDirty=projectDirty,savedStatus=projectStatus.textContent,savedMatView=$('#matView').value,savedMessage=inkMessage.textContent;
  const savedHist=hist.slice(),savedFuture=future.slice(),savedFlow=flowT;
  const restoreGPU=viewer.selectionCheckpoint104?.(),savedCamera=viewer.camera?.();
  const restoreObject=(object,values)=>{
    for(const key of Object.keys(object))if(!Object.hasOwn(values,key))delete object[key];
    Object.assign(object,values);
  };
  return ()=>{
    // Restore the same live objects and rasters rather than serializing and
    // reopening the project. Keep async generation counters monotonic.
    design=savedDesign;restoreObject(design,designData);
    for(const [key,object,values] of books)if(object){restoreObject(object,values);design[key]=object}
    Object.assign(state,savedState);
    bank101.clear();for(const [name,set] of savedBank)bank101.set(name,set);
    for(const {stack,data,pre} of savedStacks){
      for(const layer of stack.layers)if(!data.layers.includes(layer)){layer.tok++;clearGenTimer(layer)}
      const token=Math.max(stack.tok,data.tok)+1;
      restoreObject(stack,data);stack.tok=token;Object.assign(stack.pre,pre);
      stack.sig=null;stack.pre.idx=-1;
    }
    for(const [surface,output] of savedSurfaces)surface.output=output;
    hist.splice(0,hist.length,...savedHist);future.splice(0,future.length,...savedFuture);
    flowT=savedFlow;Object.assign(ui91,savedUI);d92.explode=savedExplode;spread90=savedSpread;
    partUI.ids.clear();for(const id of savedIds)partUI.ids.add(id);
    workshopTools.filter.value=savedFilter;
    Object.assign(paint,savedPaint);viewer.mode=savedMode;
    restoreGPU?.();if(savedCamera)viewer.restoreCamera?.(savedCamera);
    $('#view').dataset.mode=savedMode;$('#paintBtn').setAttribute('aria-pressed',String(savedPaint.on));
    $('#paintBar').hidden=!savedPaint.on;$('#matView').value=savedMatView;inkMessage.textContent=savedMessage;
    $('#explode92').value=Math.round(savedExplode*100);$('#pct92').textContent=Math.round(savedExplode*100)+'%';
    $('#spread90').textContent=tx90(savedSpread?'join':'spread');$('#spread90').setAttribute('aria-pressed',savedSpread);
    abDirty=true;cached93=-1;
    syncGunMenu(savedState.gun);syncLayerUI();setTab(savedState.tab,true);syncUndo();
    viewer.reshape?.(geo(savedState.gun));showSurface();sync91();designChanged(true);
    if(savedPaint.on)renderInk();
    setHint();viewer.setHover([]);viewer.dirty();changed();requestBake(true);
    // Reconcile any autosave scheduled by failed UI callbacks, never reuse
    // an old generation number or leave the target document marked active.
    clearTimeout(projectTimer);projectRevision++;
    projectDirty=savedDirty;projectStatus.textContent=savedStatus;
    if(savedDirty&&projectEnabled){const revision=projectRevision;projectTimer=setTimeout(()=>saveDraft(revision),2500)}
    desk104?.refresh();
  };
}
async function selectGun(i) {
  const my=++gunWant,want=WS.guns[i],origin104=state.gun,restoring104=restoringProject;
  if(!want)return false;
  const current104=()=>my===gunWant&&state.gun===origin104&&restoringProject===restoring104&&WS.guns[i]===want;
  const fail104=(message=t100("openFailed"))=>{
    if(current104()){
      const note=$("#glLoading");note.hidden=false;note.textContent=message;
      syncGunMenu(origin104);
    }
    return false;
  };
  if(want.lazy){
    const note=$("#glLoading");note.textContent="Loading the "+want.name+"…";note.hidden=false;
    try{if(!await loadGun(i)||want.lazy)return fail104("Couldn't load the "+want.name+". Check your connection and pick it again.")}
    catch{return fail104("Couldn't load the "+want.name+". Check your connection and pick it again.")}
    if(!current104())return false;
    note.textContent="Loading the gun…";
  }
  let restore101=null,prepared104=false,commitStarted104=false,journal104=null,committed104=false,rolledBack104=false;
  const rollback104=error=>{
    if(!journal104)throw error;
    rolledBack104=true;
    try{journal104();return fail104()}
    catch(rollbackError){
      const failure=new Error("Не удалось полностью восстановить модель после ошибки переключения.");
      failure.cause=error;failure.rollbackError=rollbackError;throw failure;
    }
  };
  try{
    // Validate geometry even in the intentional 2D-only fallback.
    geo(i);
    if(seed101&&!restoring104&&i!==origin104){
      const name=want.name,target=bank101.get(name)||seed101;
      // Prepare the target before waiting for GPU readiness. The current
      // document can still be edited while either resource is loading.
      const prepared=await prepareStacks101(target);
      if(!current104())return false;
      restore101={name,target,prepared,live:null};
    }
    const before104=()=>{
      if(prepared104)return true;
      if(!current104()||(restore101&&(bank101.get(restore101.name)||seed101)!==restore101.target))return false;
      // Run old-model UI cleanup only after successful GPU build,
      // while the old GPU model is still active. Refresh the live pattern
      // snapshot after cleanup so edits made during loading are not discarded.
      // Active pointer/stencil previews own mutable pixels; never cancel them
      // as a side effect of a transaction which might subsequently fail.
      if(!restoring104&&(drag104||alpha104||pendingMask104||stencilImage||stampEdit))return false;
      if(!restoring104){
        if(seed101)finishGenerator101();
        journal104=selectionJournal104(i);
      }
      commitStarted104=true;
      try{
      if(restoring104)state.projectCommitHook104?.();
      cancelPattern104();
      if(paint&&paint.on)stopPaint();
      if(d92.explode)explode92(0);
      if(spread90)toggle90(false);
      partUI.ids.clear();if(partUI.open)workshopTools.filter.value="";
      if(restore101){
        restore101.live=snapshot101();
        if(equal101(restore101.live,restore101.target))restore101.prepared=null;
      }
      prepared104=true;
      return true;
      }catch(error){if(restoring104)throw error;return rollback104(error)}
    };
    const commit104=()=>{
      try{
        if(currentSurface())currentSurface().output=null;
        if(restore101)switchPatterns101(restore101);
        visit100(i);
        state.gun=i;state.sel=-1;state.arm=null;
        if(!restoring104)state.moving=!!anim91().playing;
        ui91.arm=ui91.move=false;
        syncGunMenu(i);desk104?.refresh();
        if(restore101?.prepared){syncLayerUI();setTab(tabFor(LA()),true);changed()}
        showSurface();sync91();designChanged(true);requestBake(true);
        viewer.reshape?.(geo(i));
        viewer.setZones(zmapFor(i),i);viewer.setHover([]);viewer.dirty();
        committed104=true;return true;
      }catch(error){if(restoring104)throw error;return rollback104(error)}
    };
    const fallback104=!restoring104&&!viewer.online103&&!viewer.hadRenderer104&&viewer.setGun===viewer.fallbackSetGun104;
    const ready104=await viewer.setGun(i,current104,before104,restoring104?undefined:commit104);
    if(committed104)return true;
    if(rolledBack104)return false;
    if(!current104())return false;
    if(ready104!==true&&!fallback104)return journal104&&commitStarted104?rollback104(Error('Renderer refused after selection checkpoint')):fail104();
    if(!prepared104&&!before104())return fail104();
    return commit104();
  }catch(error){
    if(!restoring104&&journal104&&commitStarted104&&!committed104&&!rolledBack104&&my===gunWant)return rollback104(error);
    if(commitStarted104)throw error;
    return fail104();
  }
}
''' + s[end:]
