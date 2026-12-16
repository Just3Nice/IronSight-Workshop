// Regression for known-ID conflict rejection without data loss.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',file=path.resolve('../.known-model-integrity-qa.html');
assert.equal(source.split(marker).length,2);
fs.writeFileSync(file,source.replace(marker,marker+'window.modelQA104={captureProject,validateProjectLimits104,get desk(){return desk104},viewer,WS,state,modelPayloadConflict104,decodeGeometry,classify91};'));
const results={browser:process.env.WORKSHOP_BROWSER||'chrome',cases:[]},baseline=process.env.EXPECT_BASELINE==='1';
(async()=>{
 const browser=await chromium.launch({channel:results.browser,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  for(const field of ['pos','nrm','uv','idx','mask','edge','normal','piece','identical']){
   const ctx=await browser.newContext(),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.goto(pathToFileURL(file).href);await p.waitForSelector('#projects:not([inert])',{timeout:90000});
    await p.waitForFunction(()=>window.modelQA104&&modelQA104.desk&&modelQA104.viewer.online103,null,{timeout:90000});
    const row=await p.evaluate(async field=>{
     const q=modelQA104,clone=x=>JSON.parse(JSON.stringify(x)),digest=()=>{const d=clone(q.captureProject());delete d.saved;return JSON.stringify(d)};
     const before=digest(),data=JSON.parse(before),model=data.models.find(m=>m.name===data.active),part=model.parts[0];
     const read=m=>field==='mask'?m.m:field==='edge'?m.edge:field==='normal'?m.nm:field==='piece'?m.pieces[0].z:field==='identical'?m.d:m.parts[0][field];
     const original=read(model);
     if(['pos','nrm','uv','idx'].includes(field)){
      const bytes=Uint8Array.from(atob(original),c=>c.charCodeAt(0)),v=new DataView(bytes.buffer);
      if(field==='pos')v.setFloat32(0,v.getFloat32(0,true)+.125,true);
      else if(field==='nrm')v.setInt8(0,v.getInt8(0)===0?1:0);
      else if(field==='uv')v.setUint16(0,(v.getUint16(0,true)+1)%65536,true);
      else{const vertices=atob(part.pos).length/12;if(vertices<2)throw Error('insufficient vertices');v.setUint16(0,(v.getUint16(0,true)+1)%vertices,true)}
      let encoded='';for(let i=0;i<bytes.length;i+=8192)encoded+=String.fromCharCode(...bytes.subarray(i,i+8192));
      part[field]=btoa(encoded);
     }else if(field==='piece'){model.pieces[0].z=((model.pieces[0].z||0)+1)%4}
     else if(field!=='identical'){
      const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#1278cd';x.fillRect(0,0,64,64);
      model[field==='mask'?'m':field==='normal'?'nm':field]=c.toDataURL();c.width=c.height=1;
     }
     const expected=read(model);if(field!=='identical'&&expected===original)throw Error('fixture unchanged');
     q.validateProjectLimits104(data);
     let accepted=false,error=null;try{accepted=await q.desk.importData(data,'QA known model payload '+field)}catch(e){error=String(e)}
     const after=q.captureProject(),actual=read(after.models.find(m=>m.name===data.active));
     return {field,accepted,error,sourceChanged:expected!==original,preserved:expected===actual,revertedToCatalog:actual===original,unchanged:before===digest(),pass:field==='identical'?accepted&&expected===actual:!accepted&&!!error&&/data loss|потери данных|perte de données|Datenverlust|데이터 손실/i.test(error)&&actual===original&&before===digest()};
    },field);
    row.pageErrors=errors;results.cases.push(row);console.log('KNOWN_MODEL_QA '+JSON.stringify(row));assert.equal(errors.length,0);
   }finally{await ctx.close()}
  }
  if(!baseline){
    const ctx=await browser.newContext(),p=await ctx.newPage();
    try{
      await p.goto(pathToFileURL(file).href);await p.waitForFunction(()=>window.modelQA104&&modelQA104.desk&&modelQA104.viewer.online103,null,{timeout:90000});
      const derived=await p.evaluate(()=>{
        const q=modelQA104,local=q.WS.guns.find((g,i)=>i!==q.state.gun&&!g.lazy&&g.parts?.length&&g.pieces?.length>1);
        const before=JSON.stringify(local.pieces),saved=JSON.parse(JSON.stringify(local));
        const zones=q.classify91(q.decodeGeometry(local)).a.map(p=>p.zone);
        saved.pieces.forEach((p,i)=>p.z=zones[i]);
        const computedAccepted=q.modelPayloadConflict104(saved,local,6)===null;
        saved.pieces[0].z=(zones[0]+1)%4;
        const arbitraryRejected=q.modelPayloadConflict104(saved,local,6)==='pieces';
        return {different:before!==JSON.stringify(saved.pieces),computedAccepted,arbitraryRejected,unchanged:before===JSON.stringify(local.pieces)};
      });console.log('DERIVED_ZONE_QA '+JSON.stringify(derived));
      assert(derived.computedAccepted&&derived.arbitraryRejected&&derived.unchanged);
    }finally{await ctx.close()}
  }
  results.completed=true;
  results.silentLoss=results.cases.filter(r=>r.accepted&&!r.preserved&&r.revertedToCatalog).map(r=>r.field);
  assert.equal(results.cases.length,9);
  if(baseline){assert.equal(results.silentLoss.length,8);assert(results.cases.find(x=>x.field==='identical').pass)}else assert(results.cases.every(x=>x.pass),JSON.stringify(results.cases.filter(x=>!x.pass)));
 }finally{await browser.close()}
})().catch(e=>{results.error=e.stack||String(e);console.error(results.error);process.exitCode=1}).finally(()=>{
 fs.writeFileSync('known-model-integrity-results.json',JSON.stringify(results,null,2)+'\n');fs.rmSync(file,{force:true});console.log('KNOWN_MODEL_RESULT '+JSON.stringify(results));
});
