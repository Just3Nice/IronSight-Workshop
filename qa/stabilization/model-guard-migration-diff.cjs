const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',file=path.resolve('../.model-compare-qa.html'),dir=process.env.MIGRATION_FIXTURES;
assert.equal(source.split(marker).length,2);
fs.writeFileSync(file,source.replace(marker,marker+'window.compareQA={WS,modelPayloadConflict104,modelDataEqual104,prepareProject,get desk(){return desk104},viewer};'));
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const p=await browser.newPage();await p.goto(pathToFileURL(file).href);await p.waitForFunction(()=>window.compareQA&&compareQA.desk&&compareQA.viewer.online103,null,{timeout:90000});
  for(const ver of ['095','100','101','103','104'])for(const kind of ['export','edited']){
   const input=JSON.parse(fs.readFileSync(path.join(dir,'migration-fixtures',kind+'-'+ver+'.workshop'),'utf8'));
   const row=await p.evaluate(async ({input,ver,kind})=>{
    const q=compareQA;const fields=[];
    function diff(a,b,k,out){
     if(q.modelDataEqual104(a,b))return;
     if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
      for(const key of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[key],b[key],k+'.'+key,out);
     }else if(out.length<80)out.push({path:k,a:typeof a==='string'&&a.length>120?{length:a.length}:a,b:typeof b==='string'&&b.length>120?{length:b.length}:b})
    }
    for(const saved of input.models){
     const local=q.WS.guns.find(m=>m.name===saved.name);
     if(!local||local.lazy)continue;
     const out=[];for(const k of ['d','m','edge','nm','parts','pieces'])diff(saved[k],local[k],k,out);
     fields.push({model:saved.name,version:input.version,conflict:q.modelPayloadConflict104(saved,local,input.version),diff:out});
    }
    let error=null;try{await q.prepareProject(input)}catch(e){error=String(e)}
    return {ver,kind,fields,error}
   },{input,ver,kind});console.log('MODEL_DIFF '+JSON.stringify(row));
  }
 }finally{await browser.close();fs.rmSync(file,{force:true})}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
