# Build from the actual guard used by the failure-injection tests.
s=s[:s.index('// Restore the caller\'s state even if an upload or a draw throws.')]+(here/'state.js').read_text()+'\n'+s[s.index('function installStage101()'):]
change('async function guns103(file){','async function guns103(file){\n if(file.size>1024**3)throw Error("ZIP");')
change(' const files=[];\n for(const {name,offset,method,length,bytes} of items){',''' if(items.reduce((sum,r)=>sum+r.bytes,0)>1024**3)throw Error('ZIP');
 const files=[];
 for(const {name,offset,method,length,bytes} of items){''')
change("  const name=utf.decode(new Uint8Array(cd.buffer,p+46,n)).split", "  const crc=cd.getUint32(p+16,true),fullName=utf.decode(new Uint8Array(cd.buffer,p+46,n));\n  const name=fullName.split")
change('items.push({name,offset,method,length,bytes})','items.push({name,offset,method,length,bytes,flag,crc,fullName})')
change('for(const {name,offset,method,length,bytes} of items){','for(const {name,offset,method,length,bytes,flag,crc,fullName} of items){')
change('  let data=file.slice(pos,pos+length);',"""  if(h.getUint16(6,true)!==flag||utf.decode((await read(offset+30,h.getUint16(26,true))))!==fullName||
    (!(flag&8)&&(h.getUint32(14,true)!==crc||h.getUint32(18,true)!==length||h.getUint32(22,true)!==bytes)))throw Error('ZIP');
  let data=file.slice(pos,pos+length);""")
change('async function readZip98(file){',"""function budget104(files){
 let sum=0,pcf=0,n=0;
 for(const f of files){
  if(!/\\.(pcf|vtf|vmt)$/i.test(f.name))continue;
  if(!Number.isSafeInteger(f.size)||f.size<0||++n>12000||(sum+=f.size)>1024**3||
   (/\\.pcf$/i.test(f.name)&&(pcf+=f.size)>96*1024**2))throw Error('PCF / ZIP · 1024 MiB · PCF 96 MiB');
 }
}
async function readZip98(file){
 if(file.size>1024**3)throw Error('ZIP');""")
change('  const crc=cd.getUint32(p+16,true),n=', '  const flags=cd.getUint16(p+8,true),compressed=cd.getUint32(p+20,true);\n  const crc=cd.getUint32(p+16,true),n=')
change("  if(seen.has(path)||n>","  if(compressed!==n||seen.has(path)||n>")
change("   const b=(await read(pos,n)).buffer;let x=-1;","""   if(h.getUint16(6,true)!==flags||h.getUint16(8,true)!==0||utf.decode(await read(off+30,h.getUint16(26,true)))!==path||
     (!(flags&8)&&(h.getUint32(14,true)!==crc||h.getUint32(18,true)!==n||h.getUint32(22,true)!==n)))throw Error('ZIP');
   const b=(await read(pos,n)).buffer;let x=-1;""")
change(" if(!files.length)throw Error('ZIP');"," if(!files.length)throw Error('ZIP');budget104(files);")
change('async function importFiles97(files,progress){','async function importFiles97(files,progress){\n budget104(files);')
change('async function loadSystems(files){','async function loadSystems(files){\n  budget104(files);')
change("try{await loadSystems(files);storage.attach([], '')}finally","try{await loadSystems(files);storage.attach([], '')}catch(e){status.textContent=e.message}finally")
change("   if(count>4096||p+count", "   if((frameBudget104-=count)<0||count>4096||p+count")
change('function sheet98(bytes){','function sheet98(bytes){\n let frameBudget104=8192;')
change('async function texture98(file){','async function texture98(file,budget={pixels:64*1024**2}){\n if(file.size>32*1024**2)throw Error("VTF");')
change(' const count=sheets98.length?1:',""" const frames104=head.getUint16(24,true);
 if(!W||!H||W>4096||H>4096||!frames104||frames104>64||(budget.pixels-=W*H*frames104)<0)throw Error('VTF budget');
 const count=sheets98.length?1:""")
change(' const result=styleSpec97(spec);let failures=0;', ' const result=styleSpec97(spec),budget={pixels:64*1024**2};let failures=0;')
change('Object.assign(layer,await texture98(file))','Object.assign(layer,await texture98(file,budget))')
change('function parsePCF96(bytes){','function parsePCF96(bytes){\n if(bytes.length>8*1024**2)throw Error("PCF");')
# Release obsolete buffers and avoid allocating buffers until textures decode.
i=s.index('      const [d, e, nm] = await Promise.all([loadImg(G.g.d)')
j=s.index('      return { gi: i, G, parts, dTex:',i)
line=s[i:j];s=s[:i]+s[j:]
change('      const parts = G.parts.map(P => {',line+'      const parts = G.parts.map(P => {')
change('  function build(i) {',"""  api.discard104=i=>{
   const pending=cache.get(i);cache.delete(i);
   if(!pending)return;
   pending.then(g=>{
    if(!g||signal.aborted)return;
    if(cur===g)cur=null;
    for(const p of g.parts)for(const k of ['pos','nrm','uv','ib','piece','zone','ppos','pid'])if(p[k])gl.deleteBuffer(p[k]);
    for(const tex of [g.dTex,g.eTex,g.nTex])gl.deleteTexture(tex)
   }).catch(()=>{})
  };
  function build(i) {""")
