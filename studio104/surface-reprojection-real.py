"""Prepare local, ephemeral normalized geometry + diffuse samples from verified archive.
Never upload fixture, original texture or derived pixels; only numeric report is exported."""
import base64,hashlib,io,json,re,struct,sys,zipfile
from pathlib import Path
from PIL import Image
archive,html,out=map(Path,sys.argv[1:4])
text=html.read_text(encoding='utf-8')
rows={r['id']:r for r in json.loads(text.split('const rows94=')[1].split(';',1)[0])}
# Bind UV conversion to the actual editor's shader, not an assumed quantization.
m=re.search(r'vUv\s*=\s*aUv\s*/\s*([0-9]+(?:\.[0-9]*)?)\s*;',text)
if not m:
 m=re.search(r'aUv\s*/\s*([0-9]+(?:\.[0-9]*)?)',text)
if not m: raise ValueError('UV divisor not found in shader; no inferred conversion')
div=float(m.group(1))
def load(z,id):
 r=rows[id];b=z.read('guns/'+r['file'])
 if hashlib.sha256(b).hexdigest()!=r['hash']:raise ValueError('hash '+id)
 s=b.decode();g=json.JSONDecoder().raw_decode(s[s.index('{'):])[0]
 return g,r
def decoded(g,id):
 pos=[];nrm=[];uv=[];idx=[]
 for p in g['parts']:
  v=list(x[0] for x in struct.iter_unpack('<f',base64.b64decode(p['pos'],validate=True)))
  n=list(x[0]/127 for x in struct.iter_unpack('<b',base64.b64decode(p['nrm'],validate=True)))
  u=list(x[0]/div for x in struct.iter_unpack('<H',base64.b64decode(p['uv'],validate=True)))
  i=list(x[0] for x in struct.iter_unpack('<H',base64.b64decode(p['idx'],validate=True)))
  count=len(v)//3
  if not(count and len(v)==count*3==len(n) and len(u)==count*2 and len(i)%3==0 and max(i)<count):raise ValueError('geometry shape')
  idx.extend(j+len(pos)//3 for j in i);pos.extend(v);nrm.extend(n);uv.extend(u)
 if len(pos)//3>65536:raise ValueError('combined mesh exceeds experimental adapter budget')
 if any(x<0 or x>1 for x in uv):raise ValueError('UV outside [0,1], wrapping not implemented')
 lo=[min(pos[i::3]) for i in range(3)];hi=[max(pos[i::3]) for i in range(3)]
 span=max(b-a for a,b in zip(lo,hi))
 if span<=0:raise ValueError('degenerate bounds')
 center=[(a+b)/2 for a,b in zip(lo,hi)]
 pos=[(x-center[i%3])/span for i,x in enumerate(pos)]
 return {'id':id,'parts':[{'id':'whole-mesh','role':'unknown','pos':pos,'nrm':nrm,'uv':uv,'idx':idx}]},{'vertices':len(pos)//3,'triangles':len(idx)//3,'normalization':{'center':center,'maxExtent':span}}
with zipfile.ZipFile(archive) as z:
 assert len(z.infolist())==369
 pairs=[]
 for a,b in [('acr','v-acr-33133'),('v-m4a1-ice','qbz95')]:
  try:
   ga,ra=load(z,a);gb,rb=load(z,b);s,sm=decoded(ga,a);t,tm=decoded(gb,b)
   im=Image.open(io.BytesIO(base64.b64decode(ga['d'].split(',')[1]))).convert('RGBA')
   original=list(im.size);im.thumbnail((512,512))
   pairs.append({'source':s,'target':t,'texture':{'width':im.width,'height':im.height,'base64':base64.b64encode(im.tobytes()).decode()},'meta':{'source':sm,'target':tm,'originalDiffuseSize':original,'sampleDiffuseSize':list(im.size)}})
  except Exception as e:pairs.append({'sourceId':a,'targetId':b,'skip':str(e)})
 out.write_text(json.dumps({'uvDivisor':div,'pairs':pairs},separators=(',',':')))
