"""Build a separate, opt-in integrated editor. Stock Workshop_104.html remains unchanged."""
from pathlib import Path
import json,subprocess,sys,hashlib,re
here=Path(__file__).resolve().parent
root=here.parent
base=root/'Workshop_104.html'
assert base.exists(),'Run prepare.py first'
source=base.read_text(encoding='utf-8')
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
