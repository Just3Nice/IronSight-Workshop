"""Run the unpatched Workshop logic against synthetic assets in an isolated page.
Only the pinned script can be tested. No launcher, account, storage or network."""
from smoke import KIT, HERE, prepare
import zipfile,hashlib,base64,re,gzip

def check(b,path):
    with zipfile.ZipFile(path) as z:
        pages=[z.read(i) for i in z.infolist() if i.file_size==274661][:10]
    src=next(item for item in pages if hashlib.sha256(item).hexdigest()=='090cc74fb40398573ea0998ea4793b05d7392f262c114288da246fe85c10ad97')
    lines=src.decode().split('\n')
    engine=gzip.decompress(base64.b64decode(re.search('id="engine" data-hash="[^"]+">([^<]+)',(KIT/'Lab.html').read_text(encoding='utf-8')).group(1)))
    assert hashlib.sha256(engine).hexdigest()=='43d37a60c572798eacc585ec584a62eee7d330acb5de8646e52a8fae2c403534'
    # Match DOM and engine. Provide only a mock catalogue and a memory writer.
    page='<!doctype html><html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src blob: data:; connect-src blob: data:;">'
    page+='\n'.join(lines[:3]+lines[4:456])+'\n<script>'+engine.decode()+'</script>\n<script>'
    page+='\n'.join(lines[467:2718])+'\n'+(HERE/'before.js').read_text(encoding='utf-8')+'\n}</script></html>'
    init="""localStorage.setItem('rvww_seen','1');window.fetch=async()=>new Response('{"models":[],"camos":[]}');"""
    tab,errors=prepare(b,page,'reference.html',init)
    try:
        assert not errors,errors
        print('Pinned 0.13.1 · reproduced',tab.evaluate('window.before()'),flush=True)
        assert not errors,errors
    finally:tab.context.close()
