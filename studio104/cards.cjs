// Optional browser inventory. No source images or archive contents leave the runner.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:850}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message.slice(0,150))});
 await page.goto(pathToFileURL(resolve('../Workshop_104.html')).href);
 await page.waitForSelector('#projects:not([inert])');
 await page.click('#catalog94');
 await page.locator('#archive103').setInputFiles(resolve(process.argv[2]));
 await page.waitForFunction(()=>!document.querySelector('#zip103').disabled,null,{timeout:120000});
 const cards=page.locator('.list94 button:enabled');
 console.log('import',await page.locator('#lib94 footer').textContent(),await cards.count());
 assert.equal(await cards.count(),369);
 assert.equal(await page.locator(".list94 button small").filter({hasText:"4×4"}).count(),33);
 const select=async id=>{
  await page.locator('.list94 [data-id="'+id+'"]').click();
  await page.waitForFunction(id=>document.querySelector('#lib94 canvas').dataset.ready===id,id);
  const result=await page.locator('#lib94 canvas').evaluate(c=>{
   const gl=c.getContext('webgl'),data=new Uint8Array(c.width*c.height*4);
   gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
   let n=0,s=0;for(let i=0;i<data.length;i+=4)if(data[i+3]){n++;s+=data[i]+data[i+1]+data[i+2]}
   return [n,s]
  });
  assert(result[0]>100&&result[1]>0);return result
 };
 for(const id of ['acr','v-acr-33133','v-ak47-33058','custom-qbz95-ice-final']){
  const lit=await select(id);
  await page.click('[data-l103=raw]');
  await page.click('[data-l103=light]');console.log(id,lit)
 }
 await page.click('#links103 button:first-child');
 await page.click('[data-l103=fav]');assert.equal(await cards.count(),1);
 await page.click('[data-l103=reset]');
 await page.click('#exit94');await page.click('#catalog94');
 await page.evaluate(async()=>{
  const list=document.querySelector('.list94');
  for(const b of list.children){
   if(b.querySelector('img'))continue;
   b.scrollIntoView({block:'center'});
   const end=performance.now()+20000;
   while(!b.querySelector('img')&&!b.hasAttribute('aria-label')&&performance.now()<end)await new Promise(d=>setTimeout(d,60))
  }
 });
 const stats=await page.evaluate(async()=>{
  const all=[...document.querySelectorAll('.list94 button')];
  const broken=[];
  for(const b of all){
   try{const im=b.querySelector('img');await im.decode();if(im.naturalWidth!==384)throw Error()}
   catch{broken.push([b.dataset.id,b.title])}
  }
  return {count:all.length,errors:broken.length,first:broken.slice(0,5)}
 });
 console.log('Chrome inventory',stats);assert.equal(stats.errors,0);
 await page.setViewportSize({width:390,height:844});await select('v-acr-33133');
 await page.click('#go94');await page.waitForSelector('#lib94',{state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('#active100').textContent.includes('ACR'));
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
