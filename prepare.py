"""Restore gallery90.js in this directory before opening Workshop_103.html."""
from pathlib import Path
from hashlib import sha256
root=Path(__file__).resolve().parent
out=root/'gallery90.js'
data=b''.join((root/f'gallery.part{i:02}').read_bytes() for i in range(3))
if sha256(data).hexdigest()!='dd23063e8e4c9e2fc189f5df23d56b021368bba47da59a0f831c162324bc1f49':
    raise SystemExit('Gallery verification failed')
if out.exists() and out.read_bytes()!=data:
    raise SystemExit('Existing gallery90.js differs. Keep your changes and use a clean checkout.')
if not out.exists(): out.write_bytes(data)
print('Gallery verified. Open Workshop_103.html.')
from subprocess import run
import sys
build=root/'studio103'/'build.py'
args=[] if not (root/'Workshop_103.html').exists() else ['--check']
run([sys.executable,str(build),*args],check=True)
