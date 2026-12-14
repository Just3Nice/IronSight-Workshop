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
