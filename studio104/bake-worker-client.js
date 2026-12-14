'use strict';
function createBakeWorker104(source,makeWorker=url=>new Worker(url)){
 let active=null,seq=0;
 const finish=(job,error,value)=>{if(active!==job)return;active=null;job.worker.terminate();URL.revokeObjectURL(job.url);error?job.reject(error):job.resolve(value)};
 function cancel(){if(!active)return false;const e=new Error('Bake cancelled');e.name='AbortError';finish(active,e);return true}
 function run(args,onProgress=()=>{}){cancel();return new Promise((resolve,reject)=>{const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));let worker;try{worker=makeWorker(url)}catch(e){URL.revokeObjectURL(url);reject(e);return}const job={id:++seq,url,worker,resolve,reject};active=job;worker.onmessage=e=>{if(active!==job||e.data?.id!==job.id)return;const m=e.data;if(m.type==='progress')onProgress(m.progress);else if(m.type==='result')finish(job,null,m.out);else if(m.type==='error')finish(job,new Error(m.message))};worker.onerror=e=>finish(job,new Error(e.message||'Worker failed'));worker.onmessageerror=()=>finish(job,new Error('Worker message failed'));try{worker.postMessage({id:job.id,args})}catch(e){finish(job,e)}})}
 return {run,cancel,busy:()=>active!==null}
}
if(typeof module!=='undefined')module.exports=createBakeWorker104;
