"""Build a separate, opt-in integrated editor. Stock Workshop_104.html remains unchanged."""
from pathlib import Path
import json,subprocess,sys,hashlib,re
here=Path(__file__).resolve().parent
root=here.parent
base=root/'Workshop_104.html'
assert base.exists(),'Run prepare.py first'
source=base.read_text(encoding='utf-8')
# Only the opt-in integrated build changes history retention.
history=(here/'ink-history-budget.cjs').read_text(encoding='utf-8')
pattern=r'function trimInk\(\)\{\n.*?\n\}\nfunction recordInk\(\)'
assert len(re.findall(pattern,source,re.S))==1,'History implementation changed'
source=re.sub(pattern,lambda m:history+'\nfunction trimInk(){\n return InkHistoryBudget104.trim(currentSurface().layers,paint.undo,paint.redo);\n}\nfunction recordInk()',source,count=1,flags=re.S)
def patch(a,b):
 global source
 assert source.count(a)==1,'History anchor changed: '+a[:80]
 source=source.replace(a,b,1)
patch('s.selected=item.selected;editInk();','s.selected=item.selected;trimInk();editInk();')
patch('ctx.putImageData(img,x,y);\n  projectImages.delete(layer[target]);','ctx.putImageData(img,x,y);\n  trimInk();\n  projectImages.delete(layer[target]);')
# Stage 29: stabilize the opt-in raster paths; stock editor remains unchanged.
patch("function rotateSrc(Ly) {\n  const t = mk(N), c = t.getContext(\"2d\");\n  c.translate(N, 0); c.rotate(Math.PI / 2); c.drawImage(Ly.src, 0, 0);\n  Ly.sctx.globalCompositeOperation = \"copy\"; Ly.sctx.drawImage(t, 0, 0); Ly.sctx.globalCompositeOperation = \"source-over\";\n  Ly.srcRev = rev();\n}","function rotateSrc(Ly) {\n  // A quarter-turn is an exact pixel permutation, not a resampling operation.\n  const input=Ly.sctx.getImageData(0,0,N,N);\n  const output=Ly.sctx.createImageData(N,N);\n  const src=new Uint32Array(input.data.buffer,input.data.byteOffset,N*N);\n  const dst=new Uint32Array(output.data.buffer,output.data.byteOffset,N*N);\n  for(let y=0;y<N;y++)for(let x=0;x<N;x++)dst[x*N+(N-1-y)]=src[y*N+x];\n  Ly.sctx.putImageData(output,0,0);\n  Ly.srcRev=rev();\n}\n// Revival must use the stock raster path; matching readback alone is insufficient.\nfunction rotateRevivalSrc104(Ly) {\n  const t = mk(N), c = t.getContext(\"2d\");\n  c.translate(N, 0); c.rotate(Math.PI / 2); c.drawImage(Ly.src, 0, 0);\n  Ly.sctx.globalCompositeOperation = \"copy\"; Ly.sctx.drawImage(t, 0, 0); Ly.sctx.globalCompositeOperation = \"source-over\";\n  Ly.srcRev = rev();\n}")
patch("  Ly.sctx.imageSmoothingEnabled = true;\n  Ly.sctx.globalCompositeOperation = \"copy\"; Ly.sctx.drawImage(img, 0, 0, N, N); Ly.sctx.globalCompositeOperation = \"source-over\";\n  for (let i = 0; i < rot; i++) rotateSrc(Ly);","  // Normalize the decode/resize in a fresh read-heavy context before writing\n  // to a possibly previously used live layer. No retained per-camo atlas.\n  const raster=mk(N), ctx=raster.getContext(\"2d\",{willReadFrequently:true});\n  ctx.imageSmoothingEnabled=true;\n  ctx.drawImage(img,0,0,N,N);\n  Ly.sctx.putImageData(ctx.getImageData(0,0,N,N),0,0);\n  Ly.sctx.imageSmoothingEnabled=true;\n  for(let i=0;i<rot;i++)rotateRevivalSrc104(Ly);")
# Keep generator/upload rotations exact; use the same Revival path for UI and import.
patch("pushUndo(snapStack(act)); rotateSrc(Ly);","pushUndo(snapStack(act)); if (Ly.origin === \"revival\") rotateRevivalSrc104(Ly); else rotateSrc(Ly);")
# Stage 39: never continue a stack on a previously used Canvas2D accumulator.
# The freshAccumulator experiment passed all 12 strict history/cold-stock comparisons
# in each of Chrome and Edge. Keep the signature fast path and below-layer preview cache.
# Stock Workshop_104.html is unchanged; the legacy stock raster is history-dependent.
patch("const acc = S.octx;\n  let start = 0;\n  if (S.pre.idx > 0 && S.pre.idx < L.length && sigs[S.pre.idx] === S.pre.sig) { start = S.pre.idx; copyInto(acc, S.preC); }\n  else clearTile(acc);","/* IRC2_STAGE39_CANONICAL_ACCUMULATOR */\n  S.out=mk(N); S.octx=S.out.getContext(\"2d\",SW); S.preC=mk(N); S.prectx=S.preC.getContext(\"2d\",SW); S.pre={idx:-1,sig:\"\"};\n  const acc=S.octx; const start=0; clearTile(acc);")
# Stage 25: guard only the opt-in editor's original recipe encoder.
guard=(here/'irc2-export-guard.cjs').read_text(encoding='utf-8')
live="""
var irc2Last104=[],irc2Revision104=0,irc2RequestSerial104=0;
function irc2Invalidate104(){
 ++irc2Revision104;++codeGen;irc2Last104=[];
 $("#code").value="";$("#copyCode").disabled=true;
 clearTimeout(codeTimer);codeTimer=setTimeout(showCode,140);
}
function irc2LiveAudit104(){
 if(stacks.some(s=>s.layers.some(l=>genTimers.has(l.id))))return {candidate:false,json:null,blockers:['Quick Preview: waiting for full-resolution generator']};
 return irc2Audit104({stacks,design,surfaces,bank:bank101,model:WS.guns[state.gun],canZip,
 points:maskPoints(),pointLimit:MASK_PTS,layerLimit:MAX_LAYERS,recipeObject:designObj,parseDesign,
 finish:['sName','sCredit','sNote'].some(id=>document.getElementById(id)?.value)});
}
"""
patch('async function currentCode() {\n  const o = designObj();\n  if (!o || !canZip) return "";\n  return "IRC2-" + await deflate(JSON.stringify(o));\n}',guard+'\n'+live+"""
async function irc2Request104(compress){
 const revision=irc2Revision104, serial=++irc2RequestSerial104;
 const result=await irc2EncodeChecked104(irc2LiveAudit104,compress);
 if(revision!==irc2Revision104)return '';
 if(serial===irc2RequestSerial104)irc2Last104=result.blockers;
 return result.code;
}
async function currentCode(){return irc2Request104(deflate);}
""")
patch('function codeBlockers() {\n  const bad = [];','function codeBlockers() {\n  const bad = [...new Set([...irc2LiveAudit104().blockers,...irc2Last104])];')
patch("function markProject() {\n  if (!projectEnabled) return;","function markProject(invalidate=true) {\n  if(invalidate)irc2Invalidate104();\n  if (!projectEnabled) return;")
patch("function changed() {          // something in a layer changed: redraw once per frame\n  if (frameQueued) return;","function changed() {          // invalidate export immediately, redraw once per frame\n  irc2Invalidate104();\n  if (frameQueued) return;")
patch("refreshThumbs(); queueCode(); showFrom(); requestBake();","refreshThumbs(); queueCode(false); showFrom(); requestBake();")
patch("function queueCode() { if (projectDirty) markProject(); clearTimeout(codeTimer); codeTimer = setTimeout(showCode, 140); }","function queueCode(invalidate=true) { if(invalidate)irc2Invalidate104(); if (projectDirty) markProject(false); clearTimeout(codeTimer); codeTimer = setTimeout(showCode, 140); }")
patch("const v = await currentCode(), st = $(\"#codeStatus\");\n    if (!v) return;","const revision=irc2Revision104,v = await currentCode(), st = $(\"#codeStatus\");\n    if (!v||revision!==irc2Revision104) return;")
patch('const el = $("#code"); el.focus(); el.select(); say(st, "Selected:', 'if(revision!==irc2Revision104)return; const el = $("#code"); el.value=v; el.focus(); el.select(); say(st, "Selected:')
patch('l.label101=value;renderLayerList()','l.label101=value;renderLayerList();queueCode()')

