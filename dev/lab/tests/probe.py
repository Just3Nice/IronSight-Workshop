from smoke import *
def probe(b,k,folder=None,initial=''):
 filename=('MapMaker' if k=='map' else 'Workshop')+'.local.html'
 names='S,Local,undo,redo,projectDoc,saveProject,'+ ('CMD,LabMap,Drawing,scene,cam,renderer,select,setMode,tc,commit,exportGlb,CAT,place,addObj,world,restore,renderDetails' if k=='map' else 'LabSkin,LabInput,Fitting,Transfer,ANIM,newSlot,applyFinish,EX,CMP,M,holder,mg,tc,studioShot,inTri,sendIn,testInGame,brush,angle,newMask,composeTo,stillFrame,get LX(){return LX},get key(){return key},setLight,strokeStart,strokeTo,strokeEnd,strokeCancel,uvc,canvas,controls,autosave,setTool,get state(){return {uvDrag,armed,stroke}},get catalogAlt(){return ALT},get catalogAtt(){return ATT},get packCache(){return packs3},meshes,slot,CMD,importModel,loadGun,openDoc,geoDoc,exportAll,exportObj,commitProps,renderer,setExplode,setCompare,paintTarget,fillPiece,setTool,hitAt,setRes,renderProps,makeCanvas,pushModel,renderAll,frame,islandsOf,brush,markEdited,syncUvTris,scene,cam,renderView,enterModel,exitModel,get guns(){return GUNS}')
 content=(p/filename).read_text()
 end='\n}\n}\nfunction catalogueView'
 assert content.count(end)==1
 src=HERE
 tests='\n'.join(f.read_text() for f in [src/'common.js',src/(k+'.js'),src/'gestures.js',src/'render.js',src/'transfer.js',src/'assembly.js',src/'geometry.js'] if f.exists())
 content=content.replace(end,'\nwindow.Q={'+names+'};'+end)
 content=content.replace('</body></html>','<script>\n'+tests+'\n</script></body></html>')
 page,errors=prepare(b,content,filename,"localStorage.setItem('rvLab03_"+k+"_seen','1');"+initial,(1070,693))
 if folder:page.locator('#lab-files').set_input_files(str(folder.resolve()))
 else:page.click('#lab-start')
 return page,errors

def verify(b,kind):
    page,errors=probe(b,'skin' if kind in ('gestures','render','transfer','assembly') else 'map' if kind=='geometry' else kind)
    try:
        assert page.evaluate('!!window.Q')
        for group in page.evaluate('()=>test'+kind.title()+'()'):
            print('PASS',kind,group,flush=True)
        if kind=='gestures':
            import pointertest
            pointertest.drag(page)
        assert not errors,errors
    finally:
        page.context.close()
