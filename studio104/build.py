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
change('</head>', '<style>\n'+(here/'tabs.css').read_text()+'</style>\n</head>')
s=s.replace('Workshop 0.103','Workshop 0.104').replace('Workshop_103','Workshop_104')
out=(root if base.parent==root else here)/'Workshop_104.html'
if '--check' in sys.argv:assert out.read_bytes()==s.encode()
else:out.write_bytes(s.encode())
print(out.name,hashlib.sha256(s.encode()).hexdigest())
