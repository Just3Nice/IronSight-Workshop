import hashlib,base64,io,json,sys,csv,re,struct
from PIL import Image
from pathlib import Path
import numpy as np,subprocess
code=Path(sys.argv[1]).read_text().split('function preview94(canvas){')[1]
for ext,name in [('vert','VERTEX'),('frag','FRAGMENT')]:
 Path('card.'+ext).write_text(code.split('shader(gl.'+name+'_SHADER,`')[1].split('`')[0])
proc=subprocess.Popen(['./catalog','card.vert','card.frag'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
rows=json.loads(Path(sys.argv[1]).read_text().split('const rows94=')[1].split(';',1)[0])
out=csv.writer(open('inventory.csv','w',newline=''))
out.writerow(['id','kind','maskless','geo','parts','diffuse','max_saturation','pixels','render_saturation','status'])
for r in rows:
 coverage=sat=0;status='ok';geo='';size='';color='';n=0
 try:
  b=(Path(sys.argv[2])/r['file']).read_bytes()
  if hashlib.sha256(b).hexdigest()!=r['hash']: raise ValueError('hash')
  s=b.decode().replace('|| {};','');g=json.JSONDecoder().raw_decode(s[s.index('{'):])[0];geo=type(g['geo']).__name__ if 'geo' in g else ''
  n=len(g['parts']);parts=[]
  for p in g['parts']:
   v,nm,u,i=[base64.b64decode(p[k]) for k in ('pos','nrm','uv','idx')]
   parts.append([v,nm,u,i])
   if not (len(v)==4*len(nm)==3*len(u) and len(i)%6==0 and max(x[0] for x in struct.iter_unpack('<H',i))<len(v)//12): raise ValueError('geometry')
  for k in ['d','m','edge','nm']:
   if k!='d' and not g.get(k): continue
   im=Image.open(io.BytesIO(base64.b64decode(g[k].split(',')[1])));im.load()
   if k=='d':
    img=im.convert('RGBA');size='%sx%s'%im.size
    color=max(x[1] for x in im.convert('RGB').resize((64,64)).convert('HSV').getextrema()[1:2])
  a=np.vstack([np.frombuffer(p[0],dtype='<f4').reshape(-1,3) for p in parts])
  center=(a.min(0)+a.max(0))*.5
  scale=1/max(*(np.ptp(a,axis=0)/[1.6,1.52,3.55]),.001)
  proc.stdin.write(struct.pack('<3I4f',*img.size,n,*center,scale)+img.tobytes())
  for p in parts:
   for v in p:proc.stdin.write(struct.pack('<I',len(v))+v)
  proc.stdin.flush()
  rgba=np.frombuffer(proc.stdout.read(384*192*4),dtype='uint8').reshape(-1,4)
  rgb=rgba[rgba[:,3]>0,:3];coverage=len(rgb)
  if not coverage:raise ValueError('empty')
  sat=round(np.ptp(rgb,axis=1).mean(),2)
 except Exception as e:status=str(e)[:70]
 out.writerow([r['id'],'variant' if r.get('base_id') else 'base',int(bool(r.get('maskless'))),geo,n,size,color,coverage,sat,status])

proc.stdin.close();assert proc.wait()==0
