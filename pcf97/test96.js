const fs=require('fs'),assert=require('node:assert/strict');eval(fs.readFileSync(require('path').join(__dirname,'parser.js'),'utf8'));if(process.argv[2])process.chdir(process.argv[2]);
let n=0,ok=0,moving=0,group=0,files=0;
for(const f of fs.readdirSync('pcf').filter(x=>x.endsWith('.pcf'))){
 let a=parsePCF96(fs.readFileSync('pcf/'+f));files++;
 for(const s of a){
  n++;let v=compile96(s);if(!v.layers.length)continue;ok++;if(v.layers.length>1)group++;
  let re=JSON.parse(JSON.stringify(v)),p=particles96(re,.41),q=particles96(re,1.28);
  assert(Number.isFinite(p.extent)&&Number.isFinite(q.extent));
  assert(p.out.length<=1152);
  if(JSON.stringify(p.out[0])!==JSON.stringify(q.out[0]))moving++
 }
}
console.log({files,n,ok,group,moving});
for(let b of [Buffer.from('bad'),fs.readFileSync('pcf/bigboom.pcf').subarray(0,200)])assert.throws(()=>parsePCF96(b))
