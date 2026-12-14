"""Pack user-owned local image maps into the material transfer lab JSON.
No networking, no archive extraction. No inferred map semantics. Requires Pillow.
Usage: python3 material-channel-pack.py spec.json new-channels.json
"""
import argparse,base64,json,re
from pathlib import Path
from PIL import Image
KINDS={'normal','workshopNormal','roughness','metallic','ao','height','mask','emissive','decal','auxiliary'}
SCALAR={'roughness','metallic','ao','height','mask'}
def pack(spec,folder):
 if not isinstance(spec,dict) or not isinstance(spec.get('channels'),list) or len(spec['channels'])>11:raise ValueError('channel list')
 result=[];seen={'base'};total=0
 for c in spec['channels']:
  id=c['id'];kind=c['kind']
  if not isinstance(id,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,96}',id) or id in seen or kind not in KINDS:raise ValueError('channel id/kind')
  seen.add(id);path=(folder/c['file']).resolve()
  if not path.is_relative_to(folder.resolve()) or not path.is_file():raise ValueError('image must be inside spec directory')
  if path.stat().st_size>32*1024*1024:raise ValueError('image file limit')
  with Image.open(path) as im:
   if im.width*im.height>4096*4096:raise ValueError('image dimension limit')
   im=im.convert('RGBA')
   # Lab input limit; refuse rather than silently resize normal/scalar maps.
   if im.width*im.height*4>4*1024*1024:raise ValueError('map exceeds 4 MiB RGBA; resize explicitly')
   data=im.tobytes();total+=len(data)
   if total>20*1024*1024:raise ValueError('total raw budget')
   o={'id':id,'kind':kind,'width':im.width,'height':im.height,'base64':base64.b64encode(data).decode()}
  if kind in SCALAR:
   if c.get('component') not in ('r','g','b','a'):raise ValueError('explicit scalar component')
   o['component']=c['component']
  if kind=='normal':
   for key in ('sourceConvention','targetConvention'):
    if c.get(key) not in ('opengl','directx'):raise ValueError('explicit normal convention')
    o[key]=c[key]
  if kind=='workshopNormal':
   if c.get('convention')!='workshop-cotangent-v1':raise ValueError('explicit experimental Workshop normal convention')
   o['convention']=c['convention']
   for key in ('sourceColumns','targetColumns'):
    value=c.get(key)
    if type(value) is not int or value not in (1,2):raise ValueError('explicit UV columns')
    o[key]=value
  if kind=='decal':
   opacity=c.get('opacity');order=c.get('order')
   if type(opacity) not in (int,float) or not 0<=opacity<=1 or type(order) is not int or not 0<=order<=127:raise ValueError('decal opacity/order')
   o.update(opacity=opacity,order=order)
  result.append(o)
 native=[c for c in result if c['kind']=='workshopNormal']
 if native and (any(c['kind']=='normal' for c in result) or any((c['sourceColumns'],c['targetColumns'])!=(native[0]['sourceColumns'],native[0]['targetColumns']) for c in native)):raise ValueError('incompatible normal frame or columns')
 return {'channels':result}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('spec',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
 if a.spec.stat().st_size>1024*1024:raise ValueError('spec size')
 out=json.dumps(pack(json.loads(a.spec.read_text(encoding='utf-8')),a.spec.resolve().parent),separators=(',',':'))
 if len(out.encode())>32*1024*1024:raise ValueError('JSON budget')
 with a.output.open('x',encoding='utf-8') as f:f.write(out)
 print('Packed local channels; no original file modified')
if __name__=='__main__':main()
