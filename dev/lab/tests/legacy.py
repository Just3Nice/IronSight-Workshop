"""Optional full scan of private legacy guns.zip. Does not copy model files into the tree."""
from smoke import *
from probe import probe
import argparse, json, time

def real_map(browser,model):
    """Use only browser memory for the privately converted mesh and both project copies."""
    page,errors=probe(browser,'map')
    try:
        summary=page.evaluate("""async glb=>{
          const {Drawing:D,LabMap:M,S,projectDoc}=Q;
          const doc=await D.fixture('group');
          const row={id:'game',type:'import',name:'Conversion',ref:'legacy',scale:1.23,pos:[71,15,-254],rot:[5,89,32]};
          doc.imports.legacy={name:'Conversion',glb};
          doc.objects.push(row);
          const file=x=>new File([JSON.stringify(x)],'fixture.map.json');
          const verify=async original=>{
            if(!await M.open(file(original)))throw Error('Map open failed');
            const p=await M.proof();
            if(p.audit.checked!==10||p.audit.status!=='passed'||p.doc.imports.legacy.glb!==glb)throw Error('Audit failed');
            return p;
          };
          const first=await verify(doc);
          await D.openFixture('cut');
          const second=await verify(JSON.parse(first.text)),bad=JSON.parse(second.text);
          bad.imports.legacy.glb='AAAA';
          const snapshot=S.objs;
          if(await M.open(file(bad))||S.objs!==snapshot)throw Error('Corrupt project replaced current map');
          if(first.audit.triangles!==second.audit.triangles)throw Error('Geometry changed on reopening');
          return {visible:first.audit.checked,triangles:second.audit.triangles,glbVerticesMaxDelta:second.audit.maxVertexError};
        }""",model)
        print('PASS ACR GLB from private Workshop export plus synthetic GLB in Map Maker, reopen and damaged copy',summary,flush=True)
        assert not errors,errors
    finally:page.context.close()

def check(b,path,scan=True,map_only=False):
    name='Workshop.local.html'
    contents=(p/name).read_text(encoding='utf-8')
    end='\n}\n}\nfunction catalogueView'
    assert contents.count(end)==1
    contents=contents.replace(end,'\nwindow.Q={S,LabSkin,Transfer,Fitting,Local,exportAll,stillFrame,undo,redo,commitProps,slot,projectDoc,scene,cam,renderer,renderView,meshes,openDoc,angle,controls,makeCanvas,composeTo,setLayout};'+end)
    contents=contents.replace('</body></html>','<script>'+ (HERE/'transfer.js').read_text()+'\n'+(HERE/'legacy-fit.js').read_text()+'</script></body></html>')
    page,errors=prepare(b,contents,name,"localStorage.setItem('rvLab03_skin_seen','1');window.showSaveFilePicker=undefined;",(1376,824))
    page.set_default_timeout(300000)
    try:
        page.locator('#lab-guns-file').set_input_files([str(x) for x in path])
        page.locator('#lab-guns-file:enabled').wait_for(state='attached')
        assert page.evaluate('!!window.Q'),page.locator('#lab-why').inner_text()
        page.locator('#projName:not(:empty)').wait_for(state='attached')
        print('Archive connected',page.evaluate('Q.LabSkin.catalog().count()'),flush=True)
        if map_only:
            page.evaluate("Q.S.res=512")
            page.evaluate("()=>testLegacyTransfer('acr',0)")
            model=page.evaluate('window.privateModel')
            assert not errors,errors
            page.context.close()
            real_map(b,model)
            return
        page.click('#lab-assets')
        result=None
        for i in ([1,2] if scan else []):
            start=time.monotonic()
            page.click('#lab-scan')
            page.locator('#lab-report').wait_for()
            with page.expect_download() as d:page.click('#lab-report')
            value=json.loads(d.value.path().read_bytes())
            print('Scan',i,'sec',round(time.monotonic()-start,1),value,flush=True)
            assert value['complete'] and result in (None,value)
            assert not value['failed'],page.locator('#lab-library').inner_text()[:350]
            result=value
        page.click('#lab-exit')
        page.evaluate("Q.S.res=512")
        proof=page.evaluate('''async()=>{
          const {LabSkin,S,projectDoc,openDoc,slot,renderer,renderView,angle,meshes}=Q;
          const chosen=['v-m4a1-turquois-m4acc-m','acr','sa80','aug-a3','glock'];
          if(LabSkin.catalog().list().some(x=>x.id==='legacy-opt-bravo4_1'))chosen.push('opt-bravo4_1','opt-carbineoptic_1');
          const out=[];
          for(const id of chosen){
            await LabSkin.replace('game','legacy-'+id);
            const rows=meshes(),a=projectDoc(true),b=slot().base;
            if(!a||a.model.id!=='legacy-'+id||slot().layers.length!==1||slot().layers[0].type!=='base')throw Error('not plain');
            const canvas=Q.makeCanvas(128);
            const pixel=()=>{
              const x=canvas.getContext('2d',{willReadFrequently:true});
              Q.composeTo(slot(),x,128);return x.getImageData(0,0,128,128).data;
            };
            const before=pixel();
            await openDoc(a);
            const after=projectDoc(true);delete a.saved;delete after.saved;
            const second=pixel(),mismatch=before.filter((v,i)=>v!==second[i]).length;
            if(JSON.stringify(a)!==JSON.stringify(after))throw Error('repeat opening fields '+id+' '+Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(after[k])).join(','));
            if(mismatch)throw Error('repeat opening pixels '+id+' '+mismatch);

            const views=[];
            for(const k of ['l','r']){
              angle(k);renderView();
              const c=Q.makeCanvas(128,96),x=c.getContext('2d');
              x.drawImage(renderer.domElement,0,0,128,96);
              const pixels=x.getImageData(0,0,128,96).data,colors=new Set();
              for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]*256+pixels[i+1])*256+pixels[i+2]);
              views.push(colors.size);
            }
            if(views.some(x=>x<10))throw Error('empty frame');
            out.push({id,parts:rows.length,w:b.naturalWidth,h:b.naturalHeight,colors:views});
          }
          return out;
        }''')
        print('PASS two sides, base only, JSON and decoded pixels after reload',proof,flush=True)
        fit=page.evaluate('()=>testLegacyPairs()')
        if fit:print('PASS manual placement of private pairs',fit,flush=True)
        for i,key in enumerate(['v-m4a1-turquois-m4acc-m','acr','aug-a3','glock','sa80']):
            result=page.evaluate('([k,i])=>testLegacyTransfer(k,i)',[key,i])
            print('PASS transfer, both sides, A to B to exported project',result,flush=True)
        model=page.evaluate('window.privateModel')
        assert not errors,errors
    finally:
        if not page.is_closed():page.context.close()
    real_map(b,model)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--editors',type=Path,required=True)
    ap.add_argument('--catalog',type=Path,nargs='+',required=True)
    ap.add_argument('--skip-scan',action='store_true')
    ap.add_argument('--map-only',action='store_true')
    args=ap.parse_args()
    with sync_playwright() as pw:
        b=browser_from(pw)
        try:
            make(b,args.editors.resolve())
            check(b,[i.resolve() for i in args.catalog],not args.skip_scan,args.map_only)
        finally:b.close()
