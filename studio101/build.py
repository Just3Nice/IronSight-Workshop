"""Build the standalone Workshop 0.101 editor from the 0.100 release."""
from pathlib import Path
from hashlib import sha256
import sys
here=Path(__file__).resolve().parent
root=here.parent
read=lambda p:p.read_text(encoding='utf-8')
source=root/'Workshop_100.html'
if not source.exists():source=root/'v100'/'Workshop_100.html'
s=read(source)
def sub(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:80],s.count(a))
 s=s.replace(a,b)
def splice(a,b,v):
 start=s.index(a)
 end=s.index(b,start)
 sub(s[start:end],v)
def file(f):return read(here/f)
# Model and session state
sub('    changed();\n    projectEnabled = true;', '    changed();seed101=snapshot101();\n    projectEnabled = true;')
sub('  if (paint && paint.on) stopPaint();\n  if(d92.explode)',"""  let restore101=null;
  if(seed101&&!restoringProject&&i!==state.gun){
    try{restore101=await nextPatterns101(i,my)}
    catch{
      if(my===gunWant){syncGunMenu(state.gun);$('#glLoading').hidden=true;projectStatus.textContent=t100('unreadable')}
      return false
    }
    if(my!==gunWant||!restore101)return false
  }
  if (paint && paint.on) stopPaint();
  if(d92.explode)""")
sub('  visit100(i);','  if(restore101)switchPatterns101(restore101);\n  visit100(i);')
sub('  geo(i);\n  showSurface();','  geo(i);\n  if(restore101?.prepared){syncLayerUI();setTab(tabFor(LA()),true);changed()}\n  showSurface();')
sub('put100(design.moduleZones??={},name,clone(design.zones));','put100(design.moduleZones??={},name,clone(design.zones));copySource101(name);',2)
sub('kind: "stack", k, sel: stacks[k].sel','kind: "stack", model:gunName(), k, sel: stacks[k].sel')
splice("  const target=entries.find(e=>e.kind==='design')?.model;",'    await applyHistory(entries);',"""  const target=entries.find(e=>e.model)?.model;
  let inverse;
  undoBusy=true;syncUndo();
  $('main').inert=$('#projects').inert=true;
  try {
    if(target&&target!==gunName()){
      const index=WS.guns.findIndex(g=>g.name===target);
      if(index<0||WS.guns[index].lazy||!await selectGun(index))return;
    }
    inverse=entries.map(e=>e.kind==='design'?snapDesign():snapStack(e.k));
""")
sub('    await applyHistory(inverse);','    if(inverse)await applyHistory(inverse);')
splice('  const patterns = stacks.map(stack => ({','  const pictures = {};',"""  const {patterns,patternBank101}=pack101(snapshot101());
""")
sub('const names = new Set([...Object.keys(design.moduleZones','const names = new Set([...bank101.keys(),...Object.keys(design.moduleZones')
sub("format:'Workshop',version:5,layout91:true","format:'Workshop',version:6,patternBank101,layout91:true")
sub('[1,2,3,4,5].includes(data.version)','[1,2,3,4,5,6].includes(data.version)')
splice('  const prepared = [];\n  for (const [k, pattern] of data.patterns.entries())','  for(const item of [...d.stickers,...','  const library101=await readBank101(data,byName);\n')
sub('return {prepared, pictures, additions, full, known};','return {library101, pictures, additions, full, known};')
sub('const {prepared,pictures,additions,full,known}','const {library101,pictures,additions,full,known}')
splice('  for (const stack of stacks) {\n    for (const old of stack.layers)','  PICS.clear();','  installBank101(library101);replaceStacks101(library101.prepared);\n')
# Editable names and race-safe local image uploads
sub('return { id: Ly.id, srcRev: Ly.srcRev, img,','return { id: Ly.id, label101:Ly.label101, srcRev: Ly.srcRev, img,')
sub('Object.assign(Ly, { origin: s.origin, from: s.from','Object.assign(Ly, { label101:s.label101, origin: s.origin, from: s.from')
sub('Object.assign(b, { srcRev: a.srcRev','Object.assign(b, { label101:a.label101, srcRev: a.srcRev')
sub('nm.textContent = `Layer ${i + 1}: ${srcName(Ly)}`;','nm.textContent = Ly.label101||`Layer ${i + 1}: ${srcName(Ly)}`;')
sub('function renderLayerList() {',"""function renderLayerList() {
  const name101=$('#layerName101');
  if(name101&&document.activeElement!==name101)name101.value=LA().label101||'';""")
