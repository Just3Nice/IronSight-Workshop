"""Drive the native Map Maker copy and collect only original geometric fixtures."""
import time
import argparse, base64, hashlib, io, json, math, zipfile
from pathlib import Path
from probe import probe
from smoke import browser_from, make, sync_playwright

RENDER = r'''async ([sceneName, bytes])=>{
  const T=THREE,M=Q.LabMap,group=sceneName==='group';
  const saved=bytes?null:M.frozenScene();
  const graph=saved?saved.root:await M.metrics.load(Uint8Array.from(atob(bytes),v=>v.charCodeAt(0)));
  // Never capture the editor, the game or the file picker. Only render these
  // synthetic meshes on their own, at a fixed angle with the same lighting.
  const ids=[];
  graph.traverse(o=>{if(o.userData.mapId)ids.push(o.userData.mapId);});
  if(ids.some(k=>!['block-A','block-B','steps','slope','ground','marker','A','B','flag','outline','panel','o1','o2'].includes(k)&&!/^o\d+$/.test(k)))throw Error('unrecognized scene');
  const scene=new T.Scene(),width=1000,height=624;
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height,false);renderer.outputEncoding=T.sRGBEncoding;
  scene.background=new T.Color(0x0f1924);
  const light=new T.HemisphereLight(0xe1f0ff,0x46556c,.50);
  const key=new T.DirectionalLight(0xfff4da,.67);
  key.position.set(-4,12,5);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  key.castShadow=true;key.shadow.bias=-.00035;key.shadow.normalBias=.012;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:40});key.shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(0xa5daff,.24);rim.position.set(5,4,-7);
  scene.add(light,key,rim,graph);
  const extra=[];
  const edgeMat=new T.LineBasicMaterial({color:0xe6fbff,transparent:true,opacity:.42});
  const shapes=[];
  graph.traverseVisible(o=>{if(o.isMesh)shapes.push(o);});
  for(const o of shapes){
    o.castShadow=!o.material.transparent;o.receiveShadow=true;
    const edges=new T.EdgesGeometry(o.geometry,32);
    extra.push(edges);o.add(new T.LineSegments(edges,edgeMat));
  }
  const span=group?12.8:4.4,ratio=width/height;
  const cam=new T.OrthographicCamera(-span*ratio*.5,span*ratio*.5,span*.5,-span*.5,.01,130);
  const target=group?new T.Vector3(0,1.04,0):new T.Vector3(2,.1,sceneName==='cut'?1:1.5);
  cam.position.copy(target).add(group?new T.Vector3(4.2,14,15):new T.Vector3(3,16,8));cam.lookAt(target);
  const grid=new T.GridHelper(60,group?60:120,0x3e5265,0x23354a);
  grid.position.y=group?-.29:-.035;
  scene.add(grid);
  renderer.render(scene,cam);
  const result=renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];
  for(const g of extra)g.dispose();edgeMat.dispose();grid.material.dispose();grid.geometry.dispose();
  if(saved)saved.dispose();else M.metrics.dispose(graph);
  renderer.dispose();renderer.forceContextLoss();
  return result;
}'''

