'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
if(process.argv[2]==='child'){
 const dir=path.resolve(process.argv[3]),Q=require(path.join(dir,'texture-quality.cjs')),w=2048,h=1024,n=w*h,radius=8,rows=128,count=6,status=new Uint8Array(n),coverage=new Uint8Array(n),owners=new Uint16Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(x%96>=8&&x%96<88&&y%64>=8&&y%64<56){coverage[i]=status[i]=1;owners[i]=((x/96|0)+(y/64|0))%4}else if(x%96===0)status[i]=6}
 global.gc?.();const start=performance.now(),hash=createHash('sha256'),ws=Q.createBandPadding?.(w,h,radius,rows);let padded=0,conflicts=0;
 for(let k=0;k<count;k++){const data=new Uint8Array(n*4),mask=new Uint8Array(n);for(let i=0;i<n;i++)if(coverage[i])data.set([owners[i]*51,k*30,90,255],i*4);
 const p=ws?ws.apply(data,coverage,status,owners,mask):Q.padBanded(data,coverage,status,owners,w,h,radius,mask,rows);hash.update(data);hash.update(mask);padded+=p.paddedTexels;conflicts+=p.paddingConflicts}
 console.log(JSON.stringify({hash:hash.digest('hex'),padded,conflicts,elapsedMs:performance.now()-start,peakRssKiB:process.resourceUsage().maxRSS,workspace:ws?.stats()||null}));process.exit(0)
}
const rows={};for(const [key,dir] of [['baseline',process.argv[2]],['candidate',__dirname]]){const p=spawnSync(process.execPath,['--expose-gc',__filename,'child',dir],{encoding:'utf8',timeout:180000,maxBuffer:1024*1024});assert.equal(p.status,0,p.stderr);rows[key]=JSON.parse(p.stdout)}
for(const k of ['hash','padded','conflicts'])assert.equal(rows.baseline[k],rows.candidate[k]);assert(rows.candidate.padded>0);assert.equal(rows.candidate.workspace.allocations,8);assert.equal(rows.candidate.workspace.calls,6);assert.equal(rows.candidate.workspace.passes,48);
const report={...rows,dimensions:[2048,1024],channels:6,radius:8,limits:'synthetic UV islands; single isolated Linux Node run per version; excludes browser/GPU; no RSS or speed improvement required'};fs.writeFileSync(__dirname+'/padding-reuse-memory.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
