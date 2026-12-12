const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const lib=fs.readFileSync(__dirname+'/TF2_Extractor.html','utf8').split('<script>')[1].split('/* UI */')[0];
const source=lib.slice(lib.indexOf('function parsePCF96'));
vm.runInThisContext(source);
const zero=Buffer.alloc(1),str=s=>Buffer.concat([Buffer.from(s),zero]);
const u=n=>Buffer.from(le4(n)),s=n=>Buffer.from(le2(n));
const file=(path,...parts)=>{let f=new File(parts,path.split('/').pop());f.webkitRelativePath=path;return f};
function fixture(v,corrupt=false){
 const pcf=Buffer.concat([str('<!-- dmx encoding binary 2 format pcf 1 -->\n'),s(4),str('DmElement'),str('particleSystemDefinitions'),str('DmeParticleSystemDefinition'),str('material'),u(2),s(0),str('root'),Buffer.alloc(16),s(2),str('spark'),Buffer.alloc(16),u(1),s(1),Buffer.from([15]),u(1),u(1),u(1),s(3),Buffer.from([5]),str('Effects\\Demo.vmt')]);
 const vmt=Buffer.from('"Patch" { include "materials/effects/parent.vmt" "$BaseTexture" "Effects/Demo" // $detail ignored\n }');
 const tex=Buffer.alloc(84);tex.write('VTF');tex.writeUInt32LE(7,4);tex.writeUInt32LE(2,8);tex.writeUInt32LE(80,12);tex.writeUInt16LE(1,16);tex.writeUInt16LE(1,18);tex.writeUInt16LE(1,24);tex[56]=1;tex.fill(255,80);
 const entry=(ext,path,data,pre,id,off)=>Buffer.concat([str(ext),str(path),str('Demo'),u(crc(data)),s(pre),s(id),u(off),u(data.length-pre),s(65535),data.subarray(0,pre),zero,zero]);
 const tree=Buffer.concat([entry('pcf','particles',pcf,4,32767,0),entry('vmt','materials/effects',vmt,vmt.length,1,0),entry('vtf','materials/effects',tex,8,5,7),entry('vtf','materials/../../bad',tex,0,0,0),zero]);
 const dir=file('tf/test_dir.vpk',u(0x55aa1234),u(v),u(tree.length),v===1?zero.slice(0,0):Buffer.concat([u(pcf.length-4),Buffer.alloc(12)]),tree,pcf.subarray(4));
 if(corrupt)tex[82]=22;
 return [dir,file('tf/test_005.vpk',Buffer.alloc(7),tex.subarray(8)),file('tf/materials/effects/parent.vmt','Patch { "include" "effects/demo" }'),file('tf/materials/unrelated.vtf',tex)]
}
(async()=>{
 assert.equal(crc(encode('123456789')),0xcbf43926);
 for(const v of [1,2]){
  const db=await scan(fixture(v));assert.equal(db.entries.size,5);assert.equal(db.errors.length,0);
  const p=await resolve(db,db.pcf);assert.equal(p.files.size,4);assert.equal(p.missing.size,0);assert.equal(p.errors.length,0);assert.equal(p.systems[0].count,1);
  for(const mode of ['full','vtf']){
   const chunks=[],r=await exportZip(p,mode,b=>chunks.push(b));assert.equal(r.files.length,mode==='full'?4:1);assert.equal(r.errors.length,0);
   if(process.argv[2])fs.writeFileSync(process.argv[2]+'/test'+v+mode+'.zip',Buffer.concat(chunks))
  }
  const partial=await scan(fixture(v).slice(0,1)),incomplete=await resolve(partial,partial.pcf);
  assert.equal(incomplete.missing.get('materials/effects/demo.vtf'),'tf/test_005.vpk');
  const bad=await scan(fixture(v,true));const report=await exportZip(await resolve(bad,bad.pcf),'vtf',()=>{});assert.equal(report.files.length,0);assert(report.errors[0].includes('CRC32'));
 }
 assert.equal((await scan([file('tf/bad_dir.vpk','bad')])).errors.length,1);
 assert(!valid('materials/../a.vtf'));assert.equal(knownVMT.length,1040);assert.equal(knownVTF.length,860);
 console.log('OK: VPK 1/2, CRC32, preload, embedded and external data, PCF, recursive VMT, VTF-only, missing volume, path safety, truncated input')
})()
