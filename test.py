"""Offline Chromium acceptance checks. All inputs are synthetic and local."""
import base64
import io
import json
from pathlib import Path
import shutil
import struct
import tempfile
import unittest
import warnings
import zipfile
import zlib

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
URL = 'https://offline.test/'


def raw(data):
    return data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode()


def b64(data):
    return base64.b64encode(data).decode()


def png(width=1, height=1):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag+data))
    hdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    pixels = zlib.compress((b'\0' + b'\0\0\0\xff' * width) * height)
    image = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', hdr) + chunk(b'IDAT', pixels) + chunk(b'IEND', b'')
    return 'data:image/png;base64,' + b64(image)


def glb():
    asset = b'{"asset":{"version":"2.0"},"scene":0,"scenes":[{}]}'
    asset += b' ' * (-len(asset) % 4)
    return struct.pack('<4sIIII', b'glTF', 2, len(asset)+20, len(asset), 0x4e4f534a) + asset


def part():
    return dict(slot=0, visible=True, matrix=[int(i % 5 == 0) for i in range(16)],
                pos=b64(struct.pack('<9f', 0,0,0,1,0,0,0,1,0)),
                nrm=b64(struct.pack('<9f', *([0,0,1] * 3))),
                uv=b64(struct.pack('<6f', 0,0,1,0,0,1)),
                idx=b64(struct.pack('<3I',0,1,2)))


def skin():
    return dict(format='ironsight-skin', version=1, saved='2026-11-01', res=1,
                model=dict(kind='game', id='private-model'),
                imgs={'private-id':{'src':'camos/private-image'}},
                slots=[{'layers':[dict(img='private-id',type='sticker',opacity=.75,lmask=png())]}])


class Stream(io.BytesIO):
    def seek(self, *args):
        raise io.UnsupportedOperation()


def zipdata(files, method=zipfile.ZIP_DEFLATED, stream=False):
    out = Stream() if stream else io.BytesIO()
    with warnings.catch_warnings(), zipfile.ZipFile(out, 'w', method) as z:
        warnings.simplefilter('ignore', UserWarning)
        for name, data in files:
            z.writestr(name, raw(data))
        z.comment = b'local test'
    return out.getvalue()


def vint(n):
    result = bytearray()
    while n > 127:
        result.append(128 | (n & 127))
        n >>= 7
    result.append(n)
    return bytes(result)


def head5(payload):
    body = vint(len(payload)) + payload
    return struct.pack('<I', zlib.crc32(body)) + body


def file5(name, data=b'example', size=None):
    n = len(data) if size is None else size
    title = name.encode()
    header = b'\x02\x02' + vint(n) + b'\x00' + vint(n) + b'\x20\x00\x00' + vint(len(title)) + title
    return head5(header) + data


def rar5(names, archive_flags=0):
    return (b'Rar!\x1a\x07\x01\x00' + head5(bytes([1,0,archive_flags])) +
            b''.join(file5(name) for name in names) + head5(b'\x05\x00\x00'))


def rar4(names):
    def header(tag, flags, fields=b''):
        body = struct.pack('<BHH', tag, flags, len(fields)+7) + fields
        return struct.pack('<H', zlib.crc32(body) & 65535) + body
    result = b'Rar!\x1a\x07\0' + header(0x73,0,bytes(6))
    for path in names:
        unicode = not path.isascii()
        name = path.encode('ascii','replace')
        if unicode:
            words = path.encode('utf-16le')
            name += b'\0\0' + b''.join(b'\xaa'+words[i:i+8] for i in range(0,len(words),8))
        body = b'file'
        info = struct.pack('<IIBIIBBHI',len(body),len(body),2,zlib.crc32(body),0,20,48,len(name),32)
        result += header(0x74,0x8200 if unicode else 0x8000,info + name) + body
    return result + header(0x7b,0)