change('      if (WS.guns[i].lazy && importedModels.has(g.id)) await loadGun(i);','      // Keep lazy slots unchanged until the transaction commits.')
change('    try { loaded104 = await selectGun(known.get(data.active)); } finally { restoringProject = false; }',
       '    const priorCommitHook104=state.projectCommitHook104;\n    state.projectCommitHook104=()=>{committed104=true};\n    try { loaded104 = await selectGun(known.get(data.active)); } finally { restoringProject = false; state.projectCommitHook104=priorCommitHook104; }')
change('  if(spread90)toggle90(false);if(partUI.open){partUI.ids.clear();workshopTools.filter.value=""}',
       '  if(restoringProject)state.projectCommitHook104?.();\n  if(spread90)toggle90(false);if(partUI.open){partUI.ids.clear();workshopTools.filter.value=""}')
change('  const previousGunLength104 = WS.guns.length;',"""  const prior104={gun:state.gun,view:viewer.camera?.(),find:$('#gunFind').value,skin:$('#skinFind').value,loading:$('#glLoading').hidden,text:$('#glLoading').textContent};
  const previousGunLength104 = WS.guns.length;""")
i=s.index('  } catch (error) {\n    restoringProject = false;')
j=s.index('  installBank101(library101)',i)
rollback=s[i:j];s=s[:i]+s[j:]
rollback=rollback.replace("      if (previous === undefined)", "      viewer.discard104?.(index);delete geoCache[index];\n      if (previous === undefined)").replace('    syncGunMenu(state.gun);',"""    $('#gunFind').value=prior104.find;$('#skinFind').value=prior104.skin;
    state.gun=prior104.gun;syncGunMenu(state.gun);
    $('#glLoading').hidden=prior104.loading;$('#glLoading').textContent=prior104.text;
    if(prior104.view)viewer.restoreCamera?.(prior104.view);""")
change('  designChanged();\n  return true;\n}\n\nlet restoringProject', '  designChanged();\n  return true;\n'+rollback+'}\n\nlet restoringProject')
change('new Uint16Array(b64buf(part.idx)).length / 3 - 1','base64Bytes104(part.idx) / 6 - 1')
change('  const previousGunLength104 = WS.guns.length;', '  let committed104=false;\n  const previousGunLength104 = WS.guns.length;')
change('  installBank101(library101);replaceStacks101(library101.prepared);','  committed104=true;installBank101(library101);replaceStacks101(library101.prepared);')
change('    restoringProject = false;\n    for (const [index, previous]', '    if(committed104){\n      let marked=error;\n      if(!marked||(typeof marked!=="object"&&typeof marked!=="function")){marked=new Error(String(error));marked.cause=error;}\n      try{marked.committed104=true}catch{}\n      try{if(marked.committed104!==true){const wrapped=new Error(String(error));wrapped.cause=error;wrapped.committed104=true;marked=wrapped;}}catch{const wrapped=new Error(String(error));wrapped.cause=error;wrapped.committed104=true;marked=wrapped;}\n      error=marked;\n    }\n    restoringProject = false;\n    for (const [index, previous]')
change("   storage.attach([], '');pick()\n  }finally", "   storage.attach([], '');pick()\n  }catch(e){report.textContent=e.message}finally")
# Only accept files the editor can also reopen.
change("    saveWorkshopFile(WS.guns[state.gun].id + '.workshop', JSON.stringify(project),'application/octet-stream');", """    validateProjectLimits104(project);
    const tooLarge104=()=>Error([
      'Export cancelled. The file exceeds the 64 MiB limit for reopening. Reduce the project size and try again.',
      'Экспорт отменён. Файл превышает лимит повторного открытия 64 МиБ. Уменьшите размер проекта и повторите попытку.',
      'Exportation annulée. Le fichier dépasse la limite de 64 Mio pour la réouverture. Réduisez la taille du projet et réessayez.',
      'Export abgebrochen. Die Datei überschreitet die Grenze von 64 MiB zum erneuten Öffnen. Verkleinere das Projekt und versuche es erneut.',
      '내보내기를 취소했습니다. 다시 열 수 있는 파일 크기는 최대 64 MiB입니다. 프로젝트 크기를 줄인 후 다시 시도하세요.'
    ][lang60]);
    if(projectJSONBytes104(project)>PROJECT_LIMITS104.maxFileBytes)throw tooLarge104();
    const payload=JSON.stringify(project);
    if(new Blob([payload]).size>PROJECT_LIMITS104.maxFileBytes)throw tooLarge104();
    saveWorkshopFile(WS.guns[state.gun].id+'.workshop',payload,'application/octet-stream');""")
