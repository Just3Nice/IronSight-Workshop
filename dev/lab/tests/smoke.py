from pathlib import Path
from playwright.sync_api import sync_playwright
import zipfile,sys,io,shutil,re
import os, tempfile
HERE=Path(__file__).resolve().parent
KIT=HERE.parents[2]
tmp=tempfile.TemporaryDirectory(prefix='revival-lab-')
p=Path(tmp.name)
def browser_from(play):
 return play.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium'),downloads_path=str(p.resolve()),headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--disable-extensions'])
def prepare(browser,content,filename,init='',viewport=(1300,840)):
 ctx=browser.new_context(accept_downloads=True,service_workers='block',viewport={'width':viewport[0],'height':viewport[1]})
 url='https://offline.test/'+filename
 errors=[]
 def route(r):
  if r.request.url==url: r.fulfill(status=200,content_type='text/html;charset=utf-8',body=content)
  else: print('blocked',r.request.url[:80],flush=True);errors.append('blocked');r.abort()
 ctx.route('**/*',route)
 page=ctx.new_page();page.set_default_timeout(25000)
 def err(e):
  print('ERROR',str(e.stack or e)[:430],flush=True);errors.append(str(e))
 page.on('pageerror',err)
 page.on('console',lambda m: errors.append(m.text[:120]) if m.type=='error' else None)
 page.on('console',lambda m: print(m.type,m.text[:180],flush=True) if m.type in ['error','warning'] and not any(x in m.text for x in ['GPU stall','ReadPixels','WebGL context was lost']) else None)
 page.on('dialog',lambda d:d.accept())
 if init:page.add_init_script(init)
 page.goto(url)
 return page,errors
def make(browser,src):
 page,errors=prepare(browser,(KIT/'Lab.html').read_bytes(),'Lab.html')
 page.locator('#pick').set_input_files(str(src))
 page.locator('#pick:enabled').wait_for(state='attached')
 assert page.locator('#both').is_visible(), 'Expected ZIP containing both pinned pages'
 print('state',page.locator('#status').inner_text(),flush=True)
 page.screenshot(path=p/'lab.png')
 with page.expect_download() as dl:page.click('#both')
 data=dl.value.path().read_bytes()
 with zipfile.ZipFile(io.BytesIO(data)) as arch:
  assert not arch.testzip()
  for item in arch.namelist():
   assert item in ['Workshop.local.html','MapMaker.local.html']
   body=arch.read(item);print(item,len(body))
   assert b"connect-src blob: data:" in body and b'script src=' not in body
   (p/item).write_bytes(body)
 page.context.close()
 assert not errors
def run(browser):
 for name in ['MapMaker','Workshop']:
  filename=name+'.local.html'
  page,errors=prepare(browser,(p/filename).read_bytes(),filename)
  print('boot',name,page.locator('#lab-cover').inner_text()[:120])
  page.screenshot(path=p/(name+'-boot.png'))
  page.click('#lab-start')
  page.wait_for_timeout(1000)
  print('started',name,page.evaluate('document.body.innerText.slice(0,160)'),page.evaluate('Array.from(document.querySelectorAll("canvas")).map(c=>[c.width,c.height]).slice(0,6)'))
  page.screenshot(path=p/(name+'.png'))
  assert not errors,errors
  page.context.close()