# Stage 32: stage both source stacks and reject dropped external references.
patch("async function parseCode(str) {\n  const s = String(str || \"\").trim();\n  let m = /^IRC1-([A-Za-z0-9_-]{4,600})$/.exec(s);\n  if (m) {\n    let o; try { o = JSON.parse(unb64u(m[1])); } catch (e) { return null; }\n    const a = parseLayer(o);\n    return a ? { ver: 1, a } : null;\n  }\n  m = /^IRC2-([A-Za-z0-9_-]{4,40000})$/.exec(s);\n  if (!m || !canZip) return null;\n  try {\n    const o = JSON.parse(await inflate(m[1]));\n    // the guns its zones and stickers are on load first\n    if (o && typeof o === \"object\") await loadGunsNamed([...Object.keys(o.o && typeof o.o === \"object\" ? o.o : {}),\n      ...(Array.isArray(o.k) ? o.k.map(q => Array.isArray(q) ? q[0] : null).filter(x => typeof x === \"string\") : [])]);\n    return parseDesign(o);\n  } catch (e) { return null; }\n}\nasync function applyCode(c, push = true) {\n  if (push) pushUndo(snapStack(0), snapStack(1), snapDesign());\n  let ok;\n  if (c.ver === 1) {\n    design = defaultDesign(true);\n    ok = await loadStack(0, [c.a]);\n  } else {\n    design = { zones: c.zones, over: c.over, stickers: c.stickers, blend: c.blend };\n    ok = (await Promise.all([loadStack(0, c.a), loadStack(1, c.b)])).every(Boolean);\n  }\n  state.sel = -1; state.arm = null;\n  designChanged();\n  return ok;\n}\n","// Stage 32: preflight external codes before replacing live layers.\nlet irc2ImportSerial104=0,irc2ApplySerial104=0;\nfunction irc2ImportStamp104(){\n return [irc2Revision104,gunWant,state.gun,...stacks.flatMap(S=>[S.tok,...S.layers.flatMap(l=>[l.id,l.tok])])].join(':');\n}\nfunction irc2Refs104(o){\n if(!o||typeof o!=='object'||Array.isArray(o))return null;\n if(![undefined,3].includes(o.v))return null;\n if(o.o!==undefined&&(!o.o||typeof o.o!=='object'||Array.isArray(o.o)))return null;\n if(o.k!==undefined&&(!Array.isArray(o.k)||o.k.length>MAX_STK*WS.guns.length||o.k.some(q=>!Array.isArray(q)||q.length!==10||typeof q[0]!=='string')))return null;\n const names=[...new Set([...Object.keys(o.o||{}),...(o.k||[]).map(q=>q[0])])];\n if(names.some(n=>!WS.guns.some(g=>g.name===n)))return null;\n return names;\n}\nfunction irc2RefsValid104(o,names){\n if(names.some(n=>WS.guns.find(g=>g.name===n).lazy))return false;\n for(const [name,rows] of Object.entries(o.o||{})){\n  const G=WS.guns.find(g=>g.name===name),seen=new Set();\n  if(!Array.isArray(rows)||rows.length>G.pieces.length)return false;\n  for(const q of rows){\n   if(!Array.isArray(q)||q.length!==2||!isInt(q[0],0,G.pieces.length-1)||!isInt(q[1],0,3)||seen.has(q[0]))return false;\n   seen.add(q[0]);\n  }\n }\n const counts=new Map();\n for(const q of o.k||[]){\n  const G=WS.guns.find(g=>g.name===q[0]);\n  if(!isInt(q[3],0,G.parts.length-1)||!isInt(q[1],0,STK.length-1)||STK[q[1]][0]==='picture')return false;\n  const count=(counts.get(q[0])||0)+1;if(count>MAX_STK)return false;counts.set(q[0],count);\n }\n return true;\n}\nasync function parseCode(str){\n const s=String(str||'').trim();\n let m=/^IRC1-([A-Za-z0-9_-]{4,600})$/.exec(s);\n if(m){try{const a=parseLayer(JSON.parse(unb64u(m[1])));return a?{ver:1,a}:null;}catch{return null;}}\n m=/^IRC2-([A-Za-z0-9_-]{4,40000})$/.exec(s);\n if(!m||!canZip)return null;\n try{\n  const o=JSON.parse(await inflate(m[1])),names=irc2Refs104(o);\n  if(!names)return null;\n  // Validate all non-reference fields before model downloads.\n  const core={...o};delete core.o;delete core.k;\n  if(!parseDesign(core))return null;\n  await loadGunsNamed(names);\n  if(!irc2RefsValid104(o,names))return null;\n  const parsed=parseDesign(o);\n  return parsed&&parsed.stickers.length===(o.k||[]).length?parsed:null;\n }catch{return null;}\n}\nasync function applyCode(c,push=true){\n if(!c||![1,2,3].includes(c.ver))return false;\n const serial=++irc2ApplySerial104,stamp=irc2ImportStamp104();\n const groups=c.ver===1?[[c.a]]:[c.a,c.b];\n let staged;\n try{\n  staged=groups.map((recs,k)=>recs.map(()=>newLayer(k)));\n  await Promise.all(staged.flatMap((layers,k)=>layers.map((l,i)=>loadLayer(l,groups[k][i]))));\n  if(staged.some(layers=>layers.some(l=>!l.recipe)))return false;\n }catch{return false;}\n if(serial!==irc2ApplySerial104||stamp!==irc2ImportStamp104())return false;\n // Capture undo only when all source layers have loaded.\n if(push)pushUndo(snapStack(0),snapStack(1),snapDesign());\n for(const [k,L] of staged.entries()){\n  const S=stacks[k];++S.tok;\n  for(const l of S.layers){++l.tok;clearGenTimer(l);}\n  S.layers=L;S.sel=L.length-1;\n }\n design=c.ver===1?defaultDesign(true):{zones:c.zones,over:c.over,stickers:c.stickers,blend:c.blend};\n state.sel=-1;state.arm=null;\n syncLayerUI();designChanged();changed();\n return true;\n}\nasync function irc2Import104(raw,parse=parseCode){\n const serial=++irc2ImportSerial104,stamp=irc2ImportStamp104();\n // Even an invalid newer request supersedes an older staged import.\n ++irc2ApplySerial104;\n const c=await parse(raw);\n if(serial!==irc2ImportSerial104)return {status:'superseded',serial};\n if(stamp!==irc2ImportStamp104())return {status:'conflict',serial};\n if(!c)return {status:'invalid',serial};\n const ok=await applyCode(c);\n if(serial!==irc2ImportSerial104)return {status:'superseded',serial};\n return {status:ok?'loaded':'failed',serial,c};\n}\n")
patch("    const c = await parseCode(raw);\n    if (!c) { say(st, raw.length > 40005 ? \"That code is too long to be a camo code.\" : \"That isn't a camo code (they start with IRC2- or IRC1-).\", \"bad\"); return; }\n    say(st, \"Loading…\");\n    await applyCode(c);\n    const nl = c.ver === 3 ? c.a.length + c.b.length : 0;\n    say(st, c.ver === 1 ? \"Loaded an IRC1 code (one pattern on the main zone).\" : nl > 2 ? `Loaded (${c.a.length} + ${c.b.length} layers).` : \"Loaded.\", \"ok\"); $(\"#codeIn\").value = \"\";","    say(st, \"Loading…\");\n    const result=await irc2Import104(raw);\n    if(result.status==='superseded'||result.serial!==irc2ImportSerial104)return;\n    if(result.status!=='loaded'){\n      say(st, result.status==='invalid'?(raw.length>40005?\"That code is too long to be a camo code.\":\"Invalid or unsupported code, or a referenced model is unavailable.\"):\"Import cancelled: a source failed to load or the project changed. Current project retained.\", \"bad\");\n      return;\n    }\n    const c=result.c,nl=c.ver===3?c.a.length+c.b.length:0;\n    say(st,c.ver===1?\"Loaded an IRC1 code (one pattern on the main zone).\":nl>2?`Loaded (${c.a.length} + ${c.b.length} layers).`:\"Loaded.\",\"ok\");\n    if($(\"#codeIn\").value.trim()===raw)$(\"#codeIn\").value=\"\";")
assert re.search(r'aUv\s*/\s*1024(?:\.0+)?\b',source),'Verify renderer UV convention'
subprocess.run([sys.executable,str(here/'surface-reprojection-build.py')],check=True)
lab=(here/'surface-reprojection-lab.html').read_text(encoding='utf-8')
meta='<meta name="workshop-transfer-token" content="<!--BRIDGE_TOKEN104-->"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' blob:; style-src \'unsafe-inline\'; img-src data: blob:; worker-src blob:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">'
anchor='<meta charset="utf-8">'
assert lab.count(anchor)==1
lab=lab.replace(anchor,anchor+meta,1)
js=(here/'transfer-snapshot.cjs').read_text(encoding='utf-8')+'\nconst TRANSFER_LAB_HTML104='+json.dumps(lab,ensure_ascii=True).replace('<','\\u003c')+';\n'+(here/'transfer-integration.js').read_text(encoding='utf-8')
assert '</script' not in js.lower()
anchor='installWorkspace100();install101();initCaps();'
assert source.count(anchor)==1,'Editor startup scope changed'
out=root/'Workshop_104_transfer.html'
result=source.replace(anchor,anchor+'\n'+js+'\n',1)
out.write_text(result,encoding='utf-8')
print(out.name,hashlib.sha256(result.encode()).hexdigest())
