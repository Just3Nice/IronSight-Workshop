from smoke import *
import json
def exercise(page,k):
 page.set_default_timeout(20000)
 def ui(s):return page.locator(s)
 def tap(s):ui(s).first.click()
 def wait(s):ui(s).first.wait_for()
 def get(s):
  with page.expect_download(timeout=20000) as event:tap(s)
  return event.value.path().read_bytes()
 tap('#lab-start')
 if k=='skin':
  data=b'o T\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n'
  tap('#tImport')
  ui('#impFile').set_input_files(dict(name='Clean.obj',buffer=data,mimeType='text/plain'))
  page.locator('#projName').filter(has_text='Clean').wait_for(state='attached')
 else:
  data=dict(format='ironsight-map',version=1,name='Clean',objects=[dict(name='Floor',type='brush',id='o1',ref='floor',pos=[0,100,200],rot=[45,0,90],size=[2,1,1])])
  ui('#openFile').set_input_files(dict(name='Clean.map.json',buffer=json.dumps(data).encode(),mimeType='application/json'))
  page.locator('#projName').filter(has_text='Clean').wait_for(state='attached')
 tap('#shelf-toggle')
 wait('#shelf-add:enabled')
 for i in [1,2]:
  ui('#shelf-name').fill('Проверка '+str(i))
  tap('#shelf-add')
  wait('#shelf-grid article:nth-child('+str(i)+')')
  wait('#shelf-add:enabled')
 print(k,'copies',ui('#shelf-grid article').count(),'posters',ui('#shelf-grid img').count(),flush=True)
 assert ui('#shelf-grid img').count()==2
 ui('#shelf-filter').fill('2')
 assert ui('#shelf-grid article').count()==1
 ui('#shelf-filter').fill('')
 for box in ui('#shelf-grid input').all():box.check()
 page.screenshot(path=p/(k+'Shelf.png'))
 blob=get('#shelf-backup')
 with zipfile.ZipFile(io.BytesIO(blob)) as z:
  assert not z.testzip() and len(z.namelist())==2
  docs=[json.loads(z.read(n)) for n in z.namelist()]
  for doc in docs:
   assert doc['format']=='ironsight-'+k
   if k=='map':assert doc['objects'][0]['pos']==[0,100,200]
   else:assert doc['slots'][0]['layers'][0]['type']=='base' and len(doc['model']['glb'])>16
 wait('#shelf-add:enabled')
 tap('.shelf-remove')
 wait('#shelf-add:enabled')
 assert ui('#shelf-grid article').count()==1
 ui('#shelf-input').set_input_files(dict(name='copies.zip',buffer=blob,mimeType='application/zip'))
 wait('#shelf-grid article:nth-child(3)')
 wait('#shelf-close:enabled')
 tap('#shelf-close')
 page.reload()
 tap('#lab-start')
 tap('#shelf-toggle')
 wait('#shelf-grid article:nth-child(3)')
 print(k,'after reload',ui('#shelf-grid article').count(),flush=True)
 wait('#shelf-close:enabled')
 tap('.shelf-ops button')
 page.locator('#projName').filter(has_text='Clean').wait_for(state='attached')
 assert not ui('#dInfo').is_visible()
 save=json.loads(get('#tSave'))
 assert save['format']=='ironsight-'+k
 exported=get('#tExport')
 with zipfile.ZipFile(io.BytesIO(exported)) as z:
  assert not z.testzip()
  assert any(n.endswith('.glb') for n in z.namelist())
  assert any(n.endswith('.'+k+'.json') for n in z.namelist())
 print(k,'PASS local copies, search, delete, ZIP backup, restore, persistence, project save and export',len(exported),flush=True)
def run(b,k):
 name=('Workshop' if k=='skin' else 'MapMaker')+'.local.html'
 page,errors=prepare(b,(p/name).read_bytes(),name,"localStorage.setItem('rvLab03_"+k+"_seen','1');Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined});",(1240,780))
 try:
  exercise(page,k)
  assert not errors
 except Exception as e:
  print(k,repr(e)[:450],flush=True)
  page.screenshot(path=p/(k+'-shelffail.png'))
  print(page.evaluate("()=>[document.querySelector('#shelf-result')?.innerText,document.querySelector('#infoB')?.textContent.slice(0,160),document.body.innerText.slice(0,140)]"))
  raise
 finally:page.context.close()