def run(browser,output=None,debug=None):
    def fresh():
        page,errors=probe(browser,'map',None,'window.showSaveFilePicker=undefined;')
        page.set_viewport_size({'width':1410,'height':860})
        page.set_default_timeout(9000)
        return page,errors
    page,errors=fresh()
    def until(expr,arg=None):
        # evaluate directly via Playwright, never ask the app to eval a string.
        end=time.monotonic()+15
        while not page.evaluate(expr,arg):
            if time.monotonic()>=end:raise TimeoutError(expr)
            page.wait_for_timeout(60)
    def snap(name):
        if debug:
            debug.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=debug/(name+'.png'))
    def emit(name,raw):
        if output:
            output.mkdir(parents=True,exist_ok=True)
            (output/name).write_bytes(raw)
    def image(scene,stage,raw=None):
        data=base64.b64decode(page.evaluate(RENDER,[scene,base64.b64encode(raw).decode() if raw else None]))
        assert len(data)>12000
        emit(scene+'-'+stage+'.jpg',data)
        return hashlib.sha256(data).hexdigest()
    def doc():
        return page.evaluate('()=>{const v=Q.projectDoc();delete v.saved;return JSON.parse(JSON.stringify(v));}')
    def click(key):
        page.locator('#mm-'+key).click()
    def accept(key):
        click(key)
        until('!document.querySelector("#mm-modal").open && Q.LabMap.idle()')
        assert not page.locator('#dInfo').is_visible(),page.locator('#infoB').inner_text()[:200]
    def example(key):
        click('proof')
        accept('demo-'+key)
        until('Q.S.sel.length>0 && Q.LabMap.idle()')
    def read(key=''):
        click('proof')
        page.select_option('#mm-template',key)
        click('check')
        until('!!document.querySelector("#mm-summary .mm-status") || !document.querySelector(".mm-body").inert')
        assert page.locator('#mm-summary .mm-summary[data-status=passed]').count(),page.locator('#mm-modal').inner_text()[-360:]
        snap('inspect-'+(key or 'group'))
        with page.expect_download() as event:click('save-check')
        report=json.loads(event.value.path().read_bytes())
        assert report['status']=='passed' and report['checked']==report['visible']
        if key:assert report['top']['ok']
        click('cancel')
        return report
    def project(scene,stage):
        with page.expect_download() as event:page.evaluate('()=>Q.saveProject()')
        raw=event.value.path().read_bytes()
        current=json.loads(raw);current.pop('saved',None)
        assert current==doc()
        emit(scene+'-'+stage+'.map.json',raw)
        return current,raw
    def reload(scene):
        nonlocal page,errors
        saved,data=project(scene,'edited')
        edited=image(scene,'edited')
        assert not errors,errors
        page.context.close()
        page,errors=fresh()
        page.locator('#openFile').set_input_files({'name':'test.map.json','mimeType':'application/json','buffer':data})
        until('name=>Q.S.name===name&&Q.LabMap.idle()',arg=saved['name'])
        after,_=project(scene,'reopened')
        assert saved==after
        with page.expect_download() as event:page.evaluate('()=>Q.exportGlb()')
        archive=event.value.path().read_bytes()
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            assert not z.testzip()
            name=next(i for i in z.namelist() if i.endswith('.map.json'))
            raw=z.read(name)
            inner=json.loads(raw);inner.pop('saved',None)
            assert inner==saved
            emit(scene+'-exported.map.json',raw)
            report=json.loads(z.read('geometry-check.json'))
            assert report['status']=='passed'
            glb=z.read(next(i for i in z.namelist() if i.endswith('.glb')))
        emit(scene+'-export.zip',archive)
        exported=image(scene,'glb',glb)
        print('PASS map UI',scene,'save, fresh browser, ZIP project and reopened GLB. JPEG identical',edited==exported,flush=True)
        return {'proof':report,'sceneJPEG':edited,'glbJPEG':exported}
    def shift_corner():
        c=page.locator('#mm-modal [data-point="3"]').bounding_box()
        x,y=c['x']+c['width']/2,c['y']+c['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+53,y+7,steps=8);page.mouse.up()
    def distances(d):
        rows=[o['pos'] for o in d['objects'] if o.get('group')=='g1']
        return [math.dist(r,s)/100 for i,r in enumerate(rows) for s in rows[i+1:]]
    try:
        results={}
        example('group')
        snap('toolbar')
        start,_=project('group','original')
        image('group','original')
        for k,deg in [('X+',22.5),('Y−',31),('Z+',14.5)]:
            page.locator('input[type=number][aria-label*="°"]').fill(str(deg))
            page.get_by_role('button',name=k,exact=True).click()
        now=doc()
        assert start!=now and len(distances(now))==6
        assert max(abs(a-b) for a,b in zip(distances(now),distances(start)))<2e-7
        r=read()
        assert r['locked']==r['hidden']==1 and r['checked']==9
        results['group']={**reload('group'),'distancesBeforeM':distances(start),'distancesAfterM':distances(now)}
        example('L')
        start,_=project('L','original')
        image('L','original')
        page.keyboard.press('o')
        page.locator('#mm-place').wait_for(state='visible')
        assert '7 m²' in page.inner_text('#mm-area')
        snap('plan')
        shift_corner()
        assert '7 m²' not in page.inner_text('#mm-area')
        click('undo');assert '7 m²' in page.inner_text('#mm-area')
        click('redo');assert '7 m²' not in page.inner_text('#mm-area')
        accept('place')
        assert start!=doc()
        moved,_=project('L','moved')
        image('L','moved')
        page.click('#tUndo');assert start==doc()
        page.click('#tRedo');assert moved==doc()
        page.click('#tUndo');assert start==doc()
        top=read('L')['top']
        assert top['total']==7 and not top['outside'] and not top['overlap']
        results['L']={**reload('L'),'top':top}
        example('cut')
        single,_=project('cut','original')
        image('cut','original')
        page.keyboard.press('x');page.locator('#mm-split').wait_for(state='visible')
        snap('cut')
        page.select_option('#mm-axis','2');page.fill('#mm-offset','0')
        assert page.locator('#mm-split').is_disabled()
        page.select_option('#mm-axis','0')
        b=page.locator('#mm-modal .mm-plan').bounding_box()
        page.mouse.click(b['x']+b['width']*.63,b['y']+b['height']*.4)
        assert float(page.input_value('#mm-offset'))>220
        page.fill('#mm-offset','100')
        assert '2 + 6 = 8' in page.inner_text('#mm-halves')
        accept('split')
        split=doc()
        assert [o['size'][0] for o in split['objects']]==[1,3]
        page.click('#tUndo');assert single==doc()
        page.click('#tRedo');assert split==doc()
        top=read('cut')['top'];assert top['seam'] and top['total']==8
        results['cut']={**reload('cut'),'top':top}
        click('outlineName')
        for n in (2,65,3.1):
            page.fill('#mm-sides',str(n));click('round')
            assert '64' in page.inner_text('#mm-message')
        for n in (3,64):
            page.fill('#mm-sides',str(n));click('round')
            assert page.locator('#mm-modal [data-point]').count()==n
        click('triangle');page.check('#mm-wall');accept('place')
        assert doc()['objects'][-1]['rot']==[-90,0,0]
        click('outlineName');click('clear')
        b=page.locator('#mm-modal .mm-plan').bounding_box()
        for x,y in [(.2,.2),(.8,.2),(.8,.8),(.2,.8)]:
            page.mouse.click(b['x']+b['width']*x,b['y']+b['height']*y)
        assert page.locator('#mm-modal [data-point]').count()==4
        assert page.locator('#mm-place').is_enabled()
        page.keyboard.press('Escape')
        assert not page.locator('#mm-modal').is_visible()
        assert not errors,errors
        print('PASS map UI O / X, pointer, editing corners, layers of undo, side ranges, wall, cancel, measurements',flush=True)
        emit('measurements.json',(json.dumps(results,indent=2)+'\n').encode())
    except Exception:
        snap('failure')
        print('Map panel',page.locator('#mm-modal').inner_text()[-300:],errors,flush=True)
        raise
    finally:page.context.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--editors',type=Path,required=True)
    ap.add_argument('--out',type=Path)
    ap.add_argument('--debug',type=Path)
    args=ap.parse_args()
    with sync_playwright() as pw:
        browser=browser_from(pw)
        try:
            make(browser,args.editors.resolve())
            run(browser,args.out,args.debug)
        finally:browser.close()
