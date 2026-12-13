from pathlib import Path
import sys,hashlib
here=Path(__file__).resolve().parent
root=here.parent
source=root/'Workshop_102.html'
if not source.exists():source=root/'v102'/'Workshop_102.html'
s=source.read_text(encoding='utf8')
def file(f):return (here/f).read_text(encoding='utf8')
def sub(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:80],s.count(a))
 s=s.replace(a,b)
def section(a,b):
 i=s.index(a);return s[i:s.index(b,i)]
def cut(a,b,new):sub(section(a,b),new)
# Share shader sources, texture construction and normal generation with the editor.
sub('uniform float uSource101; uniform vec4 uStudio101;','uniform float uRaw103; uniform float uSource101; uniform vec4 uStudio101;')
sub('vec3 base = texture2D(uD, vUv).rgb;','vec3 base = texture2D(uD, vUv).rgb; if(uRaw103>.5){gl_FragColor=vec4(base,1.);return;}')
shared=''
for start,end,name,keys in [('  const VS = `attribute vec3 aPos;', '  const PVS =','surface103','VS,FS,derivs'),('  const aniso = gl.getExtension','  // wear noise','textures103','makeTex,nmFromDiffuse,aniso'),('  const mul = (a, b) => { const o = new Float32Array(16);','  function inv4','matrix103','mul,rx,ry,tr,sc,persp')]:
 block=section(start,end)
 sub(block,'  const {'+keys+'}='+name+'(gl);\n'+('  let materialTex=null;\n' if name=='textures103' else ''))
 shared+='function '+name+'(gl){\n'+block.replace('  let materialTex=null;','')+'return {'+keys+'}\n}\n'
cut('function preview94(canvas){','const zipCRC98=',shared+file('preview.js').replace('// CAMERA',section('  function matrices() {','  function drawFrame(')))
sub('function install94(){',file('zip.js')+'\nfunction install94(){')
sub(' </style><header><strong id="title94">',file('style.css')+' </style><header><strong id="title94">')
sub(" const group=q('#group95');",file('library.js')+" const group=q('#group95');")
sub("const turn=++rank;chosen=r;", """const turn=++rank;renderer?.reset();chosen=r;lastId=r.id;refresh103();q('#facts103').textContent='';""")
sub("await renderer.show(g);if(turn===rank)hint.textContent=t(7)", """const info=await renderer.show(g,raw);
   if(turn===rank&&info){
    renderer.mode(raw);hint.textContent=t(7);
    q('#facts103').textContent=[info.width+' × '+info.height,info.triangles+' △',tx(info.normal?'normal':'derived')].join('  ·  ');
    passed.add(r.id);fail.delete(r.id);refresh103()
   }""")
sub("if(turn===rank)hint.textContent=reason102(err)+' · '+r.id","if(turn===rank){fail.set(r.id,err.message);hint.textContent=reason102(err)+' · '+r.id;refresh103()}")
sub("thumbnails.set(r.id,surface.toDataURL('image/webp',.9))","""if(thumbnails.size>=96)thumbnails.delete(thumbnails.keys().next().value);
      thumbnails.set(r.id,surface.toDataURL('image/webp',.9));passed.add(r.id)""")
sub("const why=reason102(err);b.querySelector","fail.set(r.id,err.message);if(chosen===r)refresh103();const why=reason102(err);b.querySelector")
cut(" for(const cv of [surface,q('canvas')])"," const observer=new IntersectionObserver(entries=>", """ const lost103=new Set();
 for(const cv of [surface,q('canvas')]){
  cv.addEventListener('webglcontextlost',event=>{
   event.preventDefault();lost103.add(cv);
   delete cv.dataset.ready;
   if(cv===surface){
    cancelCards();miniature=null;thumbnails.clear()
   }else{
    ++rank;renderer?.reset();renderer=null;
    go.disabled=true;hint.textContent=reason102(Error('lost'))
   }
   cv.onpointerdown=cv.onpointermove=cv.onwheel=cv.ondblclick=null
  });
  cv.addEventListener('webglcontextrestored',()=>{
   lost103.delete(cv);
   if(!box.open)return;
   if(cv===surface){
    for(const b of list.querySelectorAll('button:enabled'))observer.observe(b)
   }else{
    const b=list.querySelector('button.active');
    if(b&&chosen)pick(chosen,b)
   }
  })
 }
""")
sub("if(pumping)return;", "if(pumping||lost103.has(surface))return;")
sub("if(turn!==rank)return;\n   go.disabled=false;", """if(turn!==rank)return;
   if(lost103.has(stage)){hint.textContent=reason102(Error('lost'));return}
   go.disabled=false;""")
