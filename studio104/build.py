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
change('  viewer.setGun(i).then(ok =>','  const render104=viewer.setGun(i).then(ok =>')
change('  return true;\n}\n\n/* sliders that edit','  if(restoringProject)await render104;\n  return true;\n}\n\n/* sliders that edit')
change('async function openProject(data) {','async function openProject(data,tab=false) {')
change('if (projectDirty && !confirm(', 'if (!tab && projectDirty && !confirm(')
change('if(!await openProject(data))return;', 'if(!await desk104.importData(data,c.name))return;')
change('if (await openProject(data)) {', "if (await desk104.importData(data,file?.name?.replace(/\\.workshop$/i,''))) {")
change('async function draftStore(value) {',"async function draftStore(value,key='latest',count=false) {")
change("store.put(value,'latest') : store.get('latest')","store.put(value,key) : count ? store.count(key) : store.get(key)")
change('if (projectDirty) { e.preventDefault();', 'if (projectDirty||desk104?.pending()) { e.preventDefault();')
change('  projectDirty = true;\n  const revision','  projectDirty = true;desk104?.refresh();\n  const revision')
change("    projectDirty = false;\n    projectStatus.textContent = 'Файл", "    projectDirty = false;desk104?.refresh();\n    projectStatus.textContent = 'Файл")
change('  syncGunMenu(i);\n  geo(i);','  syncGunMenu(i);desk104?.refresh();\n  geo(i);')
mono=(here/'mono.json').read_text().strip()
change(' const tx=k=>words103[k][lang60]', ' const mono104=new Set('+mono+');\n const tx=k=>words103[k][lang60]')
change("  normal:['Normal map'", """  mono:['Solid 4×4 source · no detail map','Однотонный исходник 4×4 · рисунка нет','Source unie 4×4 · sans motif','Einfarbige Quelle 4×4 · ohne Muster','단색 원본 4×4 · 무늬 없음'],
  normal:['Normal map'""")
change("id.textContent=r.id;b.title=category(r)+' · '+r.file;", """id.textContent=r.id+(mono104.has(r.id)?' · 4×4':'');b.title=category(r)+' · '+r.file+(mono104.has(r.id)?' · '+tx('mono'):'');""")
change("q('#facts103').textContent=[info.width", """q('#facts103').textContent=[...(mono104.has(r.id)&&info.width===4&&info.height===4?[tx('mono')]:[]),info.width""")
change("available:!!ready(r),importError:", "solidSource4x4:mono104.has(r.id),available:!!ready(r),importError:")
change('</head>', '<style>\n'+(here/'tabs.css').read_text()+'</style>\n</head>')
s=s.replace('Workshop 0.103','Workshop 0.104').replace('Workshop_103','Workshop_104')
out=(root if base.parent==root else here)/'Workshop_104.html'
if '--check' in sys.argv:assert out.read_bytes()==s.encode()
else:out.write_bytes(s.encode())
print(out.name,hashlib.sha256(s.encode()).hexdigest())
