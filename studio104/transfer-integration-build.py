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
patch("function rotateSrc(Ly) {\n  const t = mk(N), c = t.getContext(\"2d\");\n  c.translate(N, 0); c.rotate(Math.PI / 2); c.drawImage(Ly.src, 0, 0);\n  Ly.sctx.globalCompositeOperation = \"copy\"; Ly.sctx.drawImage(t, 0, 0); Ly.sctx.globalCompositeOperation = \"source-over\";\n  Ly.srcRev = rev();\n}","function rotateSrc(Ly) {\n  // A quarter-turn is an exact pixel permutation, not a resampling operation.\n  const input=Ly.sctx.getImageData(0,0,N,N);\n  const output=Ly.sctx.createImageData(N,N);\n  const src=new Uint32Array(input.data.buffer,input.data.byteOffset,N*N);\n  const dst=new Uint32Array(output.data.buffer,output.data.byteOffset,N*N);\n  for(let y=0;y<N;y++)for(let x=0;x<N;x++)dst[x*N+(N-1-y)]=src[y*N+x];\n  Ly.sctx.putImageData(output,0,0);\n  Ly.srcRev=rev();\n}")
patch("  Ly.sctx.imageSmoothingEnabled = true;\n  Ly.sctx.globalCompositeOperation = \"copy\"; Ly.sctx.drawImage(img, 0, 0, N, N); Ly.sctx.globalCompositeOperation = \"source-over\";\n  for (let i = 0; i < rot; i++) rotateSrc(Ly);","  // Normalize the decode/resize in a fresh read-heavy context before writing\n  // to a possibly previously used live layer. No retained per-camo atlas.\n  const raster=mk(N), ctx=raster.getContext(\"2d\",{willReadFrequently:true});\n  ctx.imageSmoothingEnabled=true;\n  ctx.drawImage(img,0,0,N,N);\n  Ly.sctx.putImageData(ctx.getImageData(0,0,N,N),0,0);\n  Ly.sctx.imageSmoothingEnabled=true;\n  for(let i=0;i<rot;i++)rotateSrc(Ly);")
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