sub("if(!b.isConnected||b.querySelector('img'))return;", "if(!b.isConnected)return;")
sub('if(!e.isIntersecting||!b.isConnected)','if(!box.open||!e.isIntersecting||!b.isConnected||!list.contains(b))')
cut('  const term=search.value.trim().toLowerCase(),items=rows94.filter',' q(\'#folder94\').onclick',"""  const term=search.value.trim().toLowerCase(),items=rows94.filter(r=>matches103(r,term));
  if(pressed(rec))items.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
  q('nav span').textContent=items.length+' / '+rows94.length;
  q('#facts103').textContent='';refresh103();
  let selected=null;
  for(const r of items){
   const b=document.createElement('button'),frame=document.createElement('span'),id=document.createElement('small');
   b.disabled=!ready(r);b.dataset.id=r.id;b.classList.toggle('star103',stars.has(r.id));
   frame.textContent=b.disabled?(bad.has(r.id)?reason102(Error(bad.get(r.id))):tx('absent')):'…';
   id.textContent=r.id;b.title=category(r)+' · '+r.file;
   b.append(frame,r.name,id);b.onclick=()=>pick(r,b);list.append(b);
   if(!b.disabled){if(!lost103.has(surface))observer.observe(b);if(r.id===lastId)selected=b}
  }
  list.scrollTop=0;const first=selected||list.querySelector('button:enabled');
  if(first){first.click();list.scrollTop=Math.max(0,first.getBoundingClientRect().top-list.getBoundingClientRect().top-5)}
  else hint.textContent=items.length?t(8):t(13)
 }
""")
sub("const found=new Map(files.map(f=>[f.name,f]));skipped=0;q('#folder94').disabled=true;", """const found=new Map(),duplicates=new Set();
  for(const f of files){if(found.has(f.name))duplicates.add(f.name);found.set(f.name,f)}
  skipped=0;zip.disabled=q('#folder94').disabled=true;bad.clear();""")
sub("try{if(f.size!==r.bytes||conflicts102(r))throw Error();await read94(r,f);files94.set(r.id,f)}catch{skipped++}", """try{
     if(duplicates.has(f.name)||conflicts102(r))throw Error('duplicate');
     if(f.size!==r.bytes)throw Error('hash');
     await read94(r,f);files94.set(r.id,f);fail.delete(r.id);thumbnails.delete(r.id)
    }catch(e){bad.set(r.id,e.message);skipped++}""")
sub('files94.delete(r.id);skipped++;continue','bad.set(r.id,"shape");files94.delete(r.id);skipped++;continue')
sub("fillGunMenu($('#gunMenu'));syncGunMenu(state.gun);report();draw();","fillGunMenu($('#gunMenu'));syncGunMenu(state.gun);report();if(box.open)draw();")
sub("}finally{q('#folder94').disabled=false}","}finally{zip.disabled=q('#folder94').disabled=false}")
sub("if(await selectGun(WS.guns.indexOf(model(r))))box.close();","if(await selectGun(WS.guns.indexOf(model(r)))){remember103(r.id);box.close()}")
sub("btn.onclick=()=>{const cat=group.value;","btn.onclick=()=>{start103();const cat=group.value;")
cut('// Restore the caller\'s state even if an upload or a draw throws.','function installStage101()',file('state.js')+'\n')
cut('const viewer = (() => {','  const opts = { antialias:',file('recovery.js').removesuffix('}\n'))
sub('})();\n\n/* ---------- zones, finish, stickers:', '}\n\n/* ---------- zones, finish, stickers:')
sub('  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); $("#noGL").hidden = false; });',"""  api.online103=true;
  signal.addEventListener('abort',()=>{
   api.online103=false;maps97.clear();cache.clear();cur=null;ptrs.clear();hoverEv=null;
   if(painting)api.onPaintEnd?.();
  },{once:true});""")
events=section('  cv.addEventListener("pointerdown", e => {','  api.online103=true;')
sub(events,events.replace('cv.addEventListener(', 'listen('))
sub('  function frame() {','  function frame() {\n    if(signal.aborted)return;')
sub('  if (window.ResizeObserver) new ResizeObserver(() => { dirty = true; pickDirty = true; }).observe(cv);',"""  if(window.ResizeObserver){
   const ob=new ResizeObserver(()=>{dirty=pickDirty=true});ob.observe(cv);
   signal.addEventListener('abort',()=>ob.disconnect(),{once:true})
  }""")
sub('      return { gi: i, G, parts, dTex:', '      if(signal.aborted)return null;\n      return { gi: i, G, parts, dTex:')
sub('      if (want !== i) return false;', '      if (signal.aborted || !g || want !== i) return false;')
sub('        if(old===cur)return;', '        if(signal.aborted||!old||old===cur)return;')
sub('  if(!soft96||!f.spec96','  if(signal.aborted||!soft96||!f.spec96')
s=s.replace('Workshop 0.102','Workshop 0.103').replace('Workshop_102','Workshop_103')
out=(root if source.parent==root else here)/'Workshop_103.html'
if '--check' in sys.argv:assert out.read_text(encoding='utf8')==s
else:out.write_bytes(s.encode())
print(out.name,hashlib.sha256(s.encode()).hexdigest())
