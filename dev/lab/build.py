"""Build Lab.html. Reuse the pinned, embedded engine unless --vendor is supplied."""
import argparse
import base64
import gzip
import hashlib
import io
import pathlib
import re
import tarfile
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
OUTPUT = HERE.parents[1]/'Lab.html'
THREE = 'LPTOslYQXFkmvceQjFTNnVVli2LaVF6C99Pv34fJypp8NbQLbTlu3KinZ0zURghS5zEehK+VQyvWuPZ/Sm8fzw=='
FFLATE = '1a6e46e8326edb06cf0a47c23f12bf9e4dcbe684c9aa40689024ce117061e34a'
FILES = ['build/three.min.js'] + [
    'examples/js/'+path+'.js' for path in [
        'controls/OrbitControls','controls/TransformControls','environments/RoomEnvironment',
        'loaders/GLTFLoader','loaders/OBJLoader','libs/fflate.min','loaders/FBXLoader',
        'exporters/GLTFExporter','exporters/OBJExporter'
    ]
]
def load(name):
    return (HERE/name).read_text(encoding='utf-8')

def archive(filename, url):
    if args.vendor_dir:
        return (pathlib.Path(args.vendor_dir)/filename).read_bytes()
    with urllib.request.urlopen(url,timeout=60) as response:
        return response.read(12000000)

def vendor():
    primary=archive('three.tgz','https://registry.npmjs.org/three/-/three-0.147.0.tgz')
    license_source=archive('ff.tgz','https://registry.npmjs.org/fflate/-/fflate-0.6.9.tgz')
    if base64.b64encode(hashlib.sha512(primary).digest()).decode()!=THREE or hashlib.sha256(license_source).hexdigest()!=FFLATE:
        raise RuntimeError('Unexpected upstream bytes')
    with tarfile.open(fileobj=io.BytesIO(primary),mode='r:gz') as lib, tarfile.open(fileobj=io.BytesIO(license_source),mode='r:gz') as ff:
        notice=b'Three.js r147\n'+lib.extractfile('package/LICENSE').read()+b'\nfflate 0.6.9\n'+ff.extractfile('package/LICENSE').read()
        sources=[lib.extractfile('package/'+name).read() for name in FILES]
    (HERE/'NOTICES.txt').write_bytes(notice)
    data=b'/*\n'+notice+b'\n*/\n'+b'\n;\n'.join(sources)
    return hashlib.sha256(data).hexdigest(),base64.b64encode(gzip.compress(data,mtime=0)).decode()

def bundle():
    if args.vendor or args.vendor_dir:
        checksum,pack=vendor()
    else:
        checksum,pack=re.search(r'<script type="application/octet-stream" id="engine" data-hash="([a-f0-9]+)">([a-zA-Z0-9+/=]+)</script>',OUTPUT.read_text(encoding='utf-8')).groups()
    actual=gzip.decompress(base64.b64decode(pack))
    if hashlib.sha256(actual).hexdigest()!=checksum or load('NOTICES.txt').strip().encode() not in actual:
        raise RuntimeError('Corrupt vendor package')
    items=['<script type="application/octet-stream" id="engine" data-hash="'+checksum+'">'+pack+'</script>']
    # Only the three known synthetic ZIPs are embedded as audit demos.
    for key,expected in {
        'group':'c5661268bc0f9e416a9ac84b74cd2d8ebf7dd4636a87c7943b6ae2fd5c211e47',
        'L':'847ede88963666a74627ce01cfe67d803ad053c2aa678cf5fa27f7a726d128c9',
        'cut':'84c11fdb886d19331ef24c6e5bcd933dd3d8012829794abeabf1746b73042238',
    }.items():
        raw=(OUTPUT.parent/'examples'/'map'/(key+'-export.zip')).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=expected:
            raise RuntimeError('Unexpected demo ZIP '+key)
        items.append('<script type="application/octet-stream" id="qa-data-'+key+'">'+base64.b64encode(raw).decode()+'</script>')
    for name in ('../archive','../../studio/attachments','../../studio/assembly','../../studio/samples','../../studio/map-measure','../../studio/plan-shape','../../studio/read-map-glb','map-audit','drawing','map-panel','fitting-i18n','fitting-panel','fitting','transfer','transfer-panel','schema','legacy','catalog','labels','shelf','mesh-io','runtime','map','skin','gestures','transform','app'):
        text=load(name+'.js')
        if '</script' in text.lower():
            raise ValueError(name)
        items.append('<script id="'+name.split('/')[-1]+'">\n'+text.strip()+'\n</script>')
    data=load('layout.html').replace('<!-- BUNDLE -->','\n'.join(items))
    if args.check:
        if data!=OUTPUT.read_text(encoding='utf-8'):
            raise SystemExit('Run python dev/lab/build.py')
    else:
        OUTPUT.write_text(data,encoding='utf-8')
    print('Editor Lab',len(data.encode()),'bytes. Engine SHA-256',checksum)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--vendor',action='store_true')
    parser.add_argument('--vendor-dir')
    args=parser.parse_args()
    bundle()
