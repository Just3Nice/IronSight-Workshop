"""Rebuild guns.zip and verify the local catalog. Python 3.8+, no dependencies."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
import json,sys
base=Path(__file__).resolve().parent
target=base/'guns.zip'
expected='0ad955e30f8966c8284c6cc7827f1ab427c6c48bf5ad517e210177d2a6489d6e'
def digest(p):
 h=sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
if not target.exists():
 with NamedTemporaryFile(dir=base,delete=False) as out:
  tmp=Path(out.name)
  for i in range(13):
   with (base/f'guns.zip.part{i:02d}').open('rb') as src:copyfileobj(src,out)
 if digest(tmp)!=expected:raise SystemExit('Invalid ZIP parts')
 tmp.rename(target)
if digest(target)!=expected:raise SystemExit('Unexpected guns.zip. Use a clean directory.')
with ZipFile(target) as z:
 if len(z.infolist())!=369 or z.testzip():raise SystemExit('Damaged archive')
 if '--verify-only' not in sys.argv:
  for entry in z.infolist():
   dest=base/entry.filename
   if dest.parent!=base/'guns' or dest.suffix!='.js' or dest.parent.is_symlink() or dest.is_symlink():raise SystemExit('Unexpected path')
   if dest.exists() and dest.read_bytes()!=z.read(entry):raise SystemExit('Local changes: '+entry.filename)
  z.extractall(base)
  print(base/'guns')
print('Verified guns.zip, 369 files, SHA-256',expected)
