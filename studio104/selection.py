# STAB-010: stage model and pattern resources before committing the live selection.
# Only initial no-WebGL startup is an intentional 2D-only fallback.
change('  if (!gl) { $("#noGL").hidden = false;',
       '  api.fallbackSetGun104=noop.setGun;\n  if (!gl) { $("#noGL").hidden = false;')
change('  api.online103=true;', '  api.online103=true;api.hadRenderer104=true;')
change('async setGun(i,valid104) {', 'async setGun(i,valid104,before104) {')
change('      want = i; $("#glLoading").hidden = false;',
       '      if(valid104&&!valid104())return false;\n      want = i; $("#glLoading").hidden = false;')
change('      const entering=WS.guns[g.gi]?.zone90',
       '      if(before104&&!before104())return false;\n      const entering=WS.guns[g.gi]?.zone90')
start=s.index('async function selectGun(i) {')
end=s.index('\n/* sliders that edit the selected layer:',start)
s=s[:start]+'''async function selectGun(i) {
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
  let restore101=null,prepared104=false,commitStarted104=false;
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
      commitStarted104=true;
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
    };
    const fallback104=!restoring104&&!viewer.online103&&!viewer.hadRenderer104&&viewer.setGun===viewer.fallbackSetGun104;
    const ready104=await viewer.setGun(i,current104,before104);
    if(!current104())return false;
    if(ready104!==true&&!fallback104)return fail104();
    // The intentional no-WebGL renderer and test doubles have no GPU commit
    // callback. A failed active renderer is never accepted by this path.
    if(!prepared104&&!before104())return fail104();
  }catch(error){
    // Do not misclassify a synchronous commit/cleanup exception as preflight.
    if(commitStarted104)throw error;
    return fail104();
  }
  if(currentSurface())currentSurface().output=null;
  if(restore101)switchPatterns101(restore101);
  visit100(i);
  state.gun=i;state.sel=-1;state.arm=null;
  if(!restoring104)state.moving=!!anim91().playing;
  ui91.arm=ui91.move=false;
  syncGunMenu(i);desk104?.refresh();
  if(restore101?.prepared){syncLayerUI();setTab(tabFor(LA()),true);changed()}
  showSurface();sync91();designChanged(true);requestBake(true);
  // An old exploded/spread geometry may have been cached; refresh the newly
  // committed model with the current document transforms and view mode.
  viewer.reshape?.(geo(i));
  viewer.setZones(zmapFor(i),i);viewer.setHover([]);viewer.dirty();
  return true;
}
''' + s[end:]
