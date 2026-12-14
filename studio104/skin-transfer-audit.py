"""Audit real catalog geometry compatibility. Never output geometry or texture bytes."""
import sys,json,hashlib,base64,zipfile,re,struct
from pathlib import Path
archive=Path(sys.argv[1])
html=Path(sys.argv[2]).read_text(encoding='utf-8')
rows=json.loads(html.split('const rows94=')[1].split(';',1)[0])
by={r['id']:r for r in rows}
def load(z,id):
 r=by[id];b=z.read('guns/'+r['file'])
 if hashlib.sha256(b).hexdigest()!=r['hash']:raise ValueError('hash '+id)
 s=b.decode();g=json.JSONDecoder().raw_decode(s[s.index('{'):])[0]
 if not g.get('parts'):raise ValueError('no raw parts '+id)
 return g
def fingerprint(g):
 # Exact, conservative comparison of all raw part fields plus piece metadata.
 # No inference from similar names or bounding boxes.
 parts=g['parts'];v=t=0
 for p in parts:
  pos,nrm,uv,idx=[base64.b64decode(p[k],validate=True) for k in ('pos','nrm','uv','idx')]
  if not (len(pos)>0 and len(pos)%12==0 and len(pos)==4*len(nrm)==3*len(uv) and len(idx)>0 and len(idx)%6==0):raise ValueError('channel length')
  count=len(pos)//12
  if max(x[0] for x in struct.iter_unpack('<H',idx))>=count:raise ValueError('index')
  if p.get('pid') and len(base64.b64decode(p['pid'],validate=True))!=count:raise ValueError('piece IDs')
  v+=count;t+=len(idx)//6
 payload=json.dumps({'parts':parts,'pieces':g.get('pieces')},sort_keys=True,separators=(',',':')).encode()
 return hashlib.sha256(payload).hexdigest(),v,t
def check_pair(z,a,b):
 ga,gb=load(z,a),load(z,b);fa,va,ta=fingerprint(ga);fb,vb,tb=fingerprint(gb)
 return {'sourceId':a,'targetId':b,'exactRawPartsAndPieces':fa==fb,'sourceVertices':va,'targetVertices':vb,'sourceTriangles':ta,'targetTriangles':tb,'sourcePartCount':len(ga['parts']),'targetPartCount':len(gb['parts'])}
with zipfile.ZipFile(archive) as z:
 assert len(z.infolist())==369
 pairs=[check_pair(z,'acr','v-acr-33133'),check_pair(z,'acr','v-ak47-33058')]
 assert not pairs[1]['exactRawPartsAndPieces'],'unrelated fixture unexpectedly matches'
 # Find actual same-family pairs, including at least one exact match if available.
 variants=[r for r in rows if r.get('base_id') in by]
 for r in variants[:30]:
  pair=check_pair(z,r['base_id'],r['id'])
  if pair['exactRawPartsAndPieces']:
   if not any(p['sourceId']==pair['sourceId'] and p['targetId']==pair['targetId'] for p in pairs):pairs.append(pair)
   break
 # ICE identifiers discovered from manifest rather than fabricated.
 ice=[r['id'] for r in rows if 'ice' in r['id'].lower()]
 report={'kind':'real-catalog compatibility audit only','archiveCount':369,'pairs':pairs,'iceCandidateIds':ice,'exactPairFound':any(p['exactRawPartsAndPieces'] for p in pairs),'limits':['raw equality is conservative','no stable semantic part IDs established','no actual skin applied or exported','no geometry or textures emitted']}
 Path('studio104/skin-transfer-audit.json').write_text(json.dumps(report,indent=2))
 print(json.dumps(report))