class Browser(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        binary = shutil.which('chromium') or shutil.which('google-chrome')
        cls.browser = cls.pw.chromium.launch(executable_path=binary)
        print('Chromium', cls.browser.version)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.errors = []
        self.requests = []
        self.t = self.browser.new_page()
        self.t.set_default_timeout(8000)
        self.t.on('pageerror', lambda err: self.errors.append(str(err)))
        self.t.on('request', lambda r:self.requests.append(r.url))
        self.t.route('**/*', self.route)
        self.page('ProjectCheck.html' if self._testMethodName.startswith('test_check') else 'Start.html')

    def route(self, route):
        if route.request.url in (URL+'Start.html', URL+'ProjectCheck.html'):
            page = ROOT / route.request.url.rsplit('/', 1)[1]
            route.fulfill(content_type='text/html; charset=utf-8', body=page.read_text(encoding='utf-8'))
        else:
            route.abort()

    def page(self, name):
        self.t.goto(URL+name)
        self.assertEqual(self.requests, [URL+name])
        self.requests.clear()

    def tearDown(self):
        self.t.close()
        self.assertEqual(self.errors, [])
        self.assertEqual(self.requests, [])

    def input(self,name,data):
        return dict(name=name,mimeType='application/octet-stream',buffer=raw(data))

    def scan(self,*files):
        self.t.locator('#pages').set_input_files([self.input(n,b) for n,b in files])
        self.t.locator('#report:enabled').wait_for()
        return json.loads(self.t.locator('pre').text_content())

    def load(self, side, data, name='demo.skin.json'):
        self.t.locator('.slot input').nth(side).set_input_files(self.input(name,data))
        self.t.locator('main .loading').wait_for(state='detached')

    def download(self,selector):
        with self.t.expect_download() as event:
            self.t.locator(selector).click()
        result = event.value.path().read_bytes()
        event.value.delete()
        return result

    def report(self):
        self.assertTrue(self.t.locator('#save').is_enabled())
        return json.loads(self.t.locator('#reportText').text_content())

    def assert_disabled(self):
        self.assertTrue(self.t.locator('#save').is_disabled())
        self.assertTrue(self.t.locator('#reportBox').is_hidden())
        self.assertEqual(self.t.locator('#reportText').text_content(),'')

    def languages(self):
        self.t.set_viewport_size(dict(width=390,height=844))
        for i,lang in enumerate(('ru','en','fr','de','ko')):
            self.t.select_option('#lang',index=i)
            self.assertEqual(self.t.locator('html').get_attribute('lang'),lang)
            self.assertTrue(self.t.evaluate('document.body.scrollWidth<=innerWidth'),lang)
            self.assertFalse('undefined' in self.t.locator('body').inner_text())
        self.t.select_option('#lang',index=0)

    def test_scan_open_matching_projects_in_one_page(self):
        archive=zipdata([('maps/one.map.json',{'blocks':[{'x':200}]}),
                         ('maps/two.map.json',{'blocks':[{'x':201}]}),('maps/test.glb',glb())])
        self.scan(('folder.zip',archive),('local.map.json',{'blocks':[{'x':202}]}))
        self.t.locator('#list .entry').nth(1).locator('button').first.click()
        self.t.locator('#checkHost #save:enabled').wait_for()
        self.assertEqual(self.t.locator('#checkHost .inside select').input_value(),'1')
        self.assertEqual(self.t.url, URL+'Start.html')
        self.t.locator('#checkHost #lang').select_option(index=1)
        self.t.locator('#checkHost #scan').click()
        self.assertTrue(self.t.locator('#finder').is_visible())
        self.assertEqual(self.t.locator('#finder #lang').input_value(),'English')
        self.t.locator('#list .entry').last.locator('button').last.click()
        self.t.locator('#checkHost #save:enabled').wait_for()
        r=json.loads(self.download('#checkHost #save'))
        self.assertEqual(r['comparison']['total'],1)
        self.assertIn('201  →  202',self.t.locator('#checkHost main').inner_text())
        self.t.locator('#checkHost #scan').click()
        self.t.locator('#finder #clear').click()
        self.t.locator('#jump').click()
        self.assertTrue(self.t.locator('#checkHost #save').is_disabled())
        self.assertEqual(self.t.locator('#checkHost #reportText').text_content(),'')
        self.assertEqual(self.t.locator('#checkHost main').inner_text(),'')
        self.assertEqual(self.t.url, URL+'Start.html')

    def test_scan_rar_and_privacy(self):
        r5=rar5(['Tools/MapMaker/ui/index.html','Аккаунт/Карта.map.json','art/test.skin.json',
                 'data/client.wpg','docs/report.log','AccountLaunch/user.skin.json','profiles/index.html',
                 'foo/Tools/current.json','private.ui','archive/CommunityTools.zip'])
        r4=rar4(['ui\\weapon-workshop\\index.html','Тест 한글 secret.skin.json','Cache/account.map.json'])
        out=self.scan(('secret-person.rar',r5),('private-four.rar',r4))
        self.assertEqual(out,json.loads(self.download('#report')))
        self.assertEqual([s['format'] for s in out['sources']],['RAR5','RAR4'])
        self.assertEqual([s['files'] for s in out['sources']],[10,3])
        self.assertEqual([s['projects'] for s in out['sources']],[2,1])
        self.assertEqual([s['game'] for s in out['sources']],[1,0])
        self.assertEqual([s['clues'] for s in out['sources']],[3,1])
        self.assertEqual(len(out['editors']),0)
        for token in ('private','secret','Карта','AccountLaunch','Cache','report.log','wpg'):
            self.assertNotIn(token,str(out))
        self.assertNotIn('account.map.json',self.t.locator('#list').inner_text())
        self.assertIn('Карта',self.t.locator('#list').inner_text())
        self.assertIn('Тест 한글',self.t.locator('#list').inner_text())
        self.t.select_option('#filter','projects')
        self.assertEqual(self.t.locator('#list .entry').count(),3)
        self.languages()
        self.t.locator('#clear').click()
        self.assertTrue(self.t.locator('#results').is_hidden())
        self.assertTrue(self.t.locator('#report').is_disabled())
        self.assertEqual(self.t.locator('pre').text_content(),'')

    def test_scan_large_sparse_rar5(self):
        # No huge fixture. I/O across a simulated 5 GiB archive must be bounded.
        length=5*1024**3+29
        start=rar5([])[:-len(head5(bytes([5,0,0])))]+file5('data/file.wpg',b'',length)
        end=file5('MySkin.skin.json')+head5(bytes([5,0,0]))
        answer=self.t.evaluate("""async ([pre,space,post])=>{
          let io=0,names=[];
          const size=pre.length+space+post.length;
          const sparse={size,slice(a,b){
            io+=b-a;
            if(io>65536)throw Error('unbounded read');
            const buf=new Uint8Array(b-a);
            for(let i=a;i<b;i++)buf[i-a]=pre[i]??post[i-space-pre.length]??0;
            return new Blob([buf]);
          }};
          const meta=await Archive.rar(sparse,e=>names.push(e.name));
          return [meta.format,names,io];
        }""",[list(start),length,list(end)])
        self.assertEqual(answer[:2],['RAR5',['data/file.wpg','MySkin.skin.json']])
        self.assertLess(answer[2],65536)

    def test_scan_corrupt_encrypted_split(self):
        clean=rar5(['map.map.json'])
        bad=bytearray(clean)
        bad[8]^=1
        lock=clean[:8]+head5(b'\x04\0')
        out=self.scan(('bad.rar',bytes(bad)),('cut.rar',clean[:-4]),('lock.rar',lock),
                      ('part.rar',rar5(['p.map.json'],1)),('fake.zip',b'!'),('ok.rar',clean))
        self.assertEqual([s['issue'] for s in out['sources']],['crc','broken','locked','split','broken',None])
        self.assertEqual(len(out['matches']),2)
        self.assertEqual([s['id'] for s in out['sources']],list(range(1,7)))
        self.assertNotIn('ok.rar',str(out))

    def test_scan_html_recognition_and_opt_in_export(self):
        trap='<script>throw Error("MUST NOT RUN")</script><img src="https://offline.test/leak">'
        demo=('<title>Ironsight Weapon Workshop</title>\nconst VERSION="0.13.1";'+trap).encode()
        mm=('<title>Map Maker 0.9.0</title>'+trap).encode()
        sources=[('ui/weapon-workshop/index.html',demo),('mapmaker/index.html',mm),
                 ('HTML-1.html',b'<title>Ironsight Revival</title>Weapon Workshop Map Maker'),
                 ('workshop/index.html',b'<title>Camo Workshop</title>'),
                 ('cache/index.html',demo),('other/index.html',b'<title>Skin vote</title>'),
                 ('HTML-2.html','<title>Revival · Local Scan</title>'.encode())]
        blob=zipdata(sources)
        out=self.scan(('Editors.zip',blob),('other.html',demo))
        self.assertEqual(len(out['editors']),2)
        self.assertEqual(out['editors'][0]['declared'],'0.13.1')
        self.assertEqual(out['editors'][1]['titleVersion'],'0.9.0')
        self.assertEqual(out['matches'],[])
        self.assertFalse(out['editors'][0]['exactWorkshop0131'])
        self.assertEqual(len(out['editors'][0]['sha256']),64)
        self.assertIn('Map Maker',self.t.locator('#list').inner_text())
        self.assertNotIn('MUST NOT RUN',str(out))
        self.assertTrue(self.t.locator('#pack').is_disabled())
        self.t.locator('#export summary').click()
        self.t.locator('#choices input').nth(1).check()
        with zipfile.ZipFile(io.BytesIO(self.download('#pack'))) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(set(z.namelist()),{'inventory.json','MapMaker-1.html'})
            self.assertEqual(z.read('MapMaker-1.html'),mm)
            self.assertEqual(len(json.loads(z.read('inventory.json'))['editors']),1)
        self.languages()

    def test_scan_editor_labels_are_hints(self):
        weapon=('<title>Weapon Workshop 0.13.1</title>\nconst VERSION="0.14.0";\n'
                'Open a Camo Workshop design | Shows on | Zones Main Accent Detail Extra')
        level='<title>Map Maker</title>Draw outline (O) / Cut (X) / Round pieces'
        data=self.scan(('workshop.html',weapon.encode()),('mapmaker.html',level.encode()))
        w=next(e for e in data['editors'] if e['candidate']=='Workshop')
        m=next(e for e in data['editors'] if e['candidate']=='MapMaker')
        self.assertEqual((w['titleVersion'],w['declared']),('0.13.1','0.14.0'))
        self.assertEqual(w['labels'],['legacyDesign','layerTarget','namedZones'])
        self.assertEqual(m['labels'],['drawOutline','cutX','roundPiece'])
        self.assertIn('TITLE 0.13.1 / VERSION 0.14.0',self.t.locator('#list').inner_text())
        self.languages()

    def test_scan_account_tools_exception(self):
        yes=['AccountLaunch/tools/2026.12.1/workshop/index.html',
             'Nested/AccountLaunch/TOOLS/mapmaker/index.html','AccountLaunch/tools/current.json']
        no=['Profiles/AccountLaunch/tools/mapmaker/index.html','ACCOUNTLAUNCH/tools/Cache/mapmaker/index.html',
            'AccountLaunch/index.html','AccountLaunch/tools/other/index.html',
            'AccountLaunch/tools/1234/workshop/account.skin.json','AccountLaunch/tools/build/workshop/index.html.bak',
            'AccountLaunch/tools/logs/mapmaker/index.html','AccountLaunch/tools/User Data/mapmaker/index.html',
            'AccountLaunch/AccountLaunch/tools/current.json','Lab.html','Workshop.local.html','MapMaker.local.html']
        body='<title>Map Maker</title>'
        entries=[(p,body if i else '<title>Weapon Workshop</title>') for i,p in enumerate(yes+no)]
        entries.append(('renamed.html','<html data-tool="revival-local"><title>Map Maker</title>'))
        out=self.scan(('a.zip',zipdata(entries)),('b.rar',rar5(yes+no)))
        self.assertEqual([s['clues'] for s in out['sources']],[1,3])
        self.assertEqual([s['editors'] for s in out['sources']],[2,0])
        self.assertEqual([s['projects'] for s in out['sources']],[0,0])
        self.assertNotIn('AccountLaunch',str(out))
        self.assertNotIn('2026.12',str(out))

    def test_scan_folder_and_private_subtrees(self):
        with tempfile.TemporaryDirectory() as temp:
            d=Path(temp) / 'Tools'
            for path in ['ui/map-maker/index.html','WebView2/index.html','AccountLaunch/index.html',
                         'user data/sub/index.html','data/very-private.skin.json','one.map.json','scan.zip']:
                f=d/path
                f.parent.mkdir(parents=True,exist_ok=True)
                f.write_text('<title>Map Maker</title>')
            self.t.locator('#folder').set_input_files(d)
            self.t.locator('#report:enabled').wait_for()
            out=json.loads(self.t.locator('pre').text_content())
            self.assertEqual(len(out['editors']),1)
            self.assertEqual(out['sources'][0]['projects'],2)
            self.assertEqual(out['sources'][0]['otherArchives'],1)
            self.assertNotIn('private',str(out))

    def test_check_supported_map_reorder_and_privacy(self):
        a={'format':'ironsight-map','version':1,'name':'private-title','saved':'t0',
           'groups':{'private-group':'private name','x':'xyz'},
           'imports':{'private-glb':{'glb':b64(glb()),'name':'private-model'}},
           'objects':[dict(id='private-one',type='brush',name='wall',group='private-group',
                           ref='wall',pos=[300,1,-100],size=[3,1,1],rot=[0,90,0],locked=True),
                      dict(id='two',type='import',ref='private-glb',pos=[0,0,0]),
                      dict(id='three',type='entity',ref='spawn_naf',pos=[4,0,1]),
                      dict(id='four',type='entity',ref='spawn_eden',pos=[4,0,1],hidden=True)]}
        self.load(0,a,'a.map.json')
        file=self.report()['files'][0]
        self.assertTrue(file['known'])
        self.assertEqual(file['count'],0)
        totals=file['map']['totals']
        self.assertEqual([totals[k] for k in ['brush','entity','import','groups','hidden','locked','naf','eden']],[1,2,1,2,1,1,1,0])
        b=json.loads(json.dumps(a))
        b['objects'].reverse()
        b['saved']='t1'
        self.load(1,b,'b.map.json')
        out=self.report()
        self.assertEqual(out['comparison']['total'],0)
        self.assertTrue(out['comparison']['byId'])
        self.assertTrue(out['comparison']['reordered'])
        b['objects'][3]['pos'][1]=50
        self.load(1,b,'b.map.json')
        out=self.report()
        self.assertEqual(out['comparison']['changes'],[{'op':'~','path':'/objects/0/pos/1','pathB':'/objects/3/pos/1'}])
        self.assertNotIn('private',str(out['files']))
        self.assertNotIn('private-',str(out))
        self.assertNotIn('/groups/x',str(out))
        del b['objects'][2]
        self.load(1,b,'b.map.json')
        self.assertEqual(self.report()['comparison']['total'],2)
        self.assertEqual(self.report()['comparison']['changes'][1]['op'],'-')
        b['objects'][1]['id']=b['objects'][0]['id']
        self.load(1,b,'b.map.json')
        self.assertFalse(self.report()['comparison']['byId'])
        self.assertIn('mapId',str(self.report()['files'][1]['warnings']))

    def test_check_map_bad_references_and_unknown_revision(self):
        d={'format':'ironsight-map','version':1,
           'groups':{},'imports':{'private-x':{'glb':'nonsense'}},
           'objects':[dict(id='o1',type='brush',ref='bad',group='missing',pos=[1],size=[1,0,2]),
                      dict(id='o2',type='import',ref='private-y',pos=[1,2,3])]}
        self.load(0,d,'a.map.json')
        out=self.report()
        self.assertEqual({x['code'] for x in out['files'][0]['warnings']},
                         {'glb','mapVec','mapSize','mapRef','mapGroup','mapImport'})
        self.assertNotIn('private-',str(out))
        for i in range(5):
            self.t.select_option('#lang',index=i)
            self.assertNotIn('undefined',self.t.locator('main').inner_text())
        self.load(1,dict(d,version=2),'b.map.json')
        self.assertFalse(self.report()['files'][1]['known'])
        self.assertFalse(self.report()['comparison']['excludeRootSaved'])

    def test_check_references_and_compare(self):
        a=skin()
        self.load(0,a)
        first=self.report()['files'][0]
        self.assertEqual(first['stats'],[1,1,1,1])
        self.assertEqual(first['count'],0)
        self.load(1,dict(a,saved='changed'))
        self.assertEqual(self.report()['comparison']['total'],0)
        self.load(1,dict(a,imgs={}))
        result=self.report()
        self.assertEqual(result['files'][1]['warnings'][0]['code'],'missing')
        self.assertNotIn('private-',str(result))
        self.assertEqual(result,json.loads(self.download('#save')))
        self.load(1,dict(a,version=2))
        self.assertFalse(self.report()['files'][1]['known'])
        self.load(1,dict(a,slots=[]))
        self.assertEqual(self.report()['files'][1]['count'],1)
        self.load(1,dict(a,model={'kind':'import'}))
        self.assertEqual(self.report()['files'][1]['warnings'][0]['path'],'/model/glb')
        self.load(1,{},'demo.map.json')
        self.assert_disabled()
        self.t.locator('#clear').click()
        self.assert_disabled()

    def test_check_zone_values_and_batch(self):
        a=skin()
        a['zones']={'Main':dict(parts=[1,2,3],fill='Pattern A',repeats=[3,3],
                               finish={'metallic':0.61},motion={'speed':1.1}),
                    'Accent':dict(parts=[4],finish={'tint':'private-finish'}),
                    'Detail':dict(parts=[5]),'Extra':dict(parts=[])}
        b=json.loads(json.dumps(a))
        b['model']['id']='private-other'
        b['zones']['Main']['finish']['metallic']=0.25
        b['zones']['Main']['repeats'][1]=4
        del b['zones']['Accent']
        self.load(0,a)
        self.assertEqual(self.report()['files'][0]['skinSignals']['zones']['Extra']['parts'],0)
        self.load(1,b)
        r=self.report()
        delta=r['comparison']['skinSignals']
        self.assertEqual(delta['model'],'different')
        self.assertEqual(delta['zones']['Main']['placement']['changed'],1)
        self.assertEqual(delta['zones']['Accent']['finish']['removed'],1)
        self.assertNotIn('private-',str(r))
        self.t.locator('main .values summary').first.click()
        self.assertIn('0.61  →  0.25',self.t.locator('main').inner_text())
        archive=zipdata([('private-a.skin.json',dict(a,saved='later')),
                         ('private-b.skin.json',b),('other.map.json',{'objects':[]})])
        self.t.locator('#seriesTitle').click()
        self.t.locator('#seriesInput').set_input_files([self.input('private.zip',archive),
            self.input('private-c.skin.json',b'{"flag":1,"flag":0}')])
        self.t.locator('#seriesSave:visible').wait_for()
        data=json.loads(self.t.locator('#seriesData').text_content())
        self.assertNotIn('private-',str(data))
        self.assertEqual(data,json.loads(self.download('#seriesSave')))
        rows=data['candidates']
        self.assertEqual([rows[0]['total'],rows[1]['skin']['model'],rows[2]['error'],rows[3]['error']],
                         [0,'different','mismatch','duplicate'])
        self.assertEqual(self.t.locator('#seriesRows button').count(),2)
        self.languages()
        self.t.locator('#seriesRows button').first.click()
        self.t.locator('#seriesPanel:not([open])').wait_for(state='attached')
        self.assertEqual(self.report()['comparison']['total'],0)
        self.assertEqual(self.report()['files'][1]['zip']['projectCount'],3)
        self.load(0,b)
        self.assertEqual(self.t.locator('#seriesData').text_content(),'')
        self.assertFalse(self.t.locator('#seriesRows button').count())

    def test_check_v1_geometry_png_and_glb(self):
        a=skin()
        a.update(geo=dict(v=1,added=-1,parts=[part()]),model=dict(kind='import',glb=b64(glb())))
        self.load(0,a)
        info=self.report()['files'][0]
        self.assertEqual(info['count'],0)
        self.assertEqual(info['geo'],[1,3,1])
        a['geo']['parts'][0].update(slot=5,matrix=[0]*15,uv=b64(b'xyz'),
             idx=b64(struct.pack('<3I',0,1,5)),nrm=b64(struct.pack('<9f',*([float('nan')]*9))))
        a['slots'][0]['layers'][0].update(opacity=110,lmask=png(2,2),canvas=png()[:-6]+'AAAAAA')
        a['model']['glb']=b64(glb()[:-1])
        self.load(0,a)
        info=self.report()['files'][0]
        self.assertEqual(sorted(w['code'] for w in info['warnings']),
                         sorted(['matrix','glb','mesh','mesh','index','slot','opacity','dimensions','png']))
        self.assertEqual(info['geo'],[1,3,0])
        self.languages()

    def test_check_selected_glb_and_external_reference(self):
        def model(buffer_size):
            mesh=dict(asset={'version':'2.0'},scene=0,scenes=[dict(nodes=[0])],
                      nodes=[dict(mesh=0)],meshes=[dict(primitives=[dict(attributes={'POSITION':0})])],
                      buffers=[dict(byteLength=36)],bufferViews=[dict(buffer=0,byteLength=buffer_size)],
                      accessors=[dict(bufferView=0,componentType=5126,count=3,type='VEC3')],
                      images=[dict(uri='https://offline.test/never-fetch.png')])
            body=raw(mesh)
            body+=b' '*(-len(body)%4)
            return (struct.pack('<4sIIII',b'glTF',2,28+len(body)+36,len(body),0x4e4f534a)+body+
                    struct.pack('<II9f',36,0x004e4942,0,0,0,1,0,0,0,1,0))
        data=zipdata([('example.map.json',{'blocks':[]}),('names/one.glb',model(36)),
                      ('names/two.glb',model(72)),('names/three.glb',b'glTF')])
        self.load(0,data,'level.zip')
        self.assertTrue(self.t.locator('.verify').is_disabled())
        for i in range(3):
            self.t.select_option('.inside select',str(i))
            self.t.locator('.verify').click()
            self.t.locator('#save:enabled').wait_for()
            result=self.report()['files'][0]['zip']['modelCheck']
            self.assertEqual(result['selected'],i+1)
            if not i:
                self.assertEqual(result['code'],'glbStructure')
                self.assertEqual([result['meshes'], result['nodes'], result['images'],result['external']], [1]*4)
            else:
                self.assertEqual(result['code'],'glb')
            self.assertNotIn('names/',str(self.report()))
            self.assertNotIn('never-fetch',str(self.report()))
        self.languages()

    def test_check_zip_export_and_exact_copy(self):
        data=b'\xef\xbb\xbf'+json.dumps(skin(),indent=2).encode()+b'\r\n'
        for method,stream in ((0,False),(8,False),(8,True)):
            blob=zipdata([('name/name.skin.json',data),('name/mesh.glb',glb()),('name/notes.txt',b'x')],method,stream)
            self.load(0,blob,'Game export.zip')
            info=self.report()['files'][0]
            self.assertEqual(info['count'],0)
            self.assertEqual(info['zip'],dict(projectCount=1,glbCount=1))
            self.assertEqual(self.download('.inside button:not(.verify)'),data)
            self.assertEqual(self.t.locator('main .warn').count(),0)
        self.load(0,zipdata([('a.skin.json',data)]),'export.zip')
        self.assertEqual(self.report()['files'][0]['zip']['glbCount'],0)
        self.assertIn('.glb',self.t.locator('main .warn').inner_text())
        self.languages()

    def test_check_zip_choose_and_errors(self):
        data=zipdata([('maps/Пример.map.json',{'blocks':[1]}),('docs/test.skin.json',skin()),
                      ('__MACOSX/._ignored.skin.json',b'junk'),('not a project.json',b'{}')])
        self.load(0,data,'mixed.zip')
        self.assert_disabled()
        self.t.select_option('.inside select','0')
        self.t.locator('main .loading').wait_for(state='detached')
        self.assertEqual(self.report()['files'][0]['type'],'map')
        self.assertNotIn('Пример',str(self.report()))
        self.t.select_option('.inside select','1')
        self.t.locator('main .loading').wait_for(state='detached')
        self.assertTrue(self.report()['files'][0]['known'])
        blob=bytearray(zipdata([('s.map.json',b'{"v":1}')],0))
        blob[blob.find(b'{"v":1}')+5]=ord('2')
        self.load(0,bytes(blob),'bad.zip')
        self.assert_disabled()
        self.assertIn('Контрольная сумма',self.t.locator('main').inner_text())
        for b in (data[:-1],zipdata([('user.json',{})]),zipdata([('../p.skin.json',skin())]),
                  zipdata([('map.map.json',{}),('MAP.MAP.JSON',{})]),zipdata([('p.map.json',{})],zipfile.ZIP_BZIP2)):
            self.load(0,b,'reject.zip')
            self.assert_disabled()

    def test_check_malformed_and_limits(self):
        for payload in (b'{',b'[]',b'\xff',b'{"a":1,"\\u0061":2}',b'{"x":1e800}',
                        b'{"x":9007199254740993}',b'{"x":'+b'['*80+b'0'+b']'*80+b'}',
                        {'k'*513:True},b'{"a":0,}',b'{"a":false} trailing'):
            self.load(0,payload,'x.map.json')
            self.assert_disabled()
        self.load(0,skin(),'mislabeled.map.json')
        self.assert_disabled()
        self.load(0,skin(),'project.irtest')
        self.assert_disabled()

    def test_check_map_changes_and_masking(self):
        a={'blocks':[{'turn':0,'x':11}],'html':'<img src=/no>', 'private-identifiers':{'12345678':[1,2]}}
        b={'blocks':[{'x':11,'turn':90}],'html':'<img src=/no>', 'private-identifiers':{'12345678':[1,2]}}
        self.load(0,a,'demo.map.json')
        self.load(1,b,'demo.map.json')
        r=self.report()
        self.assertEqual(r['comparison']['changes'],[dict(op='~',path='/blocks/0/turn')])
        self.assertNotIn('12345678',str(r))
        self.assertNotIn('private-identifiers',str(r))
        self.assertEqual(self.t.locator('img').count(),0)
        self.assertTrue(any(it['path']=='/blocks/*/turn' for it in r['files'][0]['structure']))
        self.load(1,{'blocks':list(range(5400))},'demo.map.json')
        self.assertEqual(len(self.report()['comparison']['changes']),200)
        self.assertEqual(self.report()['comparison']['total'],5402)
        self.languages()

if __name__=='__main__':
    unittest.main(verbosity=2)
