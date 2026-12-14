"""Generate cache candidate from exact 0.104 baseline; do not overwrite release."""
from pathlib import Path
from hashlib import sha256
root=Path(__file__).resolve().parents[1]
here=root/'studio104'
s=(root/'Workshop_104.html').read_text(encoding='utf-8')
def once(a,b):
 global s
 if s.count(a)!=1: raise SystemExit('Expected single anchor: '+a)
 s=s.replace(a,b,1)
once('async function read94(row,file){',(here/'asset-cache.js').read_text()+'\nasync function read94Uncached104(row,file){')
# The verified facade is defined before install94 can use it; read94 is hoisted.
a='const gunLoads = new Map();'
b='async function loadGunsNamed(names) {'
if s.count(a)!=1 or s.count(b)!=1: raise SystemExit('Loader anchors missing')
i=s.index(a);j=s.index(b,i)
s=s[:i]+(here/'asset-cache-runtime.js').read_text()+'\n'+s[j:]
out=root/'Workshop_104_cache_candidate.html'
out.write_text(s,encoding='utf-8')
print(out.name,sha256(out.read_bytes()).hexdigest())
