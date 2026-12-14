'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,checks:[],status:'FAIL'},ok=(v,m)=>{assert.ok(v,m);report.checks.push(m)};
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Native functions are closure-scoped. Inject a test-only adapter into a disposable copy.
 const filename=path.resolve(__dirname,'../.irc2-export-guard-check.html'),raw=fs.readFileSync(path.resolve(__dirname,'../Workshop_104_transfer.html'),'utf8'),anchor='(function installTransferIntegration104(){';
 assert.equal(raw.split(anchor).length,2,'native integration scope anchor');
 const hooks="window.irc2QA104={audit:()=>irc2LiveAudit104(),code:()=>currentCode(),parse:s=>parseCode(s),recipe:()=>JSON.stringify(designObj()),apply:c=>applyCode(c,false),show:()=>showCode(),semanticLoss:()=>{const l=stacks[0].layers[0],bm=l.bm,mask=l.mask;try{l.bm='QA-unknown-blend';const blend=irc2LiveAudit104().blockers;l.bm=bm;l.mask={...mask,kind:'color',inv:false,cols:['#abcdef','#ABCDEF'],tol:25,soft:0};return {blend,mask:irc2LiveAudit104().blockers}}finally{l.bm=bm;l.mask=mask}},unknownOverride:async()=>{const name='QA-unknown-model-104';design.over[name]={0:2};try{return {audit:irc2LiveAudit104().blockers,code:await currentCode()}}finally{delete design.over[name]}},paint:async()=>{await startPaint();const l=activeInk(),ctx=l.canvas.getContext('2d');ctx.fillStyle='#234567';ctx.fillRect(0,0,2,2);const c=mk(MS);c.getContext('2d').fillRect(0,0,2,2);l.mat={enabled:true,clip:true,levels:[70,20,90,65,50],maps:{Height:c}};editInk();stopPaint()},pixel:()=>Array.from(currentSurface().layers[0].canvas.getContext('2d').getImageData(0,0,1,1).data)};\n";
 fs.writeFileSync(filename,raw.replace(anchor,()=>hooks+anchor));await page.goto(pathToFileURL(filename).href);
 await page.waitForSelector('#projects:not([inert])');await page.waitForSelector('#glLoading',{state:'hidden'});await page.waitForSelector('#transfer104');
 const clean=await page.evaluate(async()=>{const q=window.irc2QA104,a=q.audit(),code=await q.code(),p=code&&await q.parse(code);return {blockers:a.blockers,code,parsed:p?.ver,recipe:a.json}});
 ok(clean.code?.startsWith('IRC2-')&&clean.parsed===3,'native clean recipe code and parser: '+clean.blockers.join('; '));
 const restored=await page.evaluate(async code=>{const q=window.irc2QA104,before=q.recipe();const p=await q.parse(code);const applied=await q.apply(p);return {applied,same:q.recipe()===before}},clean.code);
 ok(restored.applied&&restored.same,'native recipe export/import record parity');
 const semantic=await page.evaluate(()=>window.irc2QA104.semanticLoss());
 ok(semantic.blend.some(s=>s.includes('compositing')),'native blend fallback is blocked');
 ok(semantic.mask.some(s=>s.includes('active mask')),'native duplicate color mask normalization is blocked');
 const dropped=await page.evaluate(()=>window.irc2QA104.unknownOverride());
 ok(!dropped.code&&dropped.audit.some(s=>s.includes('overrides')),'native parser would silently drop unknown model; export refused');
 await page.evaluate(()=>window.irc2QA104.show());ok(!(await page.locator('#copyCode').isDisabled()),'clean recipe copy enabled');
 await page.evaluate(()=>window.irc2QA104.paint());
 const blocked=await page.evaluate(async()=>({code:await window.irc2QA104.code(),blockers:window.irc2QA104.audit().blockers,pixel:window.irc2QA104.pixel()}));
 ok(!blocked.code&&blocked.blockers.some(s=>s.includes('Paint surfaces')),'real native raster and Height cannot produce code');
 ok(blocked.pixel.join(',')==='35,69,103,255','guard leaves native raster unchanged');
 await page.waitForFunction(()=>document.getElementById('copyCode').disabled&&document.getElementById('code').value.includes('Paint surfaces'));
 ok(true,'stale code replaced by loss explanation and copy disabled');
 ok(errors.length===0,'no uncaught page errors: '+errors.join('; '));
 report.status='PASS';
 }finally{await browser.close();fs.rmSync(path.resolve(__dirname,'../.irc2-export-guard-check.html'),{force:true});fs.writeFileSync(path.join(__dirname,'irc2-export-guard-'+channel+'.json'),JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
