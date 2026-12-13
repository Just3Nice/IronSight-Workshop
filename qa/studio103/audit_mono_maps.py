#!/usr/bin/env python3
"""Audit 33 4x4 diffuse maps in a local Workshop guns/ directory. Stdlib only."""
import argparse,base64,hashlib,json,struct,zlib
from pathlib import Path
IDS='ak47 aks74u an94 arx160 shield cz_bren wolverine emp_msgl fn_fal hk416d honeybadger k2c l96a1 m1014 m1887 ixm5 m60e4 m9a1 mp9-242 mx4storm ots_14 p30l pkp_pecheneg-experiment rm277 rpd rpd-experiment sa80 ops thompson ump uzi vector vss'.split()
def paeth(a,b,c):
 p=a+b-c; q=(abs(p-a),abs(p-b),abs(p-c)); return (a,b,c)[q.index(min(q))]
def decode(raw):
 if raw[:8]!=b'\x89PNG\r\n\x1a\n': raise ValueError('not PNG')
 pos=8; w=h=depth=ctype=inter=None; ids=b''
 while pos<len(raw):
  n=struct.unpack('>I',raw[pos:pos+4])[0]; typ=raw[pos+4:pos+8]; dat=raw[pos+8:pos+8+n]; pos+=12+n
  if typ==b'IHDR': w,h,depth,ctype,_,_,inter=struct.unpack('>IIBBBBB',dat)
  elif typ==b'IDAT': ids+=dat
  elif typ==b'IEND': break
 if depth!=8 or ctype not in (2,6) or inter!=0: raise ValueError('unsupported PNG format')
 bpp=4 if ctype==6 else 3; stride=w*bpp; src=zlib.decompress(ids); out=bytearray(h*stride); prev=bytearray(stride); off=0
 for y in range(h):
  ft=src[off]; off+=1; row=bytearray(src[off:off+stride]); off+=stride
  for i in range(stride):
   a=row[i-bpp] if i>=bpp else 0; b=prev[i]; c=prev[i-bpp] if i>=bpp else 0
   if ft==1: row[i]=(row[i]+a)&255
   elif ft==2: row[i]=(row[i]+b)&255
   elif ft==3: row[i]=(row[i]+(a+b)//2)&255
   elif ft==4: row[i]=(row[i]+paeth(a,b,c))&255
   elif ft!=0: raise ValueError('unknown PNG filter')
  out[y*stride:(y+1)*stride]=row; prev=row
 rgba=bytearray()
 for i in range(0,len(out),bpp): rgba.extend(out[i:i+3]); rgba.append(out[i+3] if bpp==4 else 255)
 return w,h,bytes(rgba)
def main():
 ap=argparse.ArgumentParser(); ap.add_argument('guns_dir',type=Path); ap.add_argument('--json',type=Path); args=ap.parse_args()
 rows=[]; errors=[]
 for ident in IDS:
  p=args.guns_dir/(ident+'.js')
  if not p.is_file(): errors.append({'id':ident,'error':'missing'}); continue
  raw=p.read_bytes()
  try:
   s=raw.decode('utf8'); obj=json.loads(s[s.find('(')+1:s.rfind(')')]); uri=obj.get('d','')
   if not uri.startswith('data:image/png;base64,'): raise ValueError('diffuse data URL missing')
   png=base64.b64decode(uri.split(',',1)[1],validate=True); w,h,rgba=decode(png)
   pixels=[tuple(rgba[i:i+4]) for i in range(0,len(rgba),4)]; unique=set(pixels)
   row={'id':ident,'file_bytes':len(raw),'file_sha256':hashlib.sha256(raw).hexdigest(),'png_sha256':hashlib.sha256(png).hexdigest(),'width':w,'height':h,'unique_rgba':len(unique),'rgba':list(next(iter(unique))) if len(unique)==1 else None,'rgba_sha256':hashlib.sha256(rgba).hexdigest()}
   rows.append(row)
   if (w,h)!=(4,4) or unique!={(140,140,140,255)}: errors.append({'id':ident,'error':'unexpected pixels or dimensions'})
  except Exception as e: errors.append({'id':ident,'error':str(e)})
 result={'expected':len(IDS),'read':len(rows),'errors':errors,'files':rows}
 out=json.dumps(result,indent=2)
 if args.json: args.json.write_text(out+'\n',encoding='utf8')
 print(out)
 raise SystemExit(1 if errors or len(rows)!=len(IDS) else 0)
if __name__=='__main__': main()
