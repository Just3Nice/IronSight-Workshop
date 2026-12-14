// CI for the standalone download. All resources come from this checkout.
const {chromium}=require('playwright-core'),{PNG}=require('pngjs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(resolve('../Workshop_104.html')).href);
  await page.waitForSelector('#projects:not([inert])');
  await page.waitForSelector('#glLoading',{state:'hidden'});
  assert(!(await page.locator('#noGL').isVisible()));
  await page.locator('[data-space101=look]').click();
  const before=await page.evaluate(()=>{scrollTo(0,210);return scrollY});
  assert(before>0);
  await page.locator('#expand101').evaluate(b=>b.click());
  await page.keyboard.press('Escape');
  await page.waitForFunction(y=>Math.abs(scrollY-y)<2,before);
  const capture=async()=>{
   const pending=page.waitForEvent('download');
   await page.locator('#shotBtn').evaluate(b=>b.click());
   return PNG.sync.read(fs.readFileSync(await (await pending).path()))
  };
  const a=await capture();assert.equal(a.width,1600);assert.equal(a.height,1000);
  const rect=await page.locator('#gl').boundingBox();
  await page.locator('#compare101').evaluate(b=>b.click());
  const b=await capture();assert(a.data.equals(b.data),'comparison changed exported pixels');
  assert.deepEqual(await page.locator('#gl').boundingBox(),rect);
  await page.locator('#compare101').evaluate(b=>b.click());
  await page.locator('#assign100 button:last-child').evaluate(b=>b.click());
  await page.waitForTimeout(750);
  const c=await capture();
  let changed=0;
  for(let i=0;i<c.data.length;i+=4)if(Math.abs(c.data[i]-a.data[i])>8)changed++;
  assert(changed>1000,'no visible pattern');
  await page.locator('[data-bg101=day]').first().evaluate(b=>b.click());
  const day=await capture();assert(day.data[0]>a.data[0]+90);
  const action=async key=>{
   await page.locator('#desk104 [data-act="'+key+'"]').click();
   await page.waitForSelector('#desk104:not([inert])')
  };
  await action('copy');
  assert.equal(await page.locator('#desk104 [role=tab]').count(),2);
  await page.locator('#fill100 [data-w100=plain]').evaluate(b=>b.click());
  await page.waitForTimeout(500);
  const plain=await capture();assert(!plain.data.equals(day.data),'variant did not change');
  await page.locator('#desk104 [data-doc="1"]').click();
  await page.waitForSelector('#desk104:not([inert])');
  await page.waitForTimeout(500);
  const back=await capture();
  let drift=0;for(let i=0;i<back.data.length;i+=4)if(Math.abs(back.data[i]-day.data[i])>8)drift++;
  assert(drift<500,'return changed original pixels '+drift);
  await action('compare');
  const imgs=await page.locator('#compare104 img').evaluateAll(async list=>{
   await Promise.all(list.map(im=>im.decode()));return list.map(im=>im.naturalWidth)
  });
  assert.deepEqual(imgs,[800,800]);
  await page.locator('#compare104 button').click();
  await action('save');await page.waitForSelector('#desk104 [data-act=restore]:visible');
  await action('restore');assert.equal(await page.locator('#desk104 [role=tab]').count(),4);
  console.log('PASS tab comparison and checkpoint',width,drift)
  assert.deepEqual(errors,[]);console.log({width,before,changed});
  await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
