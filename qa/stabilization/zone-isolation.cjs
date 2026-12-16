// Verify raw/computed zone compatibility and independent user overrides across real documents.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const source=fs.readFileSync('../Workshop_104.html','utf8'),marker='installWorkspace100();install101();initCaps();',file=path.resolve('../.zone-isolation-qa.html');
assert.equal(source.split(marker).length,2);
fs.writeFileSync(file,source.replace(marker,marker+'window.zoneQA={WS,state,geo,decodeGeometry,classify91,modelPayloadConflict104,originalPieceZones104,captureProject,selectGun,zmapFor,viewer,get design(){return design},get desk(){return desk104}};'));
(async()=>{
 const browser=await chromium.launch({channel:process.env.WORKSHOP_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const p=await browser.newPage();p.setDefaultTimeout(90000);p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(file).href);
  await p.waitForFunction(()=>window.zoneQA&&zoneQA.desk&&zoneQA.viewer.online103);
  const fixture=await p.evaluate(async()=>{
   const q=zoneQA,clone=x=>JSON.parse(JSON.stringify(x));
   const i=q.WS.guns.findIndex((g,i)=>i!==q.state.gun&&!g.lazy&&g.parts?.length&&g.pieces?.length>1&&q.classify91(q.decodeGeometry(g)).a.some((v,j)=>v.zone!==g.pieces[j].z));
   if(i<0)throw Error('No distinct raw/classified model');
   const model=q.WS.guns[i],raw=clone(model.pieces),rawVector=raw.map(p=>p.z);
   const expected=q.classify91(q.decodeGeometry(model)).a.map(p=>p.zone);
   if(!await q.selectGun(i))throw Error('select failed');
   const actual=model.pieces.map(p=>p.z),remembered=q.originalPieceZones104.get(model);
   const index=expected.findIndex((v,j)=>v!==rawVector[j]),a=(expected[index]+1)%4,b=(expected[index]+2)%4;
   q.design.over[model.name]={[index]:a};
   const data=clone(q.captureProject());
   const payload=data.models.find(m=>m.name===model.name);
   payload.pieces=raw;const rawAccepted=q.modelPayloadConflict104(payload,model,data.version)===null;
   payload.pieces=clone(model.pieces);const computedAccepted=q.modelPayloadConflict104(payload,model,data.version)===null;
   payload.pieces[index].c[0]+=.125;const metadataRejected=q.modelPayloadConflict104(payload,model,data.version)==='pieces';
   payload.pieces=raw;data.design.over[model.name]={[index]:b};
   const accepted=await q.desk.importData(data,'QA raw vector and independent override');
   return {i,name:model.name,index,a,b,rawVector,expected,actual,remembered,rawAccepted,computedAccepted,metadataRejected,accepted,actualOverride:q.zmapFor(i)[index],catalogAfter:model.pieces.map(p=>p.z),savedOverride:q.captureProject().design.over[model.name][index]};
  });
  assert.deepEqual(fixture.actual,fixture.expected);assert.deepEqual(fixture.remembered,fixture.rawVector);
  assert(fixture.rawAccepted&&fixture.computedAccepted&&fixture.metadataRejected&&fixture.accepted);
  assert.equal(fixture.actualOverride,fixture.b);assert.equal(fixture.savedOverride,fixture.b);assert.deepEqual(fixture.catalogAfter,fixture.expected);
  await p.locator('#desk104 [data-doc="1"]').evaluate(b=>b.click());await p.waitForSelector('#desk104 [data-doc="1"][aria-selected=true]');
  const read=()=>p.evaluate(({i,name,index})=>({zone:zoneQA.zmapFor(i)[index],saved:zoneQA.captureProject().design.over[name][index],catalog:zoneQA.WS.guns[i].pieces.map(p=>p.z)}),fixture);
  const first=await read();assert.equal(first.zone,fixture.a);assert.equal(first.saved,fixture.a);assert.deepEqual(first.catalog,fixture.expected);
  await p.locator('#desk104 [data-doc="2"]').evaluate(b=>b.click());await p.waitForSelector('#desk104 [data-doc="2"][aria-selected=true]');
  const second=await read();assert.equal(second.zone,fixture.b);assert.equal(second.saved,fixture.b);assert.deepEqual(second.catalog,fixture.expected);
  await p.locator('[data-act=save]').evaluate(b=>b.click());
  await p.waitForSelector('[data-act=restore]:not([hidden])');
  await p.waitForSelector('#desk104:not([inert])');
  await p.reload();
  await p.waitForSelector('#projects:not([inert])');
  await p.waitForSelector('[data-act=restore]:not([hidden])',{state:'attached'});
  await p.locator('[data-act=restore]').evaluate(b=>b.click());
  await p.waitForSelector('#desk104:not([inert])');
  await p.waitForFunction(()=>document.querySelectorAll('#desk104 [data-doc]').length===2);
  const tabs=await p.locator('#desk104 [data-doc]').evaluateAll(nodes=>nodes.map(n=>n.dataset.doc));
  const values=[];
  for(const id of tabs){
   await p.locator('#desk104 [data-doc="'+id+'"]').evaluate(b=>b.click());
   await p.waitForSelector('#desk104 [data-doc="'+id+'"][aria-selected=true]');
   const restored=await read();assert.equal(restored.saved,restored.zone);
   assert.deepEqual(restored.catalog,fixture.expected);values.push(restored.zone);
  }
  assert.deepEqual(values,[fixture.a,fixture.b]);
  console.log('ZONE_CHECKPOINT_QA '+JSON.stringify({restoredOverrides:values,distinct:true,catalogUnchanged:true,pass:true}));
  console.log('ZONE_ISOLATION_QA '+JSON.stringify({name:fixture.name,pieces:fixture.expected.length,rawAccepted:true,computedAccepted:true,metadataRejected:true,catalogUnchanged:true,firstOverride:first.zone,secondOverride:second.zone,pass:true}));
 }finally{await browser.close();fs.rmSync(file,{force:true})}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
