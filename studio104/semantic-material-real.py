"""Local real catalog channels: no inferred meaning for m/edge, no redistribution.
Generate per-piece bundle with actual source image maps for an ephemeral diagnostic."""
import sys,base64,io,json,zipfile,importlib.util
from pathlib import Path
from PIL import Image
p=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('adapter',p/'surface-reprojection-bundle.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
archive,html,out=map(Path,sys.argv[1:4])
b=a.make_bundle(archive,html,'v-m4a1-ice','qbz95')
rows={r['id']:r for r in json.loads(html.read_text(encoding='utf-8').split('const rows94=')[1].split(';',1)[0])}
with zipfile.ZipFile(archive) as z:
 g,_=a.load(z,rows,'v-m4a1-ice')
 channels=[];inventory=[]
 for key in ('d','nm','m','edge'):
  if not g.get(key):
   inventory.append({'key':key,'present':False});continue
  image=Image.open(io.BytesIO(base64.b64decode(g[key].split(',')[1],validate=True)))
  if image.width*image.height>4096*4096:raise ValueError('image budget')
  original=list(image.size);image=image.convert('RGBA')
  if key=='edge' and image.width<=1024 and image.width%2==0 and image.height<=512:
   b['catalogEdge']={'width':image.width,'height':image.height,'base64':base64.b64encode(image.tobytes()).decode()}
  image.thumbnail((512,512))
  inventory.append({'key':key,'present':True,'size':original,'sampleSize':list(image.size)})
  if key!='d':channels.append({'id':key,'kind':'auxiliary','width':image.width,'height':image.height,'base64':base64.b64encode(image.tobytes()).decode()})
 b['channels']=channels;b['inventory']=inventory
 out.write_text(json.dumps(b,separators=(',',':')),encoding='utf-8')
