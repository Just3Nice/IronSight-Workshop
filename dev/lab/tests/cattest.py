from probe import *
import json,sys
from fixtures import fixture_map,fixture_skin
def check(b,k,late=False):
 folder=p/('in'+k)
 (fixture_skin if k=='skin' else fixture_map)(folder)
 page,errors=probe(b,k,None if late else folder,'''Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined});''')
 page.set_default_timeout(15000)
 try:
  page.locator('#lab-assets').wait_for()
  if late:
   page.click('#lab-assets')
   page.locator('#lab-files').set_input_files(str(folder.resolve()))
   page.locator('#lab-scan').wait_for()
   page.click('#lab-exit')
  if k=='skin':
   page.locator('#lib .gun').first.wait_for()
   page.locator('#projName').filter(has_text='Tile').wait_for(state='attached')
  else:page.locator('#cbSub').filter(has_text='3').wait_for(state='attached')
  print('connected',k,page.evaluate("()=>Q.S.model?.id??Q.CAT.list.length"))
  page.screenshot(path=p/(k+'-connected.png'))
  pending=page.evaluate("()=>{window.proj=Q.S.model||Q.S.objs;return Q.S.hist.length;}")
  page.click('#lab-assets')
  page.click('#lab-scan')
  page.locator('#lab-report').wait_for()
  print('summary',page.locator('#lab-library').inner_text()[:500])
  page.screenshot(path=p/(k+'-summary.png'))
  with page.expect_download() as dl:page.click('#lab-report')
  report=json.loads(dl.value.path().read_bytes())
  print('report',report)
  assert 'Sample' not in str(report) and 'absent' not in str(report)
  assert report['entries']==report['checked']==(6 if k=='skin' else 3)
  assert report['complete'] and len(report['failed'])==2
  assert report['triangles']==(14 if k=='skin' else 1)
  assert page.evaluate("()=>proj===(Q.S.model||Q.S.objs)") and pending==page.evaluate("()=>Q.S.hist.length")
  page.click('#lab-exit')
  if k=='skin':
   print(page.evaluate('''async()=>{
    const {LabSkin,S,meshes,slot,projectDoc,openDoc}=Q;
    const scene = S.model;
    let rejects=0;
    for(const id of ['synthetic3','synthetic4']){
      try{await LabSkin.replace('game',id);}catch{rejects++;}
    }
    if(S.model!==scene||rejects!==2)throw Error('Bad resource accepted');
    for(const id of ['synthetic0','synthetic1','synthetic2','legacy','synthetic1','legacy','synthetic0']){
      await LabSkin.replace('game',id);
      if(S.model.id!==id||Q.packCache.size>2)throw Error('cache');
    }
    const color=slot().base;
    const c=document.createElement('canvas'),g=c.getContext('2d');
    g.drawImage(color,0,0);
    const data=g.getImageData(0,0,1,1).data;
    if(data.join(',')!=='28,183,149,255'||slot().texIndex!==1)throw Error('texture order');
    const img=Q.paintTarget(true).L;img.lmask=Q.makeCanvas(S.res);
    LabSkin.copy();S.cur=1;await LabSkin.paste();
    if(!document.querySelector('#tx-dialog').open||slot().layers.length!==1)throw Error('cross-material paste needs review');
    document.querySelector('#tx-preview').click();
    for(let i=0;i<200&&document.querySelector('#tx-apply').disabled;i++)await new Promise(r=>setTimeout(r,10));
    if(document.querySelectorAll('#tx-views canvas').length!==2)throw Error('missing preview '+document.querySelector('#tx-alert').textContent);
    document.querySelector('#tx-apply').click();
    const second=slot().layers.at(-1);
    if(second.lmask===img.lmask||second.canvas===img.canvas)throw Error('shared mask');
    const doc=projectDoc(true);await openDoc(doc);
    if(S.slots.length!==2||S.slots.some(s=>s.layers.length!==2||!s.layers[1].lmask))throw Error('slot mapping');
    return 'PASS cross-slot mask copy, game round trip, invalid resources, LRU, decoded pixels';
   }'''))
  else:
   print(page.evaluate('''async()=>{
    const {LabMap,S}=Q;
    const d={format:'ironsight-map',version:1,name:'Test',objects:[{id:'o1',type:'model',ref:'sample/one',pos:[110,120,130],name:'Synthetic'}]};
    await LabMap.open(new File([JSON.stringify(d)],'ok.map.json'));
    for(let n=0;n<100&&S.objs.get('o1')?.g.children[0]?.isMesh;n++)await new Promise(r=>setTimeout(r,20));
    if(!S.objs.get('o1')?.g.children[0]?.isGroup)throw Error('No model loaded');
    return 'PASS packed model visible';
   }'''))
  assert not errors
 except Exception as e:
  print('error',e)
  print(page.evaluate("()=>[document.querySelector('#lab-why')?.textContent,document.querySelector('#infoB')?.textContent.slice(0,160),document.body.innerText.slice(0,255)]"))
  raise
 finally:page.context.close()
