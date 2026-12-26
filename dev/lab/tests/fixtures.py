"""Small artificial resources for the original editors. No game or account files."""
import base64
import gzip
import json
import math
import struct
import zlib


def encode(value):
    return json.dumps(value, separators=(',', ':')).encode()


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data if isinstance(data,bytes) else encode(data))


def png(w, h, rgb):
    def chunk(tag, data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
    pixels=b''.join(b'\0'+rgb[i*w*3:(i+1)*w*3] for i in range(h))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))
            +chunk(b'IDAT',zlib.compress(pixels))+chunk(b'IEND',b''))


def b64(data):
    return base64.b64encode(data).decode('ascii')


def part(offset=0,broken=False):
    return dict(pos=struct.pack('<12f',offset,0,0,offset+1,0,0,offset+1,1,0,offset,1,0),
                nrm=bytes([0,0,127])*4,uv=struct.pack('<8H',0,0,1024,0,1024,1024,0,1024),
                idx=struct.pack('<6H',0,1,2,0,2,9 if broken else 3))


def build(gid,broken=False):
    data=bytearray()
    def ref(raw,mime='bin'):
        o=len(data)
        data.extend(raw)
        return {'$':[o,len(raw),mime]}
    tex=[]
    parts=[]
    for i,color in enumerate([(252,161,88),(28,183,149)]):
        tex.append(dict(main=bool(i),name='surface'+str(i),
                        d=ref(png(8,8,bytes(color)*64),'image/png'),
                        m=ref(png(8,8,bytes((255,255,255))*64),'image/png')))
        parts.append(dict(tex=i,name='tile'+str(i),
                          **{key:ref(value) for key,value in part(i*1.2,broken).items()}))
    header=encode(dict(v=3,tex=tex,parts=parts))
    return gzip.compress(struct.pack('<I',len(header))+header+bytes(data),mtime=0)


def fixture_skin(target,damaged=True):
    layout=[('gun','Tile'),('alt','Extra'),('att','Surface')]
    if damaged:layout+=[('att','Out of range'),('gun','Absent')]
    models=[]
    for i,(kind,name) in enumerate(layout):
        gid='synthetic'+str(i)
        file='pack'+str(i)+'.bin'
        payload=build(gid,broken=i==3)
        if i!=4:save(target/'data'/file,base64.b64encode(payload))
        models.append(dict(name=name,kind_of=kind,id=gid,at=[file,0,len(payload)],kind='Objects',
                           cat='Objects',group='Shapes',base='Shape',variant=name,tris=4))
    models.append(dict(name='Legacy',id='legacy',kind_of='gun',cat='Objects',tris=2))
    save(target/'data/catalog.json',dict(models=models))
    save(target/'camos/index.json',dict(camos=[dict(key='pixel',name='Pixel',file='dot.png')]))
    save(target/'camos/dot.png',png(4,4,bytes((65,103,220))*16))
    save(target/'guns/legacy.json',dict(d='camos/dot.png',parts=[{k:b64(v) for k,v in part().items()}]))
    save(target/'profile/data/other.bin',b'data outside the catalogue')


def fixture_map(target,damaged=True):
    pos=struct.pack('<9f',0,0,0,1,0,0,0,1,0)
    doc={'asset':{'version':'2.0'},'bufferViews':[dict(buffer=0,byteLength=len(pos))],
         'accessors':[dict(bufferView=0,componentType=5126,count=3,type='VEC3')],
         'nodes':[dict(mesh=0,name='single')],'meshes':[dict(primitives=[dict(attributes={'POSITION':0})])]}
    asset=b'one.bin'
    header=encode(doc)
    pack=(b'TEST'+struct.pack('<IH',1,len(asset))+asset+struct.pack('<I',len(header))
          +header+struct.pack('<I',len(pos))+pos)
    h=0x811c9dc5
    for n in pack:h=((h^n)*0x01000193)&0xffffffff
    payload=b'RVG1'+struct.pack('<I',len(pack))+pack
    w=16
    height=math.ceil(len(payload)/(w*3))
    save(target/'models/packs/tile.png',png(w,height,payload.ljust(height*w*3,b'\0')))
    save(target/'models/thumbs/thumb.png',png(10,1,bytes((124,197,219))*10))
    models=[dict(path='sample/one',id='single',bundle='one.bin',group='Shapes',sub='Tile',
                 label='Sample triangle',size=[1,1,0.01],thumb=['thumb.png',0])]
    if damaged:
        models.append(dict(models[0],path='sample/two',id='absent',label='No geometry'))
        models.append(dict(models[0],path='sample/three',bundle='invalid',label='No pack'))
    save(target/'models/catalog.json',dict(models=models,packs={'one.bin':['tile.png',h]}))
