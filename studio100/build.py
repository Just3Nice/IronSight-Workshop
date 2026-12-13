"""Workshop 0.100. Run from a checkout with Workshop_099.html and pcf99."""
from pathlib import Path
from hashlib import sha256
import sys
here=Path(__file__).resolve().parent
root=here.parent
read=lambda p:p.read_text(encoding='utf-8')
source=root/'Workshop_099.html'
if not source.exists():source=root/'v99'/'Workshop_099.html'
old=source.parent/('pcf99' if source.parent==root else '.')
s=read(source)
def sub(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:80],s.count(a))
 s=s.replace(a,b)
def file(f):return read(here/f)
for a,b in [('ui97.js','ui100.js'),('assets.js','assets.js'),('sheet.js','sheet.js')]:sub(read(old/a),file(b))
sub('function defaultDesign(classic) {',file('zones.js')+'\nfunction defaultDesign(classic) {')
sub("  d.zones.forEach(z=>{z.f='a';z.s=100});\n","")
sub("  const d = { zones: [0, 1, 2, 3].map(zoneDefault), over: {}, stickers: [], blend:", "  const d = { zones: freshZones100(classic?'a':firstFill100), over: {}, stickers: [], blend:")
sub('if(src.module70)(design.moduleZones??={})[name]=clone(design.zones);','put100(design.moduleZones??={},name,clone(design.zones));',2)
sub("const snapDesign = () => ({ kind: \"design\", d: clone(design) });","const snapDesign = () => ({ kind: 'design', model:gunName(), zone:state.zone, d:clone(design) });")
sub("      design = clone(entry.d);","      design = clone(entry.d);\n      state.zone=entry.zone??0;state.moving=!!anim91().playing;")
sub("  const inverse = entries.map(e => e.kind === 'design' ? snapDesign() : snapStack(e.k));","""  const target=entries.find(e=>e.kind==='design')?.model;
  if(target&&target!==gunName()){
    const index=WS.guns.findIndex(g=>g.name===target);
    if(index<0||WS.guns[index].lazy||!await selectGun(index))return;
  }
  const inverse = entries.map(e => e.kind === 'design' ? snapDesign() : snapStack(e.k));""")
start=s.index('  if(!restoringProject && state.gun!==i&&')
sub(s[start:s.index('  ui91.arm=ui91.move=false;',start)],"""  visit100(i);
  state.gun = i; state.sel = -1; state.arm = null;
  if(!restoringProject)state.moving=!!anim91().playing;
""")
sub('  design = data.design;',"""  design = data.design;
  if(!design.visits100)design.visits100={};
  visit100(state.gun);""")
sub('  requireProject(d?.zones?.length === 4', '  requireProject(d&&validBook100(d));\n  requireProject(d?.zones?.length === 4')
sub("setStep($$('.step').some(b => b.dataset.step === data.step) ? data.step : 'pa');","setStep(data.step==='model'||$$('.step').some(b => b.dataset.step === data.step) ? data.step : 'pa');")
sub('    b.onclick = () => selectGun(i);','    b.onclick = () => selectBase100(i);')
sub('menu.value = first.value; selectGun(+first.value);','menu.value = first.value; selectBase100(+first.value);',2)
sub('menu.onchange = () => selectGun(+menu.value);','menu.onchange = () => selectBase100(+menu.value);')
sub('  renderLayerNote(); showFrom();','  renderLayerNote(); showFrom();studioRefresh100();')
sub('  syncSkinMenu(i);','  syncSkinMenu(i);studioRefresh100();')
sub(" folder.onchange=async()=>{\n  const found=new Map(Array.from(folder.files,f=>[f.name,f]));folder.value='';skipped=0;q('#folder94').disabled=true;", """ const storage=installCache100({key:'models',host:box,open:btn,inputs:[q('#folder94')],read:files=>importFolder100(files,true)});
 folder.onchange=async()=>{
  const files=Array.from(folder.files);folder.value='';if(!files.length)return;
  await importFolder100(files,false)
 };
 async function importFolder100(files,fromCache){
  const found=new Map(files.map(f=>[f.name,f]));skipped=0;q('#folder94').disabled=true;""")
sub("   fillGunMenu($('#gunMenu'));syncGunMenu(state.gun);report();draw()","""   fillGunMenu($('#gunMenu'));syncGunMenu(state.gun);report();draw();
   if(!fromCache&&files94.size)storage.attach(Array.from(files94.values()),'guns · '+files94.size);
   if(fromCache&&skipped)throw Error('cache')""")
sub('init();\ninstallArt();','\n'.join(file(f) for f in ['words.js','cache.js','inspect.js','workspace.js'])+'\ninit();\ninstallArt();')
sub('installPalette94();install96();initCaps();','installPalette94();install96();installWorkspace100();initCaps();')
sub('<header class="top">','<style>\n'+file('workspace.css')+'\n</style>\n<header class="top">')
s=s.replace('Workshop 0.99','Workshop 0.100').replace('Workshop_099','Workshop_100')
out=here/'Workshop_100.html' if source.parent!=root else root/'Workshop_100.html'
if '--check' in sys.argv:
 if read(out)!=s:raise SystemExit('Workshop_100.html is out of date')
else:out.write_bytes(s.encode())
print(out.name,sha256(s.encode()).hexdigest())
