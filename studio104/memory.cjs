// Linux CI. Measure resident memory, separately from the retained-raster estimate.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const raw=fs.readFileSync('../Workshop_104.html','utf8');
const file=path.resolve('../.memory-check.html');
async function run(size){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const root=await browser.newBrowserCDPSession();
  fs.writeFileSync(file,raw.replace('const GT = 4096;', 'const GT = '+size+';').replace('installWorkspace100();install101();initCaps();','installWorkspace100();install101();initCaps();window.qa={startPaint,activeInk,strokeStart,strokeEnd,paint,get desk(){return desk104}};'));
  const p=await browser.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>errors.push('crash'));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#projects:not([inert])');
  const cdp=await p.context().newCDPSession(p);
  for(let n=1;n<=10;n++){
   if(n>1){
    await p.locator('#desk104 [data-act=copy]').click();
    await p.waitForSelector('#desk104:not([inert])');
    assert.equal(await p.locator('#desk104 [role=tab]').count(),n);
   }
   const width=await p.evaluate(async n=>{
    await qa.startPaint();qa.strokeStart();
    const x=qa.paint.c.getContext('2d');x.fillStyle='rgb('+n+',35,60)';x.fillRect(1,1,32,32);
    qa.paint.box=[1,1,33,33];qa.strokeEnd();return qa.activeInk().canvas.width
   },n);
   assert.equal(width,size);
   if([1,3,5,10].includes(n)){
    await cdp.send('HeapProfiler.collectGarbage');
    const retained=await p.evaluate(()=>qa.desk.retained());
    const rss=[];
    for(const proc of (await root.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer')){
     try{rss.push(+fs.readFileSync('/proc/'+proc.id+'/status','utf8').match(/VmRSS:\s+(\d+)/)[1])}
     catch(e){if(e.code!=='ENOENT')throw e}
    }
    assert(rss.length);console.log('RAM',size,n,'tabs, renderer RSS MiB',Math.round(rss.reduce((a,b)=>a+b)/1024),'inactive raster bytes',retained.bytes);
    assert(retained.bytes<size*size*4)
   }
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close();fs.rmSync(file,{force:true})}
}
(async()=>{for(const s of [2048,4096])await run(s)})().catch(e=>{console.error(e);process.exitCode=1})
