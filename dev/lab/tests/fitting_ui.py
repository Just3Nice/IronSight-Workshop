"""Use actual Chromium pointer/capture, ZIP downloads and a fresh browser context."""
import base64
import hashlib
import io
from pathlib import Path
import zipfile
from probe import probe

def run(browser,output=None):
    origin="window.showSaveFilePicker=undefined;"
    def fresh():
        page,errors=probe(browser,'skin',None,origin)
        page.set_viewport_size({'width':1430,'height':814})
        page.click('#fit-toggle')
        return page,errors
    page,errors=fresh()
    def tap(k):
        page.locator('#fit-'+k).click()
        page.locator('#fit-save:enabled').wait_for(state='attached')
        assert not page.locator('#fit-warning').inner_text(),page.locator('#fit-warning').inner_text()
    def stat():
        return page.evaluate('''()=>{
          let {Fitting:F,controls,cam,S}=Q,a=F.inspect();
          return {...F.stats(),hist:S.hist.length,drag:a.dragging,camera:controls.enabled,
            pos:cam.position.toArray(),tool:S.tool,axis:a.gizmo.axis,layers:Q.slot()?.layers.length};
        }''')
    def picture(k):
        # Capture only generated shapes. Do not include the editor, game assets
        # or local file names. Re-render synchronously before the buffer swap.
        data=page.evaluate('''async()=>{
          const {cam,canvas,renderView,Fitting:F}=Q;
          F.tool('');F.resetCamera();
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          renderView();
          return canvas.toDataURL('image/jpeg',.94).split(',')[1];
        }''')
        b=base64.b64decode(data)
        assert len(b)>10000,'empty render'
        if output:
            output.mkdir(parents=True,exist_ok=True)
            (output/('optic-'+k+'.jpg')).write_bytes(b)
        return hashlib.sha256(b).hexdigest()
    def download():
        with page.expect_download() as d:tap('save')
        data=d.value.path().read_bytes()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            assert not z.testzip() and len(z.namelist())==4
            assert 'placements.json' in z.namelist() and 'assembly.json' in z.namelist()
        return data
    def click_on(target):
        pos=page.evaluate('''which=>{
          const {Fitting:F,cam,canvas}=Q,s=F.inspect().session,r=canvas.getBoundingClientRect();
          const root=s[which].st.model.root;
          root.updateWorldMatrix(true,true);
          const box=new THREE.Box3().setFromObject(root),p=box.getCenter(new THREE.Vector3()).project(cam);
          return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2];
        }''',target)
        page.evaluate('''()=>{
          window.wasHighlighted=false;
          Q.canvas.addEventListener('pointerup',()=>{
            window.wasHighlighted=Q.scene.children.some(o=>o.isLineSegments&&o.userData.overlay)
              &&Q.scene.children.some(o=>o.isGroup&&o.userData.overlay&&o.children.length);
          },{once:true,capture:true});
        }''')
        page.mouse.click(*pos)
        assert stat()['current']==('optic' if target=='mod' else 'host'),stat()
        assert page.locator('#fit-'+stat()['current']).get_attribute('aria-pressed')=='true'
        assert page.evaluate('window.wasHighlighted'),target
    def handle(axis):
        # Locate a hit on the public picker, then use real mouse events, not
        # synthetic pointer dispatch or direct calls to change the transform.
        pt=page.evaluate('''want=>{
          const {Fitting:F,cam,canvas}=Q,{gizmo:g,socket}=F.inspect();
          cam.updateMatrixWorld(true);F.updateMatrix();g.updateMatrixWorld(true);
          const r=canvas.getBoundingClientRect(),p=socket.getWorldPosition(new THREE.Vector3()).project(cam);
          for(let k=0;k<36;k++)for(let i=0;i<24;i++){
            const a=Math.PI*2*k/36,d=25+3*i,dx=d*Math.cos(a),dy=d*Math.sin(a);
            const x=p.x+dx*2/r.width,y=p.y+dy*2/r.height;
            g.pointerHover({x,y,button:0});
            if(g.axis===want)return [r.left+(1+x)*r.width/2,r.top+(1-y)*r.height/2,dx,dy];
          }
        }''',axis)
        assert pt,(axis,stat())
        return pt
    def drag(mode,axis,cancel=False):
        if stat()['mode']!=mode:tap(mode)
        x,y,dx,dy=handle(axis)
        if mode=='rotate':delta=(dy*.35,-dx*.35)
        elif mode=='scale':delta=(dx*.16,dy*.16)
        else:delta=(17,2)
        page.mouse.move(x,y)
        old=stat()
        page.mouse.down()
        page.mouse.move(x+delta[0],y+delta[1],steps=4)
        v=stat()
        assert v['drag'] and not v['camera'] and v['axis']==axis,(mode,v)
        if cancel:page.keyboard.press('Escape')
        page.mouse.up()
        n=stat()
        assert n['camera'] and not n['drag'] and n['layers']==old['layers'] and n['pos']==old['pos'],(mode,old,n)
        assert (n['transform']==old['transform'])==cancel and n['hist']==old['hist']+(0 if cancel else 1),(mode,old,n)
        if not cancel:
            page.click('#tUndo')
            assert stat()['transform']==old['transform']
            page.click('#tRedo')
            assert stat()['transform']==n['transform']
    try:
        tap('arc');a=picture('01')
        tap('halo');b=picture('02')
        tap('paint');c=picture('03')
        assert len({a,b,c})==3
        data=download()
        if output:(output/'arc-halo.assembly.zip').write_bytes(data)
        assert not errors,errors
        page.context.close()
        page,errors=fresh()
        page.locator('#fit-bundle').set_input_files({'name':'arc.assembly.zip','mimeType':'application/zip','buffer':data})
        page.locator('#fit-optic:visible').wait_for()
        assert stat()['layers']==2 and stat()['current']=='optic'
        d=picture('04')
        assert c==d,(c,d)
        print('PASS same camera and lighting, fresh context via real ZIP download, frame 3 = 4 (JPEG SHA-256)',c,flush=True)
        click_on('host');click_on('mod')
        page.click('#tPaint')
        drag('move','X',True)
        page.keyboard.press('Escape')
        assert stat()['tool']=='paint',stat()
        page.click('#tOrbit')
        drag('move','X');drag('rotate','Z');drag('scale','X')
        previous=stat()['transform']
        tap('pin')
        point=page.locator('#viewwrap').bounding_box()
        page.mouse.click(point['x']+point['width']*.56,point['y']+point['height']*.46)
        assert stat()['transform']!=previous and not stat()['mode'],stat()
        tap('reset')
        assert stat()['transform']=={'position':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}
        tap('rotate')
        page.locator('#fit-Y').fill('12.75')
        page.locator('#fit-Y').press('Enter')
        assert abs(stat()['transform']['rotation'][1]-.11104)<.001
        tap('hide');assert not stat()['visible']
        tap('hide');tap('detach');assert not stat()['attached']
        page.click('#tUndo')
        assert stat()['attached'] and page.evaluate("Q.S.slots.find(s=>s.name==='Quartz').layers.length===2"),stat()
        page.click('#tRedo');assert not stat()['attached']
        tap('leave')
        assert not errors,errors
        print('PASS real mouse click + highlight, capture, Escape restores paint, move, rotate, scale, point placement, numeric input, hide, remove, undo/redo',flush=True)
    finally:page.context.close()

if __name__=='__main__':
    import argparse,smoke
    from playwright.sync_api import sync_playwright
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--editors',type=Path,required=True)
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    with sync_playwright() as pw:
        b=smoke.browser_from(pw)
        try:
            smoke.make(b,args.editors.resolve())
            run(b,args.out)
        finally:b.close()
