#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const [candidateArg, outputArg] = process.argv.slice(2);
if (!candidateArg || !outputArg) throw Error('Usage: node stage16-browser.cjs <candidate.html> <results-dir>');
const candidate = path.resolve(candidateArg), root = path.dirname(candidate), out = path.resolve(outputArg);
fs.mkdirSync(out, {recursive:true});
const locales = ['en','ru','fr','de','ko'];
const html = fs.readFileSync(candidate,'utf8');
// Standalone CI has no launcher server. Replay the pinned original embedded index,
// not a fabricated catalogue or a blanket HTTP-error suppression.
function embeddedIndex(source){
  const matches=[...source.matchAll(/^const GUN_INDEX = (\{[^\r\n]*\});\s*$/gm)];
  assert.equal(matches.length,1,'unique embedded gun index');
  const value=JSON.parse(matches[0][1]);
  assert.ok(Array.isArray(value.guns)&&value.guns.length>0,'nonempty embedded gun index');
  return value;
}
const originalIndex=embeddedIndex(fs.readFileSync(path.join(root,'Workshop_104.html'),'utf8'));
assert.deepEqual(embeddedIndex(html),originalIndex,'localization changed embedded gun index');
const indexBody=JSON.stringify(originalIndex);
const marker = 'installLanguage();install80();install90();install91();install92();install93();install94();installPalette94();install96();installWorkspace100();install101();initCaps();';
assert.equal(html.split(marker).length,2,'unique instrumentation marker');
const instrumented = html.replace(marker, marker + '\nwindow.__loc16 = { data:loc15Data, format:loc15Format, set:loc15Set, registry:loc15Registry };');
const report = {candidate:path.basename(candidate), browser:null, checks:[], errors:[], requests:[], catalogFixture:{source:'pinned original Workshop_104.html GUN_INDEX (not live server)',guns:originalIndex.guns.length,hits:0}};
const server = http.createServer((req,res)=>{
  const url = new URL(req.url,'http://localhost');
  const name = url.pathname;
  const headers = {'cache-control':'no-store'};
  if(name==='/candidate.html'||name==='/instrumented.html'){
    res.writeHead(200,{...headers,'content-type':'text/html; charset=utf-8'});
    return res.end(name==='/candidate.html'?html:instrumented);
  }
  if(name==='/guns/index.json'){
    report.catalogFixture.hits++;
    res.writeHead(200,{...headers,'content-type':'application/json; charset=utf-8'});
    return res.end(indexBody);
  }
  if(name==='/gallery90.js'||name==='/opt90.js'){
    const file=path.join(root,name.slice(1));
    if(!fs.existsSync(file)){res.writeHead(404);return res.end();}
    res.writeHead(200,{...headers,'content-type':'text/javascript; charset=utf-8'});
    return fs.createReadStream(file).pipe(res);
  }
  res.writeHead(name==='/favicon.ico'?204:404);res.end();
});
const check = (name, fn) => Promise.resolve().then(fn).then(()=>report.checks.push({name,pass:true}),err=>report.checks.push({name,pass:false,error:String(err.stack||err)}));
async function switchTo(page,l){
  await page.locator('#language60').selectOption(l);
  await page.waitForFunction(l=>document.documentElement.lang===l && localStorage.getItem('workshop-locale')===l,l);
}
async function snapshot(page){
  return page.evaluate(()=>({
    code:document.querySelector('#code').value,
    checked:document.querySelector('#sOwn').checked,
    input:document.querySelector('#codeIn').value,
    controls:[...document.querySelectorAll('input[type=range]')].map(el=>[el.id,el.value]),
    canvases:[...document.querySelectorAll('canvas')].map(el=>[el.id,el.width,el.height]),
    pageToken:window.__loc16Token
  }));
}
async function main(){
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const base='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    report.browser=browser.version();
    for(const mode of ['candidate','instrumented']){
      const context=await browser.newContext({viewport:{width:1440,height:1000}});
      const page=await context.newPage();
      page.on('pageerror',e=>report.errors.push({mode,type:'pageerror',message:e.message}));
      page.on('console',m=>{if(m.type()==='error')report.errors.push({mode,type:'console',message:m.text()})});
      page.on('requestfailed',r=>report.requests.push({mode,url:r.url(),failure:r.failure()}));
      page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)report.errors.push({mode,type:'http',message:r.status()+' '+r.url()})});
      try {
        await page.goto(base+'/'+mode+'.html',{waitUntil:'load',timeout:120000});
        await page.locator('#language60').waitFor({timeout:30000});
        await page.waitForFunction(()=>document.querySelector('#code')?.value.startsWith('IRC2-'),null,{timeout:60000});
        await page.evaluate(()=>{window.__loc16Token='same-document';document.querySelector('#sOwn').checked=true;document.querySelector('#codeIn').value='UNSAVED-LOCALIZATION-PROBE';});
        const initial=await snapshot(page);
        assert.ok(initial.code.startsWith('IRC2-'));
        const staticTexts = {};
        for(const l of [...locales,...locales.slice().reverse()]){
          await check(mode+': switch '+l, async()=>{
            await switchTo(page,l);
            assert.deepEqual(await snapshot(page),initial,'language switch changed editor state or replaced page');
            const texts=await page.locator('[data-loc15-static]').allTextContents();
            assert.equal(texts.length,5);
            assert.ok(texts.every(t=>t.trim()&&!/\{[A-Za-z_]\w*\}/.test(t)));
            if(staticTexts[l])assert.deepEqual(texts,staticTexts[l],'unstable translation');
            staticTexts[l]=texts;
            assert.equal(await page.locator('[data-loc15-static="codes.footer"] code').count(),2);
          });
        }
        await check(mode+': distinct static translations',()=>assert.equal(new Set(Object.values(staticTexts).map(x=>JSON.stringify(x))).size,5));
        await check(mode+': IRC2 input and reload',async()=>{
          await page.evaluate(code=>{document.querySelector('#codeIn').value=code;document.querySelector('#loadCode').click()},initial.code);
          await page.waitForFunction(()=>document.querySelector('#codeIn').value==='');
          assert.equal(await page.locator('#code').inputValue(),initial.code,'IRC2 round-trip changed code');
        });
        await check(mode+': persistence after reload',async()=>{
          await switchTo(page,'ko');await page.reload({waitUntil:'load',timeout:120000});
          await page.waitForFunction(()=>document.documentElement.lang==='ko'&&document.querySelector('#language60')?.value==='ko');
        });
        if(mode==='instrumented'){
          await check('runtime: 56 templates x five languages and live refresh',async()=>{
            const result=await page.evaluate(async(locales)=>{
              const api=window.__loc16,templates=api.data().templates;
              const fixtures=[],failures=[];
              const host=document.createElement('div');host.translate=false;document.body.append(host);
              for(const [id,t] of Object.entries(templates)){
                const params=Object.fromEntries(t.params.map((k,i)=>[k,'PROBE_'+i+'_<&>']));
                const node=document.createElement('span');host.append(node);api.set(node,id,params);
                fixtures.push({id,t,params,node});
              }
              for(const l of locales){
                const menu=document.querySelector('#language60');menu.value=l;menu.dispatchEvent(new Event('change',{bubbles:true}));
                await new Promise(resolve=>setTimeout(resolve,0));
                for(const f of fixtures){
                  const expected=f.t.translations[l].replace(/\{([A-Za-z_]\w*)\}/g,(_,k)=>f.params[k]);
                  if(f.node.textContent!==expected||api.format(f.id,f.params,l)!==expected||f.node.childElementCount!==0)failures.push({id:f.id,l,expected,actual:f.node.textContent});
                }
              }
              host.remove();return {templates:fixtures.length,checks:fixtures.length*locales.length,failures};
            },locales);
            report.templateResults=result;
            assert.equal(result.templates,56);assert.deepEqual(result.failures,[]);
          });
        }
        await page.screenshot({path:path.join(out,mode+'.png')});
      }catch(e){report.errors.push({mode,type:'startup-or-test',message:String(e.stack||e)});await page.screenshot({path:path.join(out,mode+'-failure.png')}).catch(()=>{});}
      finally{await context.close();}
    }
  }finally{
    await browser?.close();server.close();
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
  }
  console.log(JSON.stringify(report,null,2));
  if(report.errors.length||report.requests.length||report.checks.some(x=>!x.pass)||!report.templateResults||report.templateResults.failures.length||report.catalogFixture.hits<2)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close()});