change('  await draftStore({records,active:docs.indexOf(current)},key);',"""  for(const row of records)validateProjectLimits104(row.data);
  await draftStore({records,active:docs.indexOf(current)},key);""")

# Don't change the displayed GPU model when a superseded load finishes.
change('async setGun(i) {\n      want = i;', 'async setGun(i,valid104) {\n      want = i;')
change('if (signal.aborted || !g || want !== i) return false;', 'if (signal.aborted || !g || want !== i || (valid104&&!valid104())) return false;')
change('rendererReady104 = await viewer.setGun(i) === true;', 'rendererReady104 = await viewer.setGun(i,()=>my===gunWant) === true;')
# Retain only the staged catalog delta until the outer tab activation succeeds.
change('async function openProject(data,tab=false) {','async function openProject(data,tab=false,activation104=null) {')
change('  designChanged();\n  return true;\n  } catch (error) {\n    if(committed104)',"""  designChanged();
  if(activation104)activation104.revertCatalog=()=>{
   for(const [index,previous] of previousSlots104){
    viewer.discard104?.(index);delete geoCache[index];
    if(previous===undefined)delete WS.guns[index];else WS.guns[index]=previous;
   }
   WS.guns.length=previousGunLength104;
   state.gun=prior104.gun;
   fillGunMenu($('#gunMenu'));syncGunMenu(prior104.gun);
  };
  return true;
  } catch (error) {
    if(committed104)""")

# Keep pointer previews and transient opacity changes out of stored documents.
change(s[s.index('let opacityFrame,opacityEditing='):s.index('function captureSurfaces()')],(here/'gestures.js').read_text())
change(s[s.index('function strokeStart() {'):s.index('function grow(b, x0')],'function strokeStart() { startStroke104() }\n')
change('function strokeTo(h, e) {','function strokeTo(h, e) {\n  if(!drag104)return;')
change('function strokeEnd() {','''function strokeEnd() {
  if(!drag104)return;
  if(!paint.box){cancelInk104();return}
  const {first}=drag104;drag104=null;''')
change('  paint.undo.push({ painted,layer:activeInk()', '  if(first)paint.undo.push(first);else paint.undo.push({ painted,layer:activeInk()')
change('  if (paint.box) strokeEnd();','  cancelInk104();')
change('function recordInk(){','function recordInk(){\n cancelInk104();')
change('button.onclick = () => { surface.selected = i; renderInk(); };', 'button.onclick = () => { cancelInk104();surface.selected = i;renderInk(); };')
change('  paint.tool = b.dataset.pt;', '  cancelInk104();paint.tool = b.dataset.pt;')
change('  if (!paint.on || !from.length || paint.box) return;', '  if (!paint.on || cancelInk104() || !from.length) return;')
change('  listen("pointerup", up_); listen("pointercancel", up_);','''  listen("pointerup",up_);
  const interrupted104=e=>{
    if(!ptrs.has(e.pointerId))return;
    if(painting&&api.mode==="paint")cancelInk104();
    up_(e);
  };
  listen("pointercancel",interrupted104);listen("lostpointercapture",interrupted104);''')
change('    } else { down = null; painting = false; const [a, b] = [...ptrs.values()]','    } else { if(painting&&api.mode==="paint")cancelInk104(); down = null; painting = false; const [a, b] = [...ptrs.values()]')
change('function downloadProject() {','function downloadProject() {\n  cancelInk104();')
change('async function saveDraft(revision) {','''async function saveDraft(revision) {
  if(revision!==projectRevision||!projectEnabled)return;
  if(drag104||alpha104){projectTimer=setTimeout(()=>saveDraft(revision),500);return}''')
change('function renderInk() {',"""function renderInk() {
  $('#gestureHint104').textContent=[
   'Esc cancels a stroke or opacity change in progress.',
   'Esc отменяет незавершённый мазок или изменение непрозрачности.',
   'Échap annule le trait ou le réglage d’opacité en cours.',
   'Esc bricht den aktuellen Pinselstrich oder die Änderung der Deckkraft ab.',
   'Esc 키로 진행 중인 붓질이나 불투명도 조절을 취소할 수 있습니다.'
  ][lang60];""")
