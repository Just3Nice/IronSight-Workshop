// Reproducible 72-control parameter round-trip test from the senior's acceptance brief.
// Uses the existing smoke harness and a disposable copy of the bundled application.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');

async function exercise(ctx,w,d,errors,assert){
 await ctx.startPaint();
 assert(ctx.paint.on);
 const inputs=[...d.querySelectorAll('input[type=range]')];
 assert(inputs.length>=52);
 const clone=()=>JSON.parse(JSON.stringify(ctx.captureProject()));
 const batches=[];
 for(const input of inputs){
  const old=input.value,lo=Number(input.min||0),hi=Number(input.max||100),step=Number(input.step||1);
  assert(lo<=hi&&step>0&&Number.isFinite(+old));
  for(const value of [lo-step,lo,(lo+hi)/2,hi,hi+step,old]){
   input.value=value;
   assert(+input.value>=lo&&+input.value<=hi);
   input.dispatchEvent(new w.Event('input',{bubbles:true}));
   input.dispatchEvent(new w.Event('change',{bubbles:true}));
   assert.deepEqual(errors,[]);
   const project=clone();
   ctx.validateProjectLimits104(project);
   if(value===hi||value===lo)batches.push({name:input.id||input.outerHTML.slice(0,65),value,project});
  }
 }
 for(const {name,value,project} of batches){
  console.log('testing',name,value);
  assert(await ctx.openProject(JSON.parse(JSON.stringify(project)),true));
  const current=clone();
  for(const field of ['design','surfaces','patterns'])assert.deepEqual(current[field],project[field],field);
 }
 console.log('PASS',inputs.length,'controls, six value/event cycles per control,',batches.length,'saved boundary snapshots');
 process.exit(0);
}

const file=path.join(__dirname,'.parameter-run-'+process.pid+'.cjs');
const anchor=" console.log('loaded',WS.guns.length";
const original=fs.readFileSync(path.join(__dirname,'smoke.cjs'),'utf8');
if(!original.includes(anchor))throw Error('smoke test changed');
try{
 const injected=original.replace('scripts[1].replace(',
  "scripts[1].replace('const GT = 4096;', 'const GT = 1024;').replace(")
  .replace(anchor,()=> ' await ('+exercise.toString()+')(ctx,w,d,errors,assert);\n'+anchor);
 fs.writeFileSync(file,injected);
 const result=spawnSync(process.execPath,[file,process.argv[2]||'../Workshop_104.html'],{
  env:{...process.env,TRACE_GL:'1'},stdio:'inherit'
 });
 process.exitCode=result.status??1;
}finally{
 if(fs.existsSync(file))fs.unlinkSync(file);
}
// Run with node parameters.cjs [path to Workshop_104.html]. Uses the same mocked renderer as stress.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
async function exercise(ctx,w,d,errors,assert){
 await ctx.startPaint();
 assert(ctx.paint.on);
 const inputs=[...d.querySelectorAll('input[type=range]')];
 assert(inputs.length>=52);
 const clone=()=>JSON.parse(JSON.stringify(ctx.captureProject()));
 const batches=[];
 for(const input of inputs){
  const old=input.value,lb=Number(input.min||0),ub=Number(input.max||100),step=Number(input.step||1);
  assert(lb<=ub&&step>0&&Number.isFinite(+old));
  for(const x of [lb-step,lb,(lb+ub)/2,ub,ub+step,old]){
   input.value=x;
   assert(+input.value>=lb&&+input.value<=ub);
   input.dispatchEvent(new w.Event('input',{bubbles:true}));
   input.dispatchEvent(new w.Event('change',{bubbles:true}));
   assert.deepEqual(errors,[]);
   const project=clone();ctx.validateProjectLimits104(project);
   if(x===ub && ['zRot','zScale','pSoft','inkAlpha','fGl','stampAngle'].includes(input.id))batches.push(project)
  }
 }
 for(const project of batches){
  assert(await ctx.openProject(JSON.parse(JSON.stringify(project)),true));
  const current=clone();
  for(const field of ['design','surfaces','patterns'])assert.deepEqual(current[field],project[field],field)
 }
 console.log('PASS',inputs.length,'controls, 6 events pairs per control,',batches.length,'saved project snapshots');
 process.exit(0)
}
const file=path.join(__dirname,'.parameter-run-'+process.pid+'.cjs');
const anchor=" console.log('loaded',WS.guns.length";
const original=fs.readFileSync(path.join(__dirname,'smoke.cjs'),'utf8');
if(!original.includes(anchor))throw Error('smoke test changed');
try{
 fs.writeFileSync(file,original.replace('scripts[1].replace(',"scripts[1].replace('const GT = 4096;', 'const GT = 1024;').replace(").replace(anchor,()=> ' await ('+exercise.toString()+')(ctx,w,d,errors,assert);\n'+anchor));
 const r=spawnSync(process.execPath,[file,process.argv[2]||'../Workshop_104.html'],{env:{...process.env,TRACE_GL:'1'},stdio:'inherit'});
 process.exitCode=r.status??1;
}finally{fs.unlinkSync(file)}
