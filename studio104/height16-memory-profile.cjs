'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
const sha='c342a920f87d54da0881225729a06a6af4c5d533';
function field(h,columns,sparse=false){
 const w=h*columns,n=w*h,owners=new Int32Array(n),initial=new Float64Array(n),gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
 const step=.3/(2*(h-1));
 for(let i=0;i<n;i++){const x=i%w,y=Math.floor(i/w),local=x%h;owners[i]=sparse&&(local<16||local>=h-16||y<16||y>=h-16||Math.abs(local-h/2)<4)?-1:Math.floor(x/h);initial[i]=owners[i]<0?0:.2+step*(local+y)+.2*owners[i]}
 for(let i=0;i<n;i++){if(owners[i]<0)continue;if(i%h<h-1&&owners[i]===owners[i+1]){validX[i]=1;gx[i]=step}if(i+w<n&&owners[i]===owners[i+w]){validY[i]=1;gy[i]=step}}
 return {width:w,height:h,columns,resolutionLimit:Math.max(256,h),owners,initial,gx,gy,validX,validY};
}
function snapshot(){const m=process.memoryUsage();return {rssBytes:m.rss,heapUsedBytes:m.heapUsed,externalBytes:m.external,arrayBufferBytes:m.arrayBuffers,peakRssKiB:process.resourceUsage().maxRSS}}
function child(dir,h,columns,sparse,mode){
 const {reconstructHeight}=require(path.join(dir,'height-poisson-preview.cjs')),{auditQuantization}=require(path.join(dir,'height-quantization-audit.cjs')),{packHeight16}=require(path.join(dir,'height16-preview.cjs'));
 const f=field(h,columns,sparse);global.gc?.();const before=snapshot();let t=performance.now();
 const r=reconstructHeight(f),solveMs=performance.now()-t,afterSolve=snapshot();
 assert.equal(r.reason,null);assert(r.floatPreview.every((v,i)=>Math.abs(v-f.initial[i])<1e-7));t=performance.now();
 const q=auditQuantization(f,r,mode),auditMs=performance.now()-t,afterAudit=snapshot();assert(q.high16.allPassed);
 t=performance.now();const packed=packHeight16(f.width,h,r.floatPreview,r.coverage,columns,Math.max(256,h)),packMs=performance.now()-t,afterPack=snapshot();
 const hash=createHash('sha256');hash.update(Buffer.from(r.floatPreview.buffer,r.floatPreview.byteOffset,r.floatPreview.byteLength));hash.update(r.coverage);hash.update(packed.data);
 return {width:f.width,height:h,columns,sparse,mode,edges:r.edges,components:r.components,iterations:r.iterations,residual:r.residual,high16:q.high16,baseline:q.baseline??null,adaptive:q.adaptive??null,hash:hash.digest('hex'),packedBytes:packed.data.byteLength,solveMs,auditMs,packMs,before,afterSolve,afterAudit,afterPack,peakRssKiB:process.resourceUsage().maxRSS};
}
function main(baseline){
 const rows=[];
 const run=(label,dir,h,columns,sparse,mode)=>{
  const p=spawnSync(process.execPath,['--expose-gc',__filename,'child',dir,String(h),String(columns),String(+sparse),mode],{encoding:'utf8',timeout:180000,maxBuffer:1024*1024});
  assert.equal(p.status,0,p.stderr||String(p.error));const row={label,...JSON.parse(p.stdout)};rows.push(row);return row;
 };
 const parity=(a,b,full)=>{assert.equal(a.hash,b.hash,'float, coverage and packed parity');assert.deepEqual(a.high16,b.high16,'16-bit metrics parity');if(full){assert.deepEqual(a.baseline,b.baseline);assert.deepEqual(a.adaptive,b.adaptive)}};
 for(const sparse of [false,true]){
  const tag=sparse?'sparse':'dense',a=run('baseline-'+tag,baseline,256,1,sparse,'full'),b=run('candidate-'+tag,__dirname,256,1,sparse,'full');parity(a,b,true);
 }
 for(const [h,c] of [[512,2],[1024,1]]){
  const a=run('full-'+h+'x'+c,__dirname,h,c,false,'full'),b=run('high16-'+h+'x'+c,__dirname,h,c,false,'height16-only');parity(a,b,false);assert.equal(b.baseline,null);assert.equal(b.adaptive,null);
 }
 const report={baselineSha:sha,platform:process.platform,node:process.version,rows,limits:'Isolated Linux/Node synthetic scalar fields, one child per case. maxRSS is whole child lifetime peak; phase snapshots are not peaks. No GPU, browser, actual game texture or guaranteed speedup claim.'};
 fs.writeFileSync(path.join(__dirname,'height16-memory-profile.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}
if(require.main===module){if(process.argv[2]==='child')console.log(JSON.stringify(child(path.resolve(process.argv[3]),+process.argv[4],+process.argv[5],process.argv[6]==='1',process.argv[7])));else{if(!process.argv[2])throw Error('baseline directory required');main(path.resolve(process.argv[2]))}}
module.exports={field,child};