sub('try { const img = await loadImg(URL.createObjectURL(file)); say(st, "");','const url=URL.createObjectURL(file);\n  try { const img = await loadImg(url); say(st, "");')
sub('picture couldn\'t be opened.", "bad"); return null; }','picture couldn\'t be opened.", "bad"); return null; }finally{URL.revokeObjectURL(url)}')
sub('const img = await readPicture(file, $("#uStatus"));\n  if (!img) return;', 'const before=LA(),ticket=gunWant,img=await readPicture(file,$("#uStatus"));\n  if(!img||LA()!==before||ticket!==gunWant)return;')
sub('const img = await readPicture(f, $("#lStatus")); if (img) addLayer("upload", img);','const ticket=gunWant,k=act,img=await readPicture(f,$("#lStatus")); if(img&&k===act&&ticket===gunWant)addLayer("upload",img);')
sub('const img = await readPicture(f, $("#stkHint"));\n    if (!img) return;','const ticket=gunWant,sel=state.sel,img=await readPicture(f,$("#stkHint"));\n    if(!img||ticket!==gunWant||sel!==state.sel)return;')
# GPU preview: identical projection, source diffuse and default finishes on the left.
sub('uniform mat4 uMVP, uMV; uniform float uGrain','uniform float uSource101; uniform mat4 uMVP, uMV; uniform float uGrain')
sub('varying float vGrain; uniform sampler2D uD,','uniform float uSource101; varying float vGrain; uniform sampler2D uD,')
sub('const U = {}; ["uMVP",','const U = {}; ["uSource101", "uMVP",')
sub('vPiece = aPiece;',"""vPiece = aPiece;
      if(uSource101>0.5){
        vGrain=0.;vFin=vec4(z==1?.36:z==2?.45:z==3?.4:.3,z==2?.55:z==4?.3:.1,0.,0.);
        vTint.a=0.;vZCol.a=0.;
      }""")
sub('  if (uZoneView > 0.5) col', '      if(uSource101>0.5){gl_FragColor=vec4(col,1.);return;}\n  if (uZoneView > 0.5) col')
sub('function drawFrame() {','function drawFrame(capture101=false) {')
sub('    gl.useProgram(prog);\n    gl.uniformMatrix4fv(U.uMVP,',"""    split101(gl,cv.width,cv.height,!capture101&&stage101.compare&&!paint.on,stage101.ratio,original=>{
    gl.useProgram(prog);gl.uniform1f(U.uSource101,original?1:0);
    gl.uniformMatrix4fv(U.uMVP,""")
sub('shine=fxLoc.map','shine=original?[]:fxLoc.map')
sub('[baseOv && baseOv.gi === cur.gi','[!original&&baseOv && baseOv.gi === cur.gi')
sub('gl.uniform1f(U.uHas,materialTex?1:0);','gl.uniform1f(U.uHas,!original&&materialTex?1:0);')
sub('pass<(partUI.open&&partUI.ids.size?2:1)','pass<(!original&&partUI.open&&partUI.ids.size?2:1)')
sub('for(const draw of shine)draw?.();paintHandles92();','for(const draw of shine)draw?.();\n    });paintHandles92();')
sub('drawFrame(); dirty = false;','drawFrame(true); dirty = stage101.compare;')
sub('    if (cache.has(i)) return cache.get(i);','    if(cache.has(i)){const hit=cache.get(i);cache.delete(i);cache.set(i,hit);return hit}')
sub('    cache.set(i, job);','    cache.set(i,job);job.catch(()=>{if(cache.get(i)===job)cache.delete(i)});')
sub('if(j===g.gi||!WS.guns[j]?.zone90)continue;','if(j===g.gi)continue;')
sub('...f,kind:k,media93:null,space:', '...f,hidden101:false,kind:k,media93:null,space:')
sub('...f,media93:src,kind:', '...f,hidden101:false,media93:src,kind:')
sub("...(key==='kind'?{media93:null}:{})","...(key==='kind'?{hidden101:false,media93:null}:{})")
sub('...last,scope:scope===','...last,hidden101:false,scope:scope===')
# Rotatable key and fill lights. Use the same temperature and exposure for both halves.
sub('uniform float uSource101; varying float vGrain;', 'uniform float uSource101; uniform vec4 uStudio101; varying float vGrain;')
sub('["uSource101", "uMVP",','["uStudio101", "uSource101", "uMVP",')
sub('      float d1 = max(dot(n, L1)',"""      mat2 rig=mat2(uStudio101.x,uStudio101.y,-uStudio101.y,uStudio101.x);
      L1.xy=rig*L1.xy;L2.xy=rig*L2.xy;
      float d1 = max(dot(n, L1)""")
