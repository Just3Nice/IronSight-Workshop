"""Local-only Workshop catalog -> normalized per-piece transfer bundle.
No network, no archive extraction, no game asset output unless explicitly requested by user.
Requires Pillow; use only with resources you have permission to access.
"""
import argparse,base64,hashlib,io,json,math,re,struct,zipfile
from pathlib import Path
from PIL import Image
LIMIT=32*1024*1024
def decode(p,k,fmt):
 return [x[0] for x in struct.iter_unpack(fmt,base64.b64decode(p[k],validate=True))]
def split_mesh(g,asset,div):
 raw=[];allpos=[];triangles=0;mixed=0;missing=0
 for mi,p in enumerate(g['parts']):
  v=decode(p,'pos','<f');n=decode(p,'nrm','<b');u=decode(p,'uv','<H');idx=decode(p,'idx','<H');count=len(v)//3
  if not(count and len(v)==count*3==len(n) and len(u)==count*2 and idx and len(idx)%3==0 and max(idx)<count):raise ValueError('geometry channel mismatch')
  if not all(math.isfinite(x) for x in v):raise ValueError('nonfinite position')
  if any(x>div for x in u):raise ValueError('UV outside supported atlas')
  pid=decode(p,'pid','<B') if p.get('pid') else None
  if pid is not None and len(pid)!=count:raise ValueError('piece channel length')
  groups={}
  for i in range(0,len(idx),3):
   tri=idx[i:i+3];triangles+=1
   if pid is None:key='unclassified';missing+=1
   elif len({pid[j] for j in tri})==1:key='piece-'+str(pid[tri[0]])
   else:key='mixed';mixed+=1
   groups.setdefault(key,[]).extend(tri)
  for key,indices in groups.items():
   remap={};pos=[];nrm=[];uv=[];out=[]
   for j in indices:
    if j not in remap:
     remap[j]=len(remap);pos.extend(v[3*j:3*j+3]);nrm.extend(max(-1,x/127) for x in n[3*j:3*j+3]);uv.extend(x/div for x in u[2*j:2*j+2])
    out.append(remap[j])
   raw.append({'id':f'mesh-{mi}-{key}','role':'unknown','pos':pos,'nrm':nrm,'uv':uv,'idx':out})
   allpos.extend(pos)
 if not raw or len(raw)>512 or triangles>250000:raise ValueError('adapter mesh budget')
 lo=[min(allpos[i::3]) for i in range(3)];hi=[max(allpos[i::3]) for i in range(3)];span=max(b-a for a,b in zip(lo,hi))
 if span<=0:raise ValueError('degenerate bounds')
 center=[(a+b)/2 for a,b in zip(lo,hi)]
 for p in raw:p['pos']=[(x-center[i%3])/span for i,x in enumerate(p['pos'])]
 assert sum(len(p['idx'])//3 for p in raw)==triangles
 meta={'parts':len(raw),'triangles':triangles,'mixedPieceTriangles':mixed,'unclassifiedTriangles':missing,'normalization':{'center':center,'maxExtent':span}}
 return {'id':asset,'parts':raw},meta
def load(z,rows,asset):
 r=rows[asset];name=r['file']
 if Path(name).name!=name or '\\' in name:raise ValueError('unsafe manifest path')
 path='guns/'+name
 if sum(i.filename==path for i in z.infolist())!=1:raise ValueError('missing or duplicate archive member')
 info=z.getinfo(path)
 if info.file_size>64*1024*1024:raise ValueError('asset byte budget')
 b=z.read(info)
 if hashlib.sha256(b).hexdigest()!=r['hash']:raise ValueError('manifest hash mismatch')
 s=b.decode();g=json.JSONDecoder().raw_decode(s[s.index('{'):])[0]
 return g,r['hash']
def make_bundle(archive,html,source_id,target_id):
 text=html.read_text(encoding='utf-8');rows={r['id']:r for r in json.loads(text.split('const rows94=')[1].split(';',1)[0])}
 m=re.search(r'vUv\s*=\s*aUv\s*/\s*([0-9]+(?:\.[0-9]*)?)\s*;',text) or re.search(r'aUv\s*/\s*([0-9]+(?:\.[0-9]*)?)',text)
 if not m:raise ValueError('cannot verify UV divisor')
 div=float(m.group(1))
 with zipfile.ZipFile(archive) as z:
  s,sh=load(z,rows,source_id);t,th=load(z,rows,target_id)
  sm,si=split_mesh(s,source_id,div);tm,ti=split_mesh(t,target_id,div)
  image=Image.open(io.BytesIO(base64.b64decode(s['d'].split(',')[1],validate=True)))
  if image.width*image.height>4096*4096:raise ValueError('image budget')
  original=list(image.size);image=image.convert('RGBA');image.thumbnail((512,512))
  meta={'sourceId':source_id,'targetId':target_id,'sourceSHA256':sh,'targetSHA256':th,'uvDivisor':div,'source':si,'target':ti,'originalDiffuseSize':original,'sampleDiffuseSize':list(image.size),'warnings':['IDs local to exact source file and raw mesh indices; not semantic labels','all roles unknown; explicit mapping confirmation required','independent bounding-box normalization; no inferred alignment','local bundle contains game-derived data; do not redistribute']}
  return {'source':sm,'target':tm,'texture':{'width':image.width,'height':image.height,'base64':base64.b64encode(image.tobytes()).decode()},'meta':meta}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('html',type=Path);p.add_argument('source');p.add_argument('target');p.add_argument('output',type=Path);args=p.parse_args()
 bundle=make_bundle(args.archive,args.html,args.source,args.target);data=json.dumps(bundle,separators=(',',':'))
 if len(data.encode())>LIMIT:raise ValueError('bundle exceeds lab file-size limit')
 with args.output.open('x',encoding='utf-8') as f:f.write(data)
 print(json.dumps(bundle['meta']))
if __name__=='__main__':main()
