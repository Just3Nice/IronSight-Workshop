set -eu
node - <<'NODE'
const fs=require('fs'),vm=require('vm');
for(const v of [98,99]){
 const code=fs.readFileSync((v===98?(process.env.COMPARE98||'../pcf98')+'/':'')+'draw.js','utf8').split(' const maps97')[0];
 vm.runInNewContext(code,{program:(a,b)=>{fs.writeFileSync(v+'.vert',a);fs.writeFileSync(v+'.frag',b);return false}});
}
NODE
gcc -O2 gltest.c -l:libGL.so.1 -l:libEGL.so.1 -o gltest
export MESA_SHADER_CACHE_DISABLE=true
./gltest 98.vert 98.frag 98
./gltest 99.vert 99.frag 99