sub('      if(uSource101>0.5){gl_FragColor',"""      col*=uStudio101.z*vec3(1.+.16*uStudio101.w,1.-.035*abs(uStudio101.w),1.-.19*uStudio101.w);
      if(uSource101>0.5){gl_FragColor""")
sub('gl.uniform1f(U.uSource101,original?1:0);',"""gl.uniform1f(U.uSource101,original?1:0);
    const angle=stage101.lightAngle*Math.PI/180,clean=capture101||stage101.compare||stage101.focus;
    gl.uniform4f(U.uStudio101,Math.cos(angle),Math.sin(angle),stage101.exposure/100,stage101.warmth/100);""")
# Hide editing-only overlays and hit targets while inspecting a clean surface.
sub('gl.uniform1f(U.uZoneView, zoneView ? 1 : 0);','gl.uniform1f(U.uZoneView, !clean&&zoneView ? 1 : 0);')
sub("gl.uniform1f(U.uChannel,+$('#matView').value);","gl.uniform1f(U.uChannel,clean?0:+$('#matView').value);")
sub('pass<(!original&&partUI.open','pass<(!clean&&partUI.open')
sub('gl.uniform1f(U.uSolo,pass);','gl.uniform1f(U.uSolo,clean?-1:pass);')
sub('.rg;float hov=flag.r;','.rg;if(uSolo<0.)flag=vec2(0.);float hov=flag.r;')
sub("if(e.button!==0||e.altKey||e.target!==$('#gl')","if(stage101.compare||stage101.focus||e.button!==0||e.altKey||e.target!==$('#gl')")
sub('painting = (e.shiftKey && api.mode === "zones"', 'painting = (!stage101.compare&&!stage101.focus&&e.shiftKey && api.mode === "zones"')
sub('if (!e.altKey && ptrs.has(e.pointerId)', 'if ((api.mode==="paint"||!(stage101.compare||stage101.focus))&&!e.altKey && ptrs.has(e.pointerId)')
sub('if (api.mode !== "view" && e.pointerType === "mouse")','if (!stage101.focus&&!stage101.compare&&api.mode !== "view" && e.pointerType === "mouse")')
sub('  viewer.mode = "paint";','  stage101.compare=false;$("#wipe101").hidden=true;$("#compare101").setAttribute("aria-pressed","false");\n  viewer.mode = "paint";')
sub('    size();\n    const M = matrices(); last = M;', '    if(!capture101)size();\n    const M = matrices(); last = M;')
sub('});paintHandles92();','});if(!capture101)paintHandles92();')
splice('      drawFrame(true); dirty = stage101.compare;','    setMaterial(img){',"""      const c=mk(w,h),x=c.getContext('2d'),prev=[cv.width,cv.height];
      try{
        // Render at export resolution, even on a small or portrait screen.
        cv.width=w;cv.height=h;drawFrame(true);
        background101(x,w,h);x.drawImage(cv,0,0,w,h);
        return c
      }finally{
        cv.width=prev[0];cv.height=prev[1];dirty=pickDirty=true;drawFrame()
      }
    },
""")
splice('  $("#shotBtn").onclick =','  $("#detailBtn").onclick',"""  $("#shotBtn").onclick=async()=>{
    const c=viewer.capture(1600,1000);if(!c)return;
    const filename=slug($("#sName").value||"camo")+"-"+slug(gunName())+"-view.png";
    if(LB||cap.downloads)return savePng(c,filename,true);
    try{saveWorkshopFile(filename,await toBlob(c,"image/png"),"image/png")}
    catch{savePng(c,filename,true)}
  };
""")
sub('nm.textContent = Ly.label101||','if(Ly.label101)nm.translate=false;nm.textContent = Ly.label101||')
sub('viewer.setHover([]); viewer.dirty(); } });','viewer.setHover([]); viewer.dirty(); } }).catch(()=>{if(my===gunWant){$("#glLoading").hidden=false;$("#glLoading").textContent=t100("openFailed")}});')
sub('if(!partUI.open||e.button!==0||e.altKey||!spread90)return;', 'if(stage101.compare||stage101.focus||!partUI.open||e.button!==0||e.altKey||!spread90)return;')
# Effects
splice(' box.replaceChildren();a.forEach((item,i)=>{'," $('#add93').disabled",' manageFX101(box,a);\n')
sub('if(!f||spread90||cur.gi!==state.gun)return;','if(!f||f.hidden101||spread90||cur.gi!==state.gun)return;')
sub("mode==='fx'&&f&&!ui91.arm","mode==='fx'&&f&&!f.hidden101&&!ui91.arm")
sub('if(cur&&!spread90&&anim91().fx&&!document.hidden&&','if(cur&&!spread90&&!document.hidden&&anim91().fx&&slots93().some(f=>!f.hidden101)&&')
sub('edit91({fx:{...a[0],angle:', 'edit91({fx:{...a[0],hidden101:false,angle:')
sub("if(f)edit91({fx:{...f,kind:'pcf',","if(f)edit91({fx:{...f,hidden101:false,kind:'pcf',")
sub(' function loop(){\n  if(!dlg.open)return;',file('transport.js')+' function loop(){\n  if(!dlg.open)return;')
sub('const src=sprite97(l);if(!src.width||src.complete===false)return null;',
    'const src=sprite97(l);if(src.complete===false){pending101=true;return null}if(!src.width)return null;')
