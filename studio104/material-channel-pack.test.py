import base64,importlib.util,tempfile
from pathlib import Path
from PIL import Image
spec=importlib.util.spec_from_file_location('pack',Path(__file__).with_name('material-channel-pack.py'));p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
n=0
def check(v):
 global n
 assert v
 n+=1
def bad(fn):
 try:fn()
 except (ValueError,KeyError,TypeError):check(True)
 else:raise AssertionError('expected rejection')
with tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp);Image.new('RGBA',(2,2),(128,64,255,192)).save(d/'map.png')
 c={'id':'test','kind':'normal','file':'map.png','sourceConvention':'opengl','targetConvention':'directx'}
 r=p.pack({'channels':[c]},d)['channels'][0];check(r['width']==2);check(r['targetConvention']=='directx');check(base64.b64decode(r['base64'])==bytes([128,64,255,192])*4)
 bad(lambda:p.pack({'channels':[{**c,'sourceConvention':'unknown'}]},d))
 bad(lambda:p.pack({'channels':[c,c]},d))
 bad(lambda:p.pack({'channels':[{**c,'id':'base'}]},d))
 bad(lambda:p.pack({'channels':[{**c,'file':'../outside.png'}]},d))
 bad(lambda:p.pack({'channels':[{**c,'kind':'roughness'}]},d))
 check(p.pack({'channels':[{**c,'kind':'roughness','component':'g'}]},d)['channels'][0]['component']=='g')
 bad(lambda:p.pack({'channels':[{**c,'kind':'decal','opacity':2,'order':0}]},d))
 check(p.pack({'channels':[{**c,'kind':'decal','opacity':.5,'order':2}]},d)['channels'][0]['opacity']==.5)
 check((d/'map.png').exists())
print('PASS',n,'local channel pack assertions')
