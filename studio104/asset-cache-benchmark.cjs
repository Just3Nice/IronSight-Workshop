'use strict';
// Reproducible synthetic native File benchmark: operation counts are assertions; timings are observations.
const fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{performance}=require('node:perf_hooks');
const A=new Function(fs.readFileSync(__dirname+'/asset-cache.js','utf8')+'\nreturn {createVerifiedReads104}')();
const old=new Function(fs.readFileSync(__dirname+'/asset-cache-fifo-baseline.js','utf8')+'\nreturn {createVerifiedReads104}')();
const data=Array.from({length:8},(_,i)=>{const s=JSON.stringify({id:i,parts:[{data:'x'.repeat(256*1024)}]});return [{id:String(i),hash:createHash('sha256').update(s).digest('hex'),bytes:Buffer.byteLength(s)},new File([s],i+'.json')]});
const order=[0,1,2,0,3,0,4,0,5,0,6,0,7,0,1,0,2,0];
const report={schema:1,node:process.version,sha:process.env.GITHUB_SHA||null,kind:'synthetic native File + SHA-256 + JSON',runs:[]};
async function run(label,api){
 let reads=0;const read=async(row,file)=>{reads++;const b=await file.arrayBuffer();const hash=createHash('sha256').update(Buffer.from(b)).digest('hex');assert.equal(hash,row.hash);return JSON.parse(new TextDecoder().decode(b))};
 const cache=api?.createVerifiedReads104(read,undefined,{maxEntries:3,maxBytes:1024*1024});
 const get=cache?cache.get:read;let samples=[];
 for(let round=0;round<5;round++){
  cache?.clear();const before=reads;let t=performance.now();await get(...data[0]);const coldMs=performance.now()-t;
  t=performance.now();await get(...data[0]);const warmMs=performance.now()-t;
  cache?.clear();const traceStart=reads;t=performance.now();for(const i of order)await get(...data[i]);const traceMs=performance.now()-t;
  samples.push({round,coldMs,warmMs,traceMs,coldWarmReads:traceStart-before,traceReads:reads-traceStart})
 }
 const sorted=key=>samples.map(x=>x[key]).sort((a,b)=>a-b)[2];
 return {label,reads,medianColdMs:sorted('coldMs'),medianWarmMs:sorted('warmMs'),medianTraceMs:sorted('traceMs'),traceReadsPerRound:samples[0].traceReads,samples,cache:cache?.stats()||null}
}
(async()=>{for(const [name,api] of [['uncached',null],['fifo',old],['lru',A]])report.runs.push(await run(name,api));
 const [u,f,l]=report.runs;assert.equal(u.traceReadsPerRound,order.length);assert(l.traceReadsPerRound<f.traceReadsPerRound,'LRU hot-key trace beats FIFO reads');assert.equal(l.samples[0].coldWarmReads,1);fs.writeFileSync(__dirname+'/cache-benchmark-node.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.runs.map(({samples,...r})=>r),null,2))
})().catch(e=>{console.error(e);process.exitCode=1});