sub(' function loop(){\n  if(!dlg.open)return;\n  ctx.clearRect(0,0,640,380);', ''' let last101=null,lastTime101=-1,pending101=false;
 function loop(){
  if(!dlg.open)return;
  const time=picked?watch101.time():-1;
  if(last101===picked&&lastTime101===time&&!pending101){frame=requestAnimationFrame(loop);return}
  last101=picked;lastTime101=time;pending101=false;
  ctx.clearRect(0,0,640,380);''')
sub('const time=(performance.now()-start)/1000,points=','const points=')
sub('start=performance.now();apply.disabled=!picked?.layers.length;inspect(picked);','watch101.reset();apply.disabled=!picked?.layers.length;inspect(picked);')
sub('skipped=0,frame=0,start=0,loading=false','skipped=0,frame=0,loading=false')
sub('rows.forEach((r,i)=>{if((r.file+', 'rows.forEach((r,i)=>{if(watch101.accept(r)&&(r.file+')
sub('exit.ariaLabel=tr(8);dlg.showModal();if(!rows.length)', 'exit.ariaLabel=tr(8);watch101.resume();dlg.showModal();if(!rows.length)')
sub('b.dataset.w100===key&&!partUI.open','(b.dataset.space101||b.dataset.w100)===key&&!partUI.open')
sub('const name=gunName();heading.textContent=name;', 'const name=gunName();heading.textContent=name;patternUI101();')
sub('init();\ninstallArt();','\n'.join(file(f) for f in ['words.js','patterns.js','light.js','stage.js'])+'\ninit();\ninstallArt();')
sub('installWorkspace100();initCaps();','installWorkspace100();install101();initCaps();')
sub('<header class="top">','<style>\n'+file('studio.css')+'\n</style>\n<header class="top">')
s=s.replace('Workshop 0.100','Workshop 0.101').replace('Workshop_100','Workshop_101')
out=here/'Workshop_101.html' if source.parent!=root else root/'Workshop_101.html'
if '--check' in sys.argv:
 if read(out)!=s:raise SystemExit('Workshop_101.html is out of date')
else:out.write_bytes(s.encode())
print(out.name,sha256(s.encode()).hexdigest())
