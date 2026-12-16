from pathlib import Path
import sys,hashlib
here=Path(__file__).resolve().parent
root=here.parent
base=root/'Workshop_103.html'
if not base.exists():base=root/'v103'/'Workshop_103.html'
s=base.read_text()
def change(a,b):
 global s
 assert s.count(a)==1,(a[:60],s.count(a))
 s=s.replace(a,b)
change('function initProjects() {',(here/'tabs.js').read_text()+'\nfunction initProjects() {')
change('    changed();seed101=snapshot101();','    changed();seed101=snapshot101();install104();')
change('  if (paint && paint.on) stopPaint();\n  if(d92.explode)explode92(0);partUI.ids.clear();',
'''  if (paint && paint.on) stopPaint();
  if(d92.explode)explode92(0);partUI.ids.clear();
  let rendererReady104 = true;
  if (restoringProject) {
    try { rendererReady104 = await viewer.setGun(i) === true; }
    catch (error) {
      if (my === gunWant) {
        $("#glLoading").hidden = false;
        $("#glLoading").textContent = t100("openFailed");
      }
      return false;
    }
    if (my !== gunWant || !rendererReady104) {
      if (my === gunWant) {
        $("#glLoading").hidden = false;
        $("#glLoading").textContent = t100("openFailed");
        syncGunMenu(state.gun);
      }
      return false;
    }
  }''')
change('  viewer.setGun(i).then(ok => { if (ok && state.gun === i) { viewer.setZones(zmapFor(i), i); viewer.setHover([]); viewer.dirty(); } }).catch(()=>{if(my===gunWant){$("#glLoading").hidden=false;$("#glLoading").textContent=t100("openFailed")}});\n  return true;',
'''  if (restoringProject) {
    viewer.setZones(zmapFor(i), i);
    viewer.setHover([]);
    viewer.dirty();
  } else {
    viewer.setGun(i).then(ok => {
      if (ok && state.gun === i) {
        viewer.setZones(zmapFor(i), i);
        viewer.setHover([]);
        viewer.dirty();
      } else if (!ok && my === gunWant) {
        $("#glLoading").hidden = false;
        $("#glLoading").textContent = t100("openFailed");
      }
    }).catch(() => {
      if (my === gunWant) {
        $("#glLoading").hidden = false;
        $("#glLoading").textContent = t100("openFailed");
      }
    });
  }
  return true;''')
change('async function openProject(data) {','async function openProject(data,tab=false) {')
change('if (projectDirty && !confirm(', 'if (!tab && projectDirty && !confirm(')
change('if(!await openProject(data))return;', 'if(!await desk104.importData(data,c.name))return;')
change('if (await openProject(data)) {', "if (await desk104.importData(data,file?.name?.replace(/\\.workshop$/i,''))) {")
change('async function draftStore(value) {',"async function draftStore(value,key='latest',count=false) {")
change('tx.onabort = () => reject(tx.error);', "tx.onabort = () => reject(tx.error || Object.assign(new Error('IndexedDB transaction aborted.'), {name:'AbortError'}));")
change("store.put(value,'latest') : store.get('latest')","store.put(value,key) : count ? store.count(key) : store.get(key)")
change('if (projectDirty) { e.preventDefault();', 'if (projectDirty||desk104?.pending()) { e.preventDefault();')
change('  projectDirty = true;\n  const revision','  projectDirty = true;desk104?.refresh();\n  const revision')
change("    projectDirty = false;\n    projectStatus.textContent = 'Файл", "    projectDirty = false;desk104?.refresh();\n    projectStatus.textContent = 'Файл")
change('  syncGunMenu(i);\n  geo(i);','  syncGunMenu(i);desk104?.refresh();\n  geo(i);')

change("const exportId = value => typeof value === \"string\" && /^[a-z0-9_-]{1,64}$/.test(value);\nconst exportImage = value => typeof value === \"string\" && /^data:image\\/(?:png|jpeg|webp);base64,/i.test(value);",
       (here/'import-limits.js').read_text().strip())
change("return {base, custom, selected:0, layers:[newInk('Слой 1')], output:null};",
       "return {base, custom, selected:0, layers:[newInk('Слой 1')], output:null, undo:[], redo:[]};")
change('  Object.assign(paint,{on:true,prev:viewer.mode,gi,undo:currentSurface().undo??=[],redo:currentSurface().redo??=[],box:null,pend:null,last:null});',
       '  const surface = currentSurface();\n  if (!Array.isArray(surface.undo)) surface.undo = [];\n  if (!Array.isArray(surface.redo)) surface.redo = [];\n  Object.assign(paint,{on:true,prev:viewer.mode,gi,undo:surface.undo,redo:surface.redo,box:null,pend:null,last:null});')
