from playwright.sync_api import sync_playwright
import json, pathlib,shutil
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'))
 t=browser.new_page()
 t.set_default_timeout(6000)
 errors=[]; requests=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('request',lambda r:requests.append(r.url))
 t.set_content(pathlib.Path('ProjectCheck.html').read_text())
 def load(i,data,name='demo.skin.json'):
  t.locator('input').nth(i).set_input_files({'name':name,'mimeType':'application/json','buffer':data if isinstance(data,bytes) else json.dumps(data).encode()})
  t.get_by_text("Чтение…",exact=True).wait_for(state="hidden")
 def report():
  with t.expect_download() as info:t.locator('#save').click()
  return json.loads(info.value.path().read_text())
 doc=dict(format='ironsight-skin',version=1,saved='2025',model=dict(kind='game',id='q'),imgs={'i':{'src':'camos/test'}},slots=[{'layers':[{'img':'i','lmask':'data:image/png;base64,AAAA'}]}])
 load(0,doc)
 assert report()['files'][0]['stats']==[1,1,1,1]
 load(1,dict(doc,saved='2026')); assert report()['comparison']['total']==0
 load(1,dict(doc,imgs={}))
 r=report();assert r['files'][1]['warnings'][0]['code']=='missing' and 'camos/test' not in str(r)
 load(1,b'{');assert t.locator('#save').is_disabled()
 load(1,dict(doc,version=2));assert not report()['files'][1]['known']
 load(1,dict(doc,slots=[]));assert report()['files'][1]['count']==1
 load(1,dict(doc,model={'kind':'import'}));assert report()['files'][1]['warnings'][0]['path']=='/model/glb'
 load(1,{},'demo.map.json');assert t.locator('#save').is_disabled()
 load(0,{'blocks':[{'turn':0,'x':11}],'html':'<img src=/no>'},'demo.map.json')
 load(1,{'blocks':[{'x':11,'turn':90}],'html':'<img src=/no>'},'demo.map.json')
 assert report()['comparison']['changes']==[dict(op='~',path='/blocks/0/turn')]
 assert t.locator('img').count()==0
 load(1,{'blocks':list(range(5400))},'demo.map.json')
 assert len(report()['comparison']['changes'])==200 and report()['comparison']['total']==5401
 t.set_viewport_size({'width':390,'height':844})
 for i in range(5):
  t.select_option('#lang',index=i)
  assert t.evaluate("document.body.scrollWidth<=innerWidth")
 t.locator('#clear').click()
 assert t.locator('#save').is_disabled() and not errors and not requests,(errors,requests)
 print('PASS',browser.version,'skin profile, missing refs, version, damaged input, map diff, 5400 items, privacy, languages and 390px')
 browser.close()
