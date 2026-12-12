const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['zip98.js','sheet.js','parser.js','material.js','assets.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n');
vm.runInThisContext(code);
(async()=>{
 const file=await fs.openAsBlob(process.argv[2]||'particles.zip'),files=await readZip98(file);
 const stats={total:files.length,pcf:0,systems:0,vtf:0,tables:0,animated:0,multi:0,fail:0,frames:0,linked:0,animatedLayers:0,changed:0},sheets=new Map();
 const assets=await importFiles97(files,()=>{});console.log(assets,materials97.size,textures97.size);
 for(const f of files.filter(x=>x.name.endsWith('.vtf')))try{
  const b=new Uint8Array(await f.arrayBuffer()),sheet=sheet98(b),frames=new DataView(b.buffer).getUint16(24,true);
  if(frames>1)stats.multi++;
  for(let i=0;i<frames;i++){const v=vtf97(b,i);assert.equal(v.data.length,v.W*v.H*4)}
  stats.vtf++;
  sheets.set(f,sheet);
  if(sheet.length)stats.tables++;
  if(sheet.some(x=>x.frames.length>1))stats.animated++;
  for(let s of sheet)stats.frames+=s.frames.length;
 }catch(e){console.log(f.name,e.message);stats.fail++}
 for(const f of files.filter(x=>x.name.endsWith('.pcf'))){
  const systems=parsePCF96(new Uint8Array(await f.arrayBuffer()));stats.pcf++;stats.systems+=systems.length;
  for(const s of systems){
   const spec=styleSpec97(compile96(s));
   for(const l of spec.layers)if(l.image97){
    stats.linked++;l.sheets98=sheets.get(l.image97);
    if(l.sheets98?.some(s=>s.frames.length>1)){
     stats.animatedLayers++;
     if(frame98(l,0,0,.02)!==frame98(l,.27,.66,.02))stats.changed++
    }
   }
   const ps=particles96(spec,.4);assert(ps.out.every(x=>x.length===14&&x.every(Number.isFinite)))
  }
 }
 console.log(stats);assert.equal(stats.fail,0)
})()