change('const b64buf = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };',
'''const b64buf = s => {
  const size = base64Bytes104(s);
  if (size === null) throw new Error("Некорректный или слишком большой массив геометрии.");
  const encoded = s.length % 4 ? s + "=".repeat(4 - s.length % 4) : s;
  const b = atob(encoded);
  if (b.length !== size) throw new Error("Повреждённый массив геометрии.");
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
};''')
change('    const pos = new Float32Array(b64buf(p.pos)), nrm = new Int8Array(b64buf(p.nrm)), uv = new Uint16Array(b64buf(p.uv)), idx = new Uint16Array(b64buf(p.idx));\n    for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k + a]); hi[a] = Math.max(hi[a], pos[k + a]); }\n    const o = { pos, nrm, uv, idx, camo: !!p.camo && !!p.pid, scale: p.scale, pid: p.pid ? new Uint8Array(b64buf(p.pid)) : null, triBase, nTri: idx.length / 3 };',
'''    const pos = new Float32Array(b64buf(p.pos)), nrm = new Int8Array(b64buf(p.nrm)), uv = new Uint16Array(b64buf(p.uv)), idx = new Uint16Array(b64buf(p.idx));
    const vertexCount = pos.length / 3;
    if (!Number.isInteger(vertexCount) || !vertexCount || nrm.length !== pos.length ||
        uv.length !== vertexCount * 2 || !idx.length || idx.length % 3) throw new Error("Несогласованные массивы геометрии.");
    for (let k = 0; k < pos.length; k++) if (!Number.isFinite(pos[k])) throw new Error("Геометрия содержит NaN или Infinity.");
    for (let k = 0; k < idx.length; k++) if (idx[k] >= vertexCount) throw new Error("Индекс геометрии выходит за границы вершин.");
    const pid = p.pid ? new Uint8Array(b64buf(p.pid)) : null;
    if (pid && pid.length !== vertexCount) throw new Error("Несогласованная карта частей геометрии.");
    for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k + a]); hi[a] = Math.max(hi[a], pos[k + a]); }
    const o = { pos, nrm, uv, idx, camo: !!p.camo && !!p.pid, scale: p.scale, pid, triBase, nTri: idx.length / 3 };''')
change('async function prepareProject(data) {\n  requireProject(data?.format','async function prepareProject(data) {\n  validateProjectLimits104(data);\n  requireProject(data?.format')
change('  try {\n    const data = file ? JSON.parse(await file.text()) : await draftStore();',
'''  try {
    if (file) limitProject104(Number.isSafeInteger(file.size) && file.size > 0 && file.size <= PROJECT_LIMITS104.maxFileBytes, "размер файла .workshop");
    const raw = file ? await file.text() : null;
    if (raw !== null) limitProject104(raw.length <= PROJECT_LIMITS104.maxFileChars, "размер распакованного JSON");
    const data = file ? JSON.parse(raw) : await draftStore();''')
change("  for (const {index,g} of additions) WS.guns[index] = g;\n  fillGunMenu($('#gunMenu'));\n  $('#gunFind').value = '';\n  $('#skinFind').value = '';\n  restoringProject = true;\n  try { await selectGun(known.get(data.active)); } finally { restoringProject = false; }",
'''  const previousGunLength104 = WS.guns.length;
  const previousSlots104 = additions.map(({index}) => [index, WS.guns[index]]);
  try {
    for (const {index,g} of additions) WS.guns[index] = g;
    fillGunMenu($('#gunMenu'));
    $('#gunFind').value = '';
    $('#skinFind').value = '';
    restoringProject = true;
    let loaded104 = false;
    try { loaded104 = await selectGun(known.get(data.active)); } finally { restoringProject = false; }
    if (!loaded104) throw new Error("Renderer не смог подготовить модель. Проект не применён.");
  } catch (error) {
    restoringProject = false;
    for (const [index, previous] of previousSlots104) {
      if (previous === undefined) delete WS.guns[index]; else WS.guns[index] = previous;
    }
    WS.guns.length = previousGunLength104;
    fillGunMenu($('#gunMenu'));
    syncGunMenu(state.gun);
    throw error;
  }''')

mono=(here/'mono.json').read_text().strip()
change(' const tx=k=>words103[k][lang60]', ' const mono104=new Set('+mono+');\n const tx=k=>words103[k][lang60]')
change("  normal:['Normal map'", """  mono:['Solid 4×4 source · no detail map','Однотонный исходник 4×4 · рисунка нет','Source unie 4×4 · sans motif','Einfarbige Quelle 4×4 · ohne Muster','단색 원본 4×4 · 무늬 없음'],
  normal:['Normal map'""")
change("id.textContent=r.id;b.title=category(r)+' · '+r.file;", """id.textContent=r.id+(mono104.has(r.id)?' · 4×4':'');b.title=category(r)+' · '+r.file+(mono104.has(r.id)?' · '+tx('mono'):'');""")
change("q('#facts103').textContent=[info.width", """q('#facts103').textContent=[...(mono104.has(r.id)&&info.width===4&&info.height===4?[tx('mono')]:[]),info.width""")
change("available:!!ready(r),importError:", "solidSource4x4:mono104.has(r.id),available:!!ready(r),importError:")
change('</head>', '<style>\n'+(here/'tabs.css').read_text()+'</style>\n</head>')
s=s.replace('Workshop 0.103','Workshop 0.104').replace('Workshop_103','Workshop_104')
exec((here/"fixes.py").read_text())
exec((here/"import-preflight-resources.py").read_text())
exec((here/"effect-preflight-cache.py").read_text())
exec((here/"effect-cache-budget.py").read_text())
exec((here/"selection.py").read_text())
exec((here/"selection-allocation.py").read_text())
exec((here/"known-model-integrity.py").read_text())
out=(root if base.parent==root else here)/'Workshop_104.html'
if '--check' in sys.argv:assert out.read_bytes()==s.encode()
else:out.write_bytes(s.encode())
print(out.name,hashlib.sha256(s.encode()).hexdigest())

