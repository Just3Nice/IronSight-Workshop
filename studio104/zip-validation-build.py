"""Generate an isolated candidate without overwriting the checked-in release."""
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[1]
old=(root/'studio103/zip.js').read_text().strip()
new=(root/'studio104/zip-validation.js').read_text().strip()
base=(root/'Workshop_104.html').read_text()
if base.count(old)!=1: raise SystemExit('Expected exactly one baseline ZIP parser')
candidate=base.replace(old,new,1)
out=root/'Workshop_104_zip_candidate.html'
out.write_text(candidate,encoding='utf-8')
print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
