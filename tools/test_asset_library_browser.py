#!/usr/bin/env python3
"""Real browser, synthetic catalog and delayed preview bridge; no game assets or WebGL."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = '<!doctype html><html><head></head><body><div id="guns"><input id="gunFind"><div id="gunMenu"></div></div><button id="edit">Edit camera</button></body></html>'
BRIDGE = '''() => {
  const q=window.qa={captures:[],selects:[],pending:[],camera:'initial',model:'initial',events:[]};
  document.querySelector('#edit').onclick=()=>{q.camera='user';q.model='user';};
  window.installIronSightAssetLibrary92({WS:{guns:[]},fillGunMenu(){},syncGunMenu(){},getCurrentGunIndex(){return 0},
    captureAssetPreview(id){
      q.captures.push(id);q.events.push('start:'+id);const old=[q.camera,q.model];q.model=id;q.camera='preview';
      return new Promise((resolve,reject)=>q.pending.push(ok=>{
        q.camera=old[0];q.model=old[1];q.events.push('restore:'+id);
        if(!ok){reject(Error('synthetic capture failed'));return;}
        const c=document.createElement('canvas');c.width=2;c.height=2;const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,2,2);resolve(c.toDataURL());
      }));
    },selectGunById:async id=>{q.selects.push(id);q.events.push('select:'+id);q.model=id;return true;}
  });
}'''

def run_case(browser, source, action, fallback=False):
    page=browser.new_page(viewport={'width': 1100, 'height': 800})
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.set_content(HTML)
        page.evaluate("""() => {window.fetch=async url=>({ok:true,json:async()=>url.includes('manifest')?{assets:[]}:{guns:['a','b','c'].map(id=>({id,name:id,cat:'test'})),variants:[]}})}""")
        if fallback: page.evaluate('delete window.IntersectionObserver; window.IntersectionObserver=undefined')
        page.add_script_tag(path=str(source))
        page.evaluate(BRIDGE)
        dialog=page.locator('#assetLibraryDialog92')
        opener=page.locator('#assetLibraryOpen92')
        opener.click()
        page.wait_for_function('document.querySelectorAll(".alCard").length===3 && qa.pending.length===1 && document.querySelectorAll(".alPreview[data-preview-requested=true]").length===3')
        assert page.evaluate('qa.captures.join()')=='a'
        if action in ('close','reject','reopen'):
            dialog.get_by_role('button',name='Close').click()
        elif action=='escape':
            page.keyboard.press('Escape')
        elif action=='load':
            dialog.locator('.alLoad').nth(2).click()
            dialog.locator('.alLoad').nth(1).click()
        elif action=='filter':
            dialog.locator('input[type=search]').fill('c')
            page.wait_for_function('document.querySelectorAll(".alCard").length===1 && document.querySelector(".alPreview").dataset.previewRequested==="true"')
        assert dialog.evaluate('(d)=>d.open')
        assert page.evaluate('qa.captures.join()')=='a'
        page.evaluate('(ok)=>qa.pending.shift()(ok)',action!='reject')
        if action=='filter':
            page.wait_for_function('qa.captures.join()==="a,c" && qa.pending.length===1')
            page.evaluate('qa.pending.shift()(true)')
            page.wait_for_function('document.querySelector(".alPreview").dataset.state==="ready"')
            dialog.get_by_role('button',name='Close').click()
        page.wait_for_function('!document.querySelector("#assetLibraryDialog92").open')
        # Allow native close event and observer tasks to run before a new editor action.
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        if action=='load':
            assert page.evaluate('qa.selects.join()')=='c'
            assert page.evaluate('qa.events.join()')=='start:a,restore:a,select:c'
        else:
            assert page.evaluate('qa.selects.length')==0
        if action=='reopen':
            opener.click()
            page.wait_for_function('qa.captures.join()==="a,a" && qa.pending.length===1')
            dialog.get_by_role('button',name='Close').click()
            page.evaluate('qa.pending.shift()(true)')
            page.wait_for_function('!document.querySelector("#assetLibraryDialog92").open')
        page.locator('#edit').click()
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        expected='a,c' if action=='filter' else 'a,a' if action=='reopen' else 'a'
        assert page.evaluate('qa.captures.join()')==expected
        assert page.evaluate('qa.pending.length')==0
        assert page.evaluate('[qa.camera,qa.model]')==['user','user']
        assert not errors, errors
        return {'case':action,'observer':'fallback' if fallback else 'native','status':'PASS'}
    finally:
        page.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]/'asset-library'/'asset-library.js')
    parser.add_argument('--executable',help='Optional system Chromium path; otherwise Playwright Chromium')
    args=parser.parse_args()
    with sync_playwright() as p:
        options={'headless':True}
        if args.executable: options['executable_path']=args.executable
        browser=p.chromium.launch(**options)
        try:
            results=[run_case(browser,args.source.resolve(),case,fallback) for fallback in (False,True) for case in ('close','escape','load','filter','reject','reopen')]
            print(json.dumps({'browser':browser.version,'scope':'real DOM, synthetic preview bridge; no WebGL','results':results},indent=2))
        finally:
            browser.close()

if __name__=='__main__': main()
