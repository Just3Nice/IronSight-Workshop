// Actual generated codec, disposable browser profile.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const channel=process.env.WORKSHOP_BROWSER||'chrome',filename=path.resolve('../.irc-qa-'+process.pid+'.html');
const source=fs.readFileSync('../Workshop_104.html','utf8'),anchor='installWorkspace100();install101();initCaps();';
assert.equal(source.split(anchor).length,2);
fs.writeFileSync(filename,source.replace(anchor,anchor+'window.ircQA={currentCode,parseCode,designObj,deflate,b64u,codeBlockers,ircMissing104,ircEncode104,IRC_LIMIT104,showCode,get design(){return design},get guns(){return WS.guns},get bank101(){return bank101},get surfaces(){return surfaces}};'));
(async()=>{
 let browser;
 const result={channel,sha:process.env.GITHUB_SHA,checks:[],errors:[],status:'FAIL'};
 try{
  browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const p=await browser.newPage();p.on('pageerror',e=>result.errors.push(e.message));
  await p.goto(pathToFileURL(filename).href);await p.waitForSelector('#projects:not([inert])');await p.waitForSelector('#glLoading',{state:'hidden'});
  const res=await p.evaluate(async()=>{
   const q=ircQA,checks=[];const ok=(v,n)=>{if(!v)throw Error(n);checks.push(n)};
   const original=q.designObj(),code=await q.currentCode();
   ok(code.startsWith('IRC2-'),'baseline IRC2 exports');ok((await q.parseCode(code))?.ver===3,'IRC2 v3 imports');
   const legacy='IRC1-'+q.b64u(JSON.stringify({v:'carbon'}));ok((await q.parseCode(legacy))?.ver===1,'IRC1 imports');
   const v2={a:{v:'carbon'},b:{v:'carbon'},z:original.z};ok((await q.parseCode('IRC2-'+await q.deflate(JSON.stringify(v2))))?.ver===2,'IRC2 v2 imports');
   const missing={...original,o:{'__missing_fixture_104__':[[0,1]]}};ok(!await q.parseCode('IRC2-'+await q.deflate(JSON.stringify(missing))),'missing model override rejected');
   const sticker={...original,k:[['__missing_fixture_104__',0,'',0,0,1000,1000,100,0,'ffffff']]};ok(!await q.parseCode('IRC2-'+await q.deflate(JSON.stringify(sticker))),'missing sticker model rejected');
   ok(JSON.stringify(q.designObj())===JSON.stringify(original),'failed parse preserves design');
   const oversized={...original,pad:'x'.repeat(400001)};ok(!await q.parseCode('IRC2-'+await q.deflate(JSON.stringify(oversized))),'inflated limit enforced');
   const d=q.design;d.motion91={fixture:{speed:1}};ok(q.codeBlockers().some(v=>v.includes('Motion'))&&!await q.currentCode(),'motion export blocked');delete d.motion91;
   d.transforms={fixture:{part:{x:1}}};ok(!await q.currentCode(),'transforms export blocked');delete d.transforms;
   d.moduleZones={fixture:original.z};ok(!await q.currentCode(),'other model zones blocked');delete d.moduleZones;
   q.bank101.set('fixture',{});ok(!await q.currentCode(),'other model patterns blocked');q.bank101.delete('fixture');
   q.surfaces.set('fixture',{});ok(!await q.currentCode(),'UV workspace blocked');q.surfaces.delete('fixture');
   ok((await q.ircEncode104({},async()=> 'A'.repeat(40000))).length===40005,'encoded exact boundary');
   ok(!await q.ircEncode104({},async()=> 'A'.repeat(40001)),'encoded +1 blocked');
   ok((await q.ircEncode104('x'.repeat(399998),async()=> 'AAAA')).length===9,'raw exact boundary');
   ok(!await q.ircEncode104('x'.repeat(399999),async()=> 'AAAA'),'raw +1 blocked');
   ok(!await q.ircEncode104('я'.repeat(200000),async()=> 'AAAA'),'UTF8 bytes not characters');
   await q.showCode();ok(!document.querySelector('#copyCode').disabled,'copy restored after removal of blockers');
   return checks
  });
  result.checks=res;assert.equal(res.length,19);assert.deepEqual(result.errors,[]);result.status='PASS';console.log(result);
 }catch(e){result.error=String(e.stack||e);console.error(e);process.exitCode=1}
 finally{if(browser)await browser.close();fs.unlinkSync(filename);fs.writeFileSync('irc-compat-'+channel+'.json',JSON.stringify(result,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
