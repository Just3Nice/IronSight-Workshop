'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,checks:[],status:'FAIL'},ok=(v,m)=>{assert.ok(v,m);report.checks.push(m)};
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../Workshop_104_transfer.html')).href);
 await page.waitForSelector('#projects:not([inert])');await page.waitForSelector('#glLoading',{state:'hidden'});await page.waitForSelector('#transfer104');
 const clean=await page.evaluate(async()=>{const a=irc2LiveAudit104(),code=await currentCode(),p=code&&await parseCode(code);return {blockers:a.blockers,code,parsed:p?.ver,recipe:a.json}});
 ok(clean.code.startsWith('IRC2-')&&clean.parsed===3,'native clean recipe code and parser: '+clean.blockers.join('; '));
 const restored=await page.evaluate(async code=>{const before=JSON.stringify(designObj());const p=await parseCode(code);const applied=await applyCode(p,false);return {applied,same:JSON.stringify(designObj())===before}},clean.code);
 ok(restored.applied&&restored.same,'native recipe export/import record parity');
 const dropped=await page.evaluate(async()=>{const name='QA-unknown-model-104';design.over[name]={0:2};try{return {audit:irc2LiveAudit104().blockers,code:await currentCode()}}finally{delete design.over[name]}});
 ok(!dropped.code&&dropped.audit.some(s=>s.includes('overrides')),'native parser would silently drop unknown model; export refused');
 await page.evaluate(()=>showCode());ok(!(await page.locator('#copyCode').isDisabled()),'clean recipe copy enabled');
 await page.evaluate(async()=>{await startPaint();const l=activeInk(),ctx=l.canvas.getContext('2d');ctx.fillStyle='#234567';ctx.fillRect(0,0,2,2);const c=mk(MS);c.getContext('2d').fillRect(0,0,2,2);l.mat={enabled:true,clip:true,levels:[70,20,90,65,50],maps:{Height:c}};editInk();stopPaint()});
 const blocked=await page.evaluate(async()=>({code:await currentCode(),blockers:irc2LiveAudit104().blockers,pixel:Array.from(currentSurface().layers[0].canvas.getContext('2d').getImageData(0,0,1,1).data)}));
 ok(!blocked.code&&blocked.blockers.some(s=>s.includes('Paint surfaces')),'real native raster and Height cannot produce code');
 ok(blocked.pixel.join(',')==='35,69,103,255','guard leaves native raster unchanged');
 await page.waitForFunction(()=>document.getElementById('copyCode').disabled&&document.getElementById('code').value.includes('Paint surfaces'));
 ok(true,'stale code replaced by loss explanation and copy disabled');
 ok(errors.length===0,'no uncaught page errors: '+errors.join('; '));
 report.status='PASS';
 }finally{await browser.close();fs.writeFileSync(path.join(__dirname,'irc2-export-guard-'+channel+'.json'),JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
