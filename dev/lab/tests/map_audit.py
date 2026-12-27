"""Standalone Lab.html comparator. No installed pages, assets or network required."""
import argparse, io, json, struct, zipfile
from pathlib import Path
from smoke import KIT, browser_from, prepare, sync_playwright

def run(b,debug=None):
    page,errors=prepare(b,(KIT/'Lab.html').read_bytes(),'Lab.html')
    def capture(tag):
        if debug:debug.mkdir(exist_ok=True,parents=True);page.screenshot(path=debug/(tag+'.png'))
    def wait(expected):
        page.locator('#qa-actions:enabled').wait_for(state='attached')
        if expected=='invalid':
            assert page.locator('#qa-alert').inner_text() and not page.locator('#qa-save').is_visible()
            return
        real=page.locator('#qa-metrics .mm-summary').get_attribute('data-status',timeout=3000) if page.locator('#qa-metrics .mm-summary').count() else ''
        assert real==expected,(expected,real,page.locator('#qa-dialog').inner_text()[-750:])
        assert page.is_visible('#qa-stage')
        assert page.evaluate('''()=>{
          const view=document.getElementById("qa-view");
          return view.width>200&&view.height>100&&!view.closest("[hidden]");
        }''')
    def report():
        with page.expect_download() as dl:page.click('#qa-save')
        raw=dl.value.path().read_bytes()
        assert all(x not in raw for x in (b'block-A',b'private-name',b'.glb',b'base64',b'#ff0000'))
        return json.loads(raw)
    def pick(items,expected):
        page.locator('#qa-files').set_input_files([dict(name=n,buffer=v,mimeType='application/octet-stream') for n,v in items])
        wait(expected)
    def pair(source):
        with zipfile.ZipFile(source) as z:
            return [z.read(next(i for i in z.namelist() if i.endswith(k))) for k in ('.map.json','.glb')]
    def modify(glb,op):
        n=struct.unpack_from('<I',glb,12)[0]
        data=json.loads(glb[20:20+n])
        op(data)
        raw=json.dumps(data,separators=(',',':')).encode()
        raw+=b' '*(-len(raw)%4)
        return glb[:8]+struct.pack('<II',len(glb)-n+len(raw),len(raw))+glb[16:20]+raw+glb[20+n:]
    try:
        page.click('#open-audit')
        for key,expected in [('group','partial'),('L','passed'),('cut','passed')]:
            page.click('#qa-demo-'+key)
            wait(expected);capture('qa-'+key)
            result=report()
            assert result['status']==expected
            if key=='group':
                assert result['checked']==6 and result['unchecked']==3
            else:
                assert result['top']['ok'] and result['top']['total']==(7 if key=='L' else 8)
            with page.expect_download() as d:page.click('#qa-example')
            assert d.value.path().read_bytes()==(KIT/'examples/map'/(key+'-export.zip')).read_bytes()
            page.click('#qa-reset');page.click('#qa-edges')
        page.select_option('#qa-template','L')
        wait('failed');assert not report()['top']['ok']
        page.select_option('#qa-template','')
        wait('passed')
        src=KIT/'examples/map/cut-export.zip'
        doc,buf=pair(src)
        pick([('export.zip',src.read_bytes())],'passed')
        def inputs(raw,source=doc):
            return [('sample.map.json',source),('map.glb',raw)]
        pick(inputs(buf),'passed')
        def shift(d):
            # Change the mesh, keep the project and node metadata intact.
            n=next(n for n in d['nodes'] if 'mesh' in n)
            assert 'matrix' in n
            n['matrix'][12]+=.025
        pick(inputs(modify(buf,shift)),'failed')
        error=report()['errors'][0]
        assert error['kind']=='world' and error['row'] and abs(error['delta']-.025)<1e-5,error
        page.click('#qa-focus')
        capture('qa-shift')
        d=json.loads(doc);d['objects'][0]['name']='private-name'
        d['objects'][0]['color']='#ff0000'
        pick(inputs(buf,json.dumps(d).encode()),'failed');assert report()['errors'][0]['kind']=='colour'
        for broken in (
          buf[:-4],modify(buf,lambda g:g['nodes'][0].update(children=[0])),
          modify(buf,lambda g:g['buffers'][0].update(uri='https://example.invalid/no')),
          modify(buf,lambda g:g['accessors'][0].update(count=4294967295)),
          modify(buf,lambda g:g['nodes'][0].update(skin=0)),
          modify(buf,lambda g:g['meshes'][0]['primitives'][0].update(mode=3))):
            pick(inputs(broken),'invalid')
        pick(inputs(buf,b'{"version":2,'+doc[1:]),'invalid')
        src=KIT/'examples/map/L-export.zip'
        pick([('new.zip',src.read_bytes())],'passed')
        group,glb=pair(KIT/'examples/map/group-export.zip')
        data=json.loads(group);data['objects'].reverse()
        pick(inputs(glb,json.dumps(data).encode()),'partial')
        assert report()['reordered']
        for i in range(5):
            page.click('#qa-exit')
            page.select_option('#language',index=i)
            page.set_viewport_size({'width':680 if i%2 else 1260,'height':780})
            page.click('#open-audit');page.click('#qa-demo-L')
            wait('passed')
            assert page.evaluate('''()=>{
              const d=document.getElementById('qa-dialog');
              return d.scrollWidth<=d.clientWidth+2&&document.body.scrollWidth<=innerWidth+2;
            }'''),i
        assert not errors,errors
        print('PASS standalone map checks, 3 ZIPs, 2-file input, 25 mm shift, wrong colour, invalid seam template, 7 corrupt copies, no leaks, 5 languages',flush=True)
    except Exception:
        capture('qa-error')
        print(page.locator('#qa-dialog').inner_text()[-440:],errors,flush=True)
        raise
    finally:page.context.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--debug',type=Path)
    args=ap.parse_args()
    with sync_playwright() as pw:
        browser=browser_from(pw)
        try:run(browser,args.debug)
        finally:browser.close()