change('<p class="note" id="pNote">','<p class="note" id="gestureHint104" translate="no"></p><p class="note" id="pNote">')

# The decal library shares the existing raster, project and undo paths.
i=s.index(" const box=$('#artShelf');let active=0,category='All';")
j=s.index("const uid70=",i)
s=s[:i]+" installCollection104(shelf,cards,render);\n}\n"+(here/"decal-library.js").read_text()+s[j:]
change("</head>", "<style>\n"+(here/"decal-library.css").read_text()+"</style>\n</head>")
change("function art93(s){", "function art93(s,preview104=null){")
change("const im=(s.file93&&frame93(s.file93,animated?now:0))||PICS.get(s.pic);", "const im=preview104||(s.file93&&frame93(s.file93,animated?now:0))||PICS.get(s.pic);")
change("    const media=files93.get(state.pendingPic);", "    if(t==='picture'&&state.recipe70?.key===state.pendingPic){\n      state.recipe70.unplaced=false;\n      design.stickers[state.sel].style93=state.recipe70.recipe.effect||'none';\n    }\n    const media=files93.get(state.pendingPic);")
change("x.pic = id;delete x.recipe70;", "x.pic = id;delete x.recipe70;delete x.file93;x.play93=false;")
change("(function maskInput() {", "let pendingMask104=null;\nfunction cancelPattern104(){\n  if(!pendingMask104)return false;\n  const rollback=pendingMask104;pendingMask104=null;rollback();return true\n}\nwindow.addEventListener('keydown',e=>{\n  if(e.key==='Escape'&&cancelPattern104()){e.preventDefault();e.stopImmediatePropagation()}\n},true);\nwindow.addEventListener('blur',cancelPattern104);\n(function maskInput() {")
change("mv.addEventListener(\"pointerdown\", e => {\n    if (e.button !== 0) return;", "mv.addEventListener(\"pointerdown\", e => {\n    if (st || e.button !== 0) return;")
change("mv.setPointerCapture(e.pointerId);\n    pushUndo(snapStack(act));", "mv.setPointerCapture(e.pointerId);\n    const before=snapStack(act);")
change("    st = { Ly, s, rx, ry, x: X, y: Y };", "    st={Ly,s,rx,ry,x:X,y:Y,before,pointer:e.pointerId};\n    pendingMask104=()=>{\n      st=null;\n      const i=m.strokes.indexOf(s);if(i>=0)m.strokes.splice(i,1);\n      Ly.pmRev=rev();rebuildPaintMask(Ly);\n      if(mv.hasPointerCapture?.(e.pointerId))mv.releasePointerCapture(e.pointerId);\n      renderMaskInfo();changed()\n    };")
change("mv.addEventListener(\"pointermove\", e => {\n    if (!st) return;", "mv.addEventListener(\"pointermove\", e => {\n    if (st?.pointer!==e.pointerId) return;")
change("    if (!st) return;\n    if (e.type === \"pointerup\") { const p = onMask(e); addPt(Math.round(p.x), Math.round(p.y)); }\n    st = null; renderMaskInfo(); queueCode();\n  };\n  mv.addEventListener(\"pointerup\", end); mv.addEventListener(\"pointercancel\", end);", "    if (st?.pointer!==e.pointerId) return;\n    if(e.type!=='pointerup'){cancelPattern104();return}\n    const p=onMask(e);addPt(Math.round(p.x),Math.round(p.y));\n    const before=st.before;st=null;pendingMask104=null;\n    pushUndo(before);renderMaskInfo();queueCode();\n  };\n  for(const type of ['pointerup','pointercancel','lostpointercapture'])mv.addEventListener(type,end);")
change("if(drag104||alpha104){projectTimer=", "if(drag104||alpha104||pendingMask104){projectTimer=")
change("function snap(){\n  if(paint.on)stopPaint();", "function snap(){\n  cancelPattern104();\n  if(paint.on)stopPaint();")
change("function setStep(s) {", "function setStep(s) {\n  cancelPattern104();")
change("function selectLayer(i) {", "function selectLayer(i) {\n  cancelPattern104();")
change("function captureProject() {", "function captureProject() {\n  cancelPattern104();")
change("async function selectGun(i) {", "async function selectGun(i) {\n  cancelPattern104();")
change("function setActive(k) {", "function setActive(k) {\n  cancelPattern104();")
change("async function navigateHistory(redo) {", "async function navigateHistory(redo) {\n  cancelPattern104();")
change("function setTab(name, quiet) {", "function setTab(name, quiet) {\n  cancelPattern104();")
change("    if (Ly.mask.kind === k || !stacks[act].sel) return;", "    cancelPattern104();\n    if (Ly.mask.kind === k || !stacks[act].sel) return;")
