'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{fixture}=require('./adaptive-tile-pbr.test.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={channel,status:'FAIL',checks:[]};
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1100,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(__dirname,'surface-reprojection-lab.html')).href);
 const f=fixture(),payload={source:f.source,target:f.target,plan:f.plan,channels:f.channels.map(c=>({...c,data:Array.from(c.data)}))};
 await page.evaluate(f=>{
  source=f.source;target=f.target;initial=f.plan;history=A.history(source,target,f.plan);sourceColumns104=targetColumns104=1;layerManifest104=null;
  const maps=f.channels.map(c=>({...c,data:Uint8Array.from(c.data)})),base=maps.find(c=>c.kind==='baseColor');
  texture={width:base.width,height:base.height,data:base.data};
  channels=maps.filter(c=>c.kind!=='baseColor');
  channels.push({...base,id:'transparent-test',data:Uint8Array.from(base.data,(v,i)=>i%4===3?127:v)});
  menus();render();
 },payload);
 const ok=(v,m)=>{assert(v,m);report.checks.push(m)},wait=state=>page.waitForFunction(s=>document.querySelector('#chartStatus104').dataset.result===s,state),readReport=async()=>JSON.parse(await page.locator('#chartReport104').textContent());
 await page.click('#chartInspect104');await wait('ready');
 ok(await page.locator('#chartSource104 option').count()===2&&await page.locator('#chartTarget104 option').count()===2,'worker lists actual chart IDs');
 await page.locator('#chartSource104').selectOption('0');await page.locator('#chartTarget104').selectOption('0');
 await page.click('#chartAdd104');await wait('error');ok((await page.locator('#chartJobs104').textContent())==='','unconfirmed pair rejected');
 await page.locator('#chartEvidence104').fill('synthetic fixture explicit review');await page.locator('#chartSize104').selectOption('1024');await page.locator('#chartConfirm104').check();await page.click('#chartAdd104');
 await page.locator('#chartPrecision104').selectOption('hybrid24');await page.locator('#chartConfirm104').check();await page.click('#chartAdd104');
 ok((await page.locator('#chartJobs104').textContent()).split('\n').length===2,'two explicitly confirmed jobs');
 await page.click('#chartStart104');await wait('ready');ok(!(await page.locator('#chartRead104').isDisabled()),'persistent batch started');
 await page.click('#chartRead104');await wait('passed');const first=await readReport();
 ok(first.queue.next===1&&first.report.pbr.pbrComparable>0&&!first.report.automaticApplication,'actual segmented PBR generated');
 const pixels=()=>page.locator('#chartCanvas104').evaluate(c=>{const gl=c.getContext('webgl'),a=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,a);let sum=0;for(const v of a)sum=(sum+v)>>>0;return {sum,error:gl.getError(),draws:HeightPbrView104.stats(c)?.draws??0}});
 const old=await pixels();await page.locator('#chartView104').selectOption('pbr16');await page.locator('#chartAngle104').evaluate(e=>{e.value='.35';e.dispatchEvent(new Event('input'))});const restored=await pixels();ok(old.error===0&&restored.error===0&&restored.draws>old.draws&&restored.sum!==old.sum,'WebGL comparison and rotation');
 await page.locator('#chartMap104-baseColor').selectOption('transparent-test');await page.click('#chartRead104');await wait('refused');const refusal=await readReport();ok(refusal.queue.next===1&&!await page.locator('#chartSkip104').isDisabled(),'refusal retains current job');
 await page.locator('#chartMap104-baseColor').selectOption('base');await page.click('#chartRead104');await wait('passed');const end=await readReport();ok(end.queue.done&&end.queue.cache.retainedBytes===0&&end.queue.cache.hits>first.queue.cache.hits,'retry completes and releases retained cache');
 await page.click('#chartCancel104');await wait('idle');ok(await page.locator('#chartRead104').isDisabled()&&(await page.locator('#chartJobs104').textContent())==='','reset removes result and queue');
 await page.click('#chartInspect104');await wait('ready');await page.locator('#chartEvidence104').fill('second review');await page.locator('#chartConfirm104').check();await page.click('#chartAdd104');await page.click('#chartStart104');await wait('ready');
 await page.evaluate(()=>invalidateMaterials());await wait('idle');ok(await page.locator('#chartRead104').isDisabled(),'editor invalidation cancels batch');
 await page.setViewportSize({width:390,height:844});ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile layout');
 ok(errors.length===0,'no page errors');report.status='PASS';report.first={centers:first.report.pbr.pbrComparable,cache:first.queue.cache};report.final=end.queue;
 }finally{await browser.close()}
})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'chart-preview-ui-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
