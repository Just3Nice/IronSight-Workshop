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
once('const geoCache = [];',(here/'asset-cache-geometry.js').read_text()+'\nconst geoCache = []');
old_geometry = """  const parts = g.parts.map(p => {
    const pos = new Float32Array(b64buf(p.pos)), nrm = new Int8Array(b64buf(p.nrm)), uv = new Uint16Array(b64buf(p.uv)), idx = new Uint16Array(b64buf(p.idx));
    const vertexCount = pos.length / 3;
    if (!Number.isInteger(vertexCount) || !vertexCount || nrm.length !== pos.length ||
        uv.length !== vertexCount * 2 || !idx.length || idx.length % 3) throw new Error("Несогласованные массивы геометрии.");
    for (let k = 0; k < pos.length; k++) if (!Number.isFinite(pos[k])) throw new Error("Геометрия содержит NaN или Infinity.");
    for (let k = 0; k < idx.length; k++) if (idx[k] >= vertexCount) throw new Error("Индекс геометрии выходит за границы вершин.");
    const pid = p.pid ? new Uint8Array(b64buf(p.pid)) : null;
    if (pid && pid.length !== vertexCount) throw new Error("Несогласованная карта частей геометрии.");
    for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k + a]); hi[a] = Math.max(hi[a], pos[k + a]); }
    const o = { pos, nrm, uv, idx, camo: !!p.camo && !!p.pid, scale: p.scale, pid, triBase, nTri: idx.length / 3 };
    triBase += o.nTri;
    return o;
  });"""
new_geometry = """  const parts = g.parts.map(p => {
    const o=decodedPartCache104.get(p);
    for(let k=0;k<o.pos.length;k+=3)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],o.pos[k+a]);hi[a]=Math.max(hi[a],o.pos[k+a]);}
    o.triBase=triBase;triBase+=o.nTri;return o;
  });"""
once(old_geometry, new_geometry);
once('for (const [id, record] of plan.models) importedModels.set(id, record);',
     'for (const [id, record] of plan.models) { const previous=importedModels.get(id); if(previous) importedGeometrySnapshots104.invalidate(previous); importedModels.set(id, record); }');

# The verified facade is defined before install94 can use it; read94 is hoisted.
a='const gunLoads = new Map();'
b='async function loadGunsNamed(names) {'
if s.count(a)!=1 or s.count(b)!=1: raise SystemExit('Loader anchors missing')
i=s.index(a);j=s.index(b,i)
s=s[:i]+(here/'asset-cache-runtime.js').read_text()+'\n'+s[j:]
out=root/'Workshop_104_cache_candidate.html'
out.write_text(s,encoding='utf-8')
print(out.name,sha256(out.read_bytes()).hexdigest())
