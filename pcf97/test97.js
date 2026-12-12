const fs=require('fs'),assert=require('node:assert/strict');
let root=process.argv[2]||'materials',pcf=process.argv[3]||'pcf';
eval(['parser.js','material.js','assets.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')+`
async function test(){
 const f=fs.readdirSync(root,{recursive:true}).filter(x=>x.endsWith('.vmt')).map(name=>({name:name.split('/').pop(),webkitRelativePath:'materials/'+name,text:async()=>fs.readFileSync(root+'/'+name,'utf8')}));
 console.log(await importFiles97(f,()=>{}));let c=0,m=0,h={};
 for(const file of fs.readdirSync(pcf).filter(x=>x.endsWith('.pcf'))){
  for(const s of parsePCF96(fs.readFileSync(pcf+'/'+file))){
   let spec=styleSpec97(compile96(s));for(const l of spec.layers){c++;m+=+l.vmt97;h[style97(l)]=(h[style97(l)]||0)+1}
  }
 }
 console.log(c,m,h);assert(m>0);
 for(const fmt of [0,13,14,15]){
  const b=Buffer.alloc(144);b.write('VTF');b.writeUInt32LE(7,4);b.writeUInt32LE(2,8);b.writeUInt32LE(80,12);b.writeUInt16LE(4,16);b.writeUInt16LE(4,18);b.writeUInt16LE(1,24);b.writeUInt32LE(fmt,52);b[56]=1;
  if(fmt===0)b.set([255,0,0,255],80);
  else{b.writeUInt16LE(0xf800,fmt===13?80:88);if(fmt===14)b.fill(255,80,88);if(fmt===15)b[80]=255}
  assert.deepEqual(Array.from(vtf97(b).data.slice(0,4)),[255,0,0,255]);assert.throws(()=>vtf97(b.subarray(0,83)))
 }
 assert.deepEqual(vmt97('"UnlitGeneric" { "$basetexture" "effects/ember" "$additive" 1 "$overbrightfactor" 2 }'),{tex:'effects/ember',add:true,gain:2});
 console.log('VTF / VMT checks OK')
}
test()`)
