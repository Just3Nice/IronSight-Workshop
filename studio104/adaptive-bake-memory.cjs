'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
if(process.argv[2]==='child'){
 const dir=path.resolve(process.argv[3]),count=+process.argv[4],R=require(path.join(dir,'surface-reprojection.cjs')),M=require(path.join(dir,'material-transfer.cjs')),F=require(path.join(dir,'surface-reprojection-fixture.cjs')),f=F(R);
 const channels=Array.from({length:count},(_,i)=>({id:'layer'+i,kind:'baseColor',width:1,height:1,data:Uint8Array.from([20+i*17,70+i*9,120+i*4,255])}));
 global.gc?.();const start=performance.now(),out=M.bake(f.source,f.target,f.plan,channels,1024,1024,{filter:'nearest',padding:4}),elapsedMs=performance.now()-start,hash=createHash('sha256');
 for(const a of [out.status,out.confidence,...out.outputs.flatMap(o=>[o.data,o.coverage,o.paddingMask])])hash.update(a);assert.equal(out.geometry.acceptedTexels,1024*1024);assert(out.outputs.every(o=>o.report.acceptedTexels===1024*1024));
 console.log(JSON.stringify({count,method:out.report.method,estimate:out.report.estimatedBakeBufferBytes,admission:out.report.admission||null,elapsedMs,peakRssKiB:process.resourceUsage().maxRSS,hash:hash.digest('hex')}));process.exit(0)
}
const baseline=path.resolve(process.argv[2]),rows={};const run=(dir,count)=>spawnSync(process.execPath,['--expose-gc',__filename,'child',dir,String(count)],{encoding:'utf8',timeout:240000,maxBuffer:1024*1024});
for(const [key,dir] of [['baseline',baseline],['candidate',__dirname]]){const p=run(dir,6);assert.equal(p.status,0,p.stderr||String(p.error));rows[key]=JSON.parse(p.stdout)}
assert.equal(rows.baseline.hash,rows.candidate.hash,'all buffers identical');assert(rows.candidate.admission?.mode==='banded');assert(rows.candidate.estimate<rows.baseline.estimate);
const old=run(baseline,9);assert.notEqual(old.status,0);assert.match(old.stderr,/estimated bake buffer budget/);const next=run(__dirname,9);assert.equal(next.status,0,next.stderr||String(next.error));const recovered=JSON.parse(next.stdout);assert(recovered.admission?.reason==='full buffer exceeds hard budget');assert(recovered.estimate<=128*1024*1024);
const report={baselineSha:'e5d771539df9116a6b42f39af244e767cf007563',comparison:rows,recovered,limits:'isolated Linux Node synthetic full plane, one run per case, RSS not GPU/browser memory; no expected RSS or speed gain asserted'};fs.writeFileSync(__dirname+'/adaptive-bake-memory.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
