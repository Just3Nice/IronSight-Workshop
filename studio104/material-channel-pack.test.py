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
 nmap={'id':'native','kind':'workshopNormal','file':'map.png','convention':'workshop-cotangent-v1','sourceColumns':1,'targetColumns':2}
 native=p.pack({'channels':[nmap]},d)['channels'][0]
 check(native['convention']=='workshop-cotangent-v1')
 check((native['sourceColumns'],native['targetColumns'])==(1,2))
 check(base64.b64decode(native['base64'])==bytes([128,64,255,192])*4)
 for key,value in [('convention','directx'),('sourceColumns',True),('targetColumns',0),('sourceColumns',3),('targetColumns',1.0)]:
  bad(lambda:p.pack({'channels':[{**nmap,key:value}]},d))
 bad(lambda:p.pack({'channels':[nmap,c]},d))
 bad(lambda:p.pack({'channels':[nmap,{**nmap,'id':'other','targetColumns':1}]},d))
 bad(lambda:p.pack({'channels':[{**c,'kind':'height'}]},d))
 check(p.pack({'channels':[{**c,'kind':'height','component':'r'}]},d)['channels'][0]['component']=='r')
 check((d/'map.png').exists())
print('PASS',n,'local channel pack assertions')
