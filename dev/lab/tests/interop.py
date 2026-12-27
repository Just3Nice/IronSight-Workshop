"""Round trips through both original pages using new, synthetic Blender exports."""
from smoke import *
from probe import probe
from pathlib import Path
import argparse, base64, json, subprocess

def generate(folder):
    env=dict(os.environ)
    home=folder/'home'
    home.mkdir(parents=True,exist_ok=True)
    env.update(HOME=str(home),XDG_CONFIG_HOME=str(home),OMP_NUM_THREADS='2')
    subprocess.run([os.environ.get('BLENDER','blender'),'--background','--factory-startup','--disable-autoexec',
                    '--threads','2','--python-exit-code','1','--python',str(HERE/'blender_fixture.py'),'--',str(folder)],
                    check=True,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    return folder

def original(browser,kind):
    page,errors=probe(browser,kind,None,'window.showSaveFilePicker=undefined;')
    page.set_viewport_size({'width':1210,'height':753})
    page.set_default_timeout(20000)
    return page,errors

def packed(path):
    return [path.name,base64.b64encode(path.read_bytes()).decode()]

def skin(browser,folder,require=True):
    page,errors=original(browser,'skin')
    script=r'''async ([name,b64])=>{
      const {LabSkin:M,S,meshes,projectDoc,makeCanvas,composeTo,stillFrame,openDoc,slot,commitProps,exportAll,Local,renderer}=Q;
      const f=new File([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],name);
      S.res=128;
      await M.replace('import',{file:f});
      const check=(v,key)=>{if(!v)throw Error(name+' / '+key);};
      const sc=S.slots[0];check(sc,'material');
      const color=makeCanvas(128),ink=color.getContext('2d',{willReadFrequently:true});
      ink.fillStyle='#fd6951';ink.fillRect(0,0,128,32);
      ink.fillStyle='#06d6b0';ink.fillRect(0,86,128,42);
      commitProps(()=>sc.layers.push({type:'paint',canvas:color,name:'UV calibration',opacity:.87,blend:'source-over',visible:true,where:'all',locked:false,id:'calibration'}));
      const sample=()=>{
        const list=[];
        S.model.root.updateMatrixWorld(true);
        const inv=S.model.root.matrixWorld.clone().invert();
        for(const m of meshes()){
          const g=m.geometry,P=g.attributes.position,U=g.attributes.uv;
          const mats=(Array.isArray(m.material)?m.material:[m.material]);
          const group=g.groups.length?g.groups:[{start:0,count:g.index?.count??P.count,materialIndex:0}];
          for(const {start,count,materialIndex} of group){
            const slot=S.slots.findIndex(s=>s.mat===mats[materialIndex]);
            check(slot>=0&&U,'UV set and material');
            const mat=S.slots[slot],world=inv.clone().multiply(m.matrixWorld);
            const cv=makeCanvas(128),x=cv.getContext('2d',{willReadFrequently:true});
            stillFrame(()=>composeTo(mat,x,128));const pixels=x.getImageData(0,0,128,128).data;
            for(let i=start;i<start+count;i++){
              const n=g.index?g.index.getX(i):i;
              const p=new THREE.Vector3().fromBufferAttribute(P,n).applyMatrix4(world);
              const rx=U.getX(n),ry=mat.flipY?1-U.getY(n):U.getY(n);
              const loc=4*(128*Math.floor((ry-Math.floor(ry))*128)+Math.floor((rx-Math.floor(rx))*128));
              list.push([slot,...p.toArray(),rx,ry,...pixels.slice(loc,loc+4)]);
            }
          }
        }
        const d=projectDoc(true);delete d.saved;
        return {list,doc:d,names:S.slots.map(x=>x.name),colours:S.slots.map(x=>x.baseColor),base:S.slots.map(x=>!!x.base)};
      };
      const A=sample();
      await openDoc(A.doc);const B=sample();
      const p=JSON.stringify;
      const result={name,tris:A.list.length/3,materials:A.names.length,fields:p(A.doc)===p(B.doc),before:A.names,after:B.names,
        sameBase:p([A.colours,A.base])===p([B.colours,B.base]),uv:0,wrongSlot:0,pixels:0,position:0};
      check(A.list.length===B.list.length,'vertex count');
      for(const [i,a] of A.list.entries()){
        const b=B.list[i];result.wrongSlot+=+(a[0]!==b[0]);
        result.uv=Math.max(result.uv,Math.hypot(a[4]-b[4],a[5]-b[5]));
        result.position=Math.max(result.position,Math.hypot(...[1,2,3].map(k=>a[k]-b[k])));
        result.pixels+=+a.slice(6).some((v,i)=>v!==b[i+6]);
      }
      let files;
      const save=Local.save;
      try{Local.save=async(n,data)=>{files=fflate.unzipSync(data);return true;};await exportAll();}finally{Local.save=save;}
      check(files,'ZIP');
      const exported=JSON.parse(new TextDecoder().decode(files[Object.keys(files).find(k=>k.endsWith('.skin.json'))]));
      delete exported.saved;
      check(p(exported)===p(B.doc),'project in ZIP');
      return result;
    }'''
    try:
        for kind in ('glb','gltf','obj','fbx'):
            path=folder/('signal.'+kind)
            try:result=page.evaluate(script,packed(path))
            except Exception as e:
                if require:raise
                print('Observed',kind,str(e)[:190],flush=True);continue
            print('Blender / Workshop',result,flush=True)
            if require:
                assert result['tris']==48 and result['materials']==2
                assert result['fields'] and result['sameBase'] and not result['pixels']
                assert not result['wrongSlot'] and result['position']<2e-5 and result['uv']<1e-6
        if require:assert not errors,errors
    finally:page.context.close()

def mapping(browser,folder):
    page,errors=original(browser,'map')
    try:
        page.evaluate("()=>Q.Drawing.openFixture('cut')")
        dims={}
        for i,kind in enumerate(('glb','fbx','obj','gltf')):
            path=folder/('signal.'+kind)
            page.click('#tImport')
            page.locator('#impFile').set_input_files(str(path))
            page.locator('#impAdd:enabled').wait_for()
            assert page.input_value('#impUnits')==('0.01' if kind=='fbx' else '1')
            page.click('#impAdd')
            page.locator('#dImp').wait_for(state='hidden')
            page.locator('#view').focus()
            page.keyboard.press('Enter')
            info=page.evaluate("""async()=>{
                const {S,LabMap:M,projectDoc}=Q,d=projectDoc();
                const added=d.objects.at(-1);
                if(added.type!=='import')throw Error('Enter did not commit import');
                const x=S.imports.get(added.ref),a=M.metrics.sample(x.scene);
                const snapshot=await M.proof();
                if(snapshot.audit.status!=='passed')throw Error('actual GLB mismatch '+JSON.stringify(snapshot.audit));
                return {size:x.size,triangles:a.m.triangles,n:d.objects.length,materials:a.colours.length};
            }""")
            dims[kind]=info['size']
            print('Blender / Map Maker',kind,info,flush=True)
            assert info['triangles']==48 and info['n']==i+2
        for kind,val in dims.items():
            assert max(abs(m-n) for m,n in zip(dims['glb'],val))<.0005,(kind,val,dims['glb'])
        with page.expect_download() as d:page.evaluate('()=>Q.exportGlb()')
        data=d.value.path().read_bytes()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            original_doc=json.loads(z.read(next(k for k in z.namelist() if k.endswith('.map.json'))))
        assert not errors,errors
        page.context.close()
        page,errors=original(browser,'map')
        page.locator('#openFile').set_input_files(dict(name='test.zip',buffer=data,mimeType='application/zip'))
        page.locator('#projName').filter(has_text=original_doc['name']).wait_for(state='attached')
        summary=page.evaluate("""async ()=>{
          const {S,projectDoc,LabMap}=Q;
          const p=await LabMap.proof();
          return {doc:JSON.parse(p.text),checked:p.audit.checked,status:p.audit.status};
        }""")
        for d in [original_doc,summary['doc']]:d.pop('saved',None)
        assert summary['doc']==original_doc and summary['status']=='passed' and summary['checked']==5
        print('PASS Blender imports retained in a single Map Maker ZIP after a fresh browser launch',flush=True)
        assert not errors,errors
    finally:page.context.close()

def broken(browser,folder):
    page,errors=original(browser,'skin')
    try:
        result=page.evaluate("""async ([src,linked])=>{
          const {LabSkin:M,S,projectDoc,undo,redo,commitProps}=Q;
          const file=([name,data])=>new File([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],name);
          S.res=128;
          await M.replace('import',{file:file(src)});
          const saved=S.model,slot=Q.slot(),hist=S.hist;
          commitProps(()=>slot.layers[0].opacity=.3);
          const refuse=async f=>{
            let error=null;
            try{await M.replace('import',{file:f});}catch(e){error=e.message;}
            if(!error||S.model!==saved||Q.slot()!==slot||hist!==S.hist)throw Error('state lost');
          };
          await refuse(file(linked));
          const original=JSON.parse(await file(src).text());
          for(const edit of [
            d=>d.nodes[0].children=[0],
            d=>d.accessors[0].count=4294967295,
            d=>d.images=[{uri:'missing.png'}],
            d=>d.asset.version='3.0',
            d=>{
              const field=d.accessors[d.meshes[0].primitives[0].attributes.POSITION];
              const view=d.bufferViews[field.bufferView];
              const bytes=Uint8Array.from(atob(d.buffers[0].uri.split(',')[1]),c=>c.charCodeAt(0));
              new DataView(bytes.buffer).setFloat32((field.byteOffset||0)+(view.byteOffset||0),NaN,true);
              d.buffers[0].uri='data:application/octet-stream;base64,'+btoa(String.fromCharCode(...bytes));
            }
          ]){
            const copy=structuredClone(original);edit(copy);
            await refuse(new File([JSON.stringify(copy)],'broken.gltf'));
          }
          undo();const a=Q.slot().layers[0].opacity;redo();return [a,Q.slot().layers[0].opacity];
        }""",[packed(folder/'signal.gltf'),packed(folder/'linked.gltf')])
        assert result==[1,.3] and not errors,(result,errors)
        print('PASS rejected linked glTF and 5 damaged variants, preserved model, slot and undo/redo',flush=True)
    finally:page.context.close()

def run(browser):
    folder=generate(p/'blender')
    skin(browser,folder);mapping(browser,folder);broken(browser,folder)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--editors',type=Path,required=True)
    ap.add_argument('--folder',type=Path)
    ap.add_argument('--observe',action='store_true')
    args=ap.parse_args()
    folder=args.folder.resolve() if args.folder else generate(p/'blender')
    with sync_playwright() as pw:
        b=browser_from(pw)
        try:
            make(b,args.editors.resolve())
            skin(b,folder,not args.observe)
            if not args.observe:
                mapping(b,folder)
                broken(b,folder)
        finally:b.close()

if __name__=='__main__':main()
