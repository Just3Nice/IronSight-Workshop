"""Build isolated candidate using boundaries of actual 0.104 ZIP parser."""
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[1]
new=(root/'studio104/zip-validation.js').read_text(encoding='utf-8').strip()
base=(root/'Workshop_104.html').read_text(encoding='utf-8')
a='async function guns103(file){'
b='\nfunction install94(){'
if base.count(a)!=1 or base.count(b)!=1: raise SystemExit('Expected exact baseline parser boundaries')
i=base.index(a);j=base.index(b,i)
candidate=base[:i]+new+'\n'+base[j:]
out=root/'Workshop_104_zip_candidate.html'
out.write_text(candidate,encoding='utf-8')
print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
