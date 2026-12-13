from pathlib import Path
import sys,hashlib
here=Path(__file__).resolve().parent
root=here.parent
source=root/'Workshop_101.html'
if not source.exists():source=root/'v101'/'Workshop_101.html'
s=source.read_text(encoding='utf8')
def sub(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:75],s.count(a))
 s=s.replace(a,b)
def cut(a,b,new):
 i=s.index(a);sub(s[i:s.index(b,i)],new)
cut('function split101(','function installStage101()', (here/'state.js').read_text())
sub(' const maps97=new Map();',''' const maps97=new Map(),ext102=gl.getExtension("OES_vertex_array_object");
 const obj102=ext102?.createVertexArrayOES(),vao102=obj102?{ext:ext102,obj:obj102}:null;''')
sub("  try{\n  gl.useProgram(soft96);","  const restore=guard102(gl,vao102);\n  try{\n  gl.useProgram(soft96);")
cut('  gl.depthMask(true);gl.disable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ZERO);gl.bindTexture(gl.TEXTURE_2D,null);gl.disableVertexAttribArray(attr);','  }\n }\n const clock93=', '  restore();\n')
sub('const files94=new Map();',(here/'catalog.js').read_text()+'\nconst files94=new Map();')
sub('if(hash!==row.hash)throw Error(file.name);',"if(hash!==row.hash)throw Error('hash');")
sub('const g=JSON.parse(json);delete g.geo;g.id=row.id;return g',"const g=JSON.parse(json);if(g.parts?.length)delete g.geo;g.id=row.id;return g")
sub('let g=model(r);if(!g?.parts)g=importedModels.get(r.id)||await read94(r,files94.get(r.id));','const g=await previewData102(r,model);',2)
sub('if(!renderer)throw Error();await renderer.show(g);',"if(!renderer)throw Error('gpu');await renderer.show(g);")
sub('}catch{if(turn===rank)hint.textContent=t(12)}',"}catch(err){if(turn===rank)hint.textContent=reason102(err)+' · '+r.id}")
sub('if(!miniature)throw Error();',"if(!miniature)throw Error('gpu');")
sub("if(surface.getContext('webgl').isContextLost())throw Error();","if(ticket!==epoch||!box.open)continue;\n      if(surface.getContext('webgl').isContextLost())throw Error('lost');")
sub("}catch{if(ticket===epoch){b.querySelector('span').textContent='—';b.title=t(12)}}","""}catch(err){if(ticket===epoch){
     const why=reason102(err);b.querySelector('span').textContent='⚠ '+why;
     b.title=why+' · '+r.id;b.setAttribute('aria-label',r.name+' · '+why)
    }}finally{miniature?.reset()}""")
sub("surface.toDataURL('image/webp',.9));miniature.reset()", "surface.toDataURL('image/webp',.9))")
sub('img.src=g.d;await img.decode();if(token!==seq)return;',"""img.src=g.d;try{await img.decode()}catch{throw Error('image')}
 if(token!==seq)return;
 if(gl.isContextLost())throw Error('lost');""")
sub(' let G=decodeGeometry(g);gl.texImage2D',' let G;try{G=decodeGeometry(g)}catch{throw Error("shape")}gl.texImage2D')
sub(' canvas.ondblclick();\n }}',''' canvas.ondblclick();
 if(gl.isContextLost())throw Error("lost");
 if(gl.getError()!==gl.NO_ERROR)throw Error("render");
 }}''')
sub("function cancelCards(){epoch++;observer.disconnect();pending.clear()}","function cancelCards(){epoch++;observer.disconnect();pending.clear();miniature?.reset()}")
sub(" const observer=new IntersectionObserver(entries=>{",""" for(const cv of [surface,q('canvas')]){
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();++rank;cancelCards();hint.textContent=reason102(Error('lost'))});
  cv.addEventListener('webglcontextrestored',()=>{if(cv===surface)miniature=null;else renderer=null;if(box.open)draw()})
 }
 const observer=new IntersectionObserver(entries=>{""")
sub('WS.guns.some(g => g.id === v.id)) continue;', 'WS.guns.some(g => g.id === v.id || g.name === v.name)) continue;')
sub('if (WS.guns.some(g => g.name === e.name)) continue;', 'if (WS.guns.some(g => g.name === e.name || g.id === e.id)) continue;')
sub('const byName = new Map(data.models.map(g => [g.name,g]));','''const byName = new Map(data.models.map(g => [g.name,g]));
  requireProject(byName.size===data.models.length&&new Set(data.models.map(g=>g.id)).size===data.models.length);
  requireProject(!data.models.some(conflicts102));''')
sub('if(f.size!==r.bytes)throw Error();await read94(r,f);','if(f.size!==r.bytes||conflicts102(r))throw Error();await read94(r,f);')
sub(" WS.guns.push(model);fillGunMenu($('#gunMenu'));\n $('#gunFind')"," if(WS.guns.some(x=>x.id===model.id||x.name===model.name))throw Error(reason102(Error('duplicate')));\n WS.guns.push(model);fillGunMenu($('#gunMenu'));\n $('#gunFind')")
s=s.replace('Workshop 0.101','Workshop 0.102').replace('Workshop_101','Workshop_102')
out=source.parent/'Workshop_102.html' if source.parent==root else here/'Workshop_102.html'
if '--check' in sys.argv:
 assert out.read_text(encoding='utf8')==s
else:out.write_bytes(s.encode())
print(out.name,hashlib.sha256(s.encode()).hexdigest())
