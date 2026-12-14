'use strict';
// Exercise actual preview renderer with a diagnostic two-island control.
// The baseline control uses the same unlit fallback branch, not native game PBR.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{fixture}=require('./local-chart-pbr.test.cjs'),{previewLocalChartPbr}=require('./local-chart-pbr.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL'};
(async()=>{const f=fixture(),r=previewLocalChartPbr(f);assert.equal(r.reason,null);const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage();await page.setContent('<canvas id="gl" width="128" height="128"></canvas>');
  for(const file of ['anchor-picker.cjs','height16-pbr-view.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,file),'utf8')});
  const actual=await page.evaluate(({model,size,baseline,result})=>{
   const c=document.getElementById('gl'),bytes=a=>Uint8Array.from(a),rgba=bytes(result.rgba),atlas=bytes(result.atlas),sidecar=bytes(result.sidecar);
   const draw=(color,mat,side,mode)=>{HeightPbrView104.draw(c,model,color,size,size,{width:size,height:size,columns:1,pbr:{atlas:mat,sidecar:side,pixels:result.pixels}},mode,0,[],null,false,128);
    const gl=c.getContext('webgl'),out=new Uint8Array(128*128*4);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,out);if(gl.getError())throw Error('framebuffer read failed');return out};
   const base=draw(bytes(baseline.rgba),bytes(baseline.atlas),new Uint8Array(sidecar.length),'pbr8'),old=draw(rgba,atlas,sidecar,'pbr8'),hi=draw(rgba,atlas,sidecar,'pbr16');
   const diff=(a,b,left)=>{let changed=0;for(let y=0;y<128;y++)for(let x=left?0:64;x<(left?64:128);x++){const i=(y*128+x)*4;if(a.subarray(i,i+4).some((v,k)=>v!==b[i+k]))changed++}return changed};
   const px=(a,x,y)=>Array.from(a.subarray((y*128+x)*4,(y*128+x)*4+4));
   return {oldLeftChanged:diff(base,old,true),oldRightChanged:diff(base,old,false),highLeftChanged:diff(base,hi,true),highRightChanged:diff(base,hi,false),leftCenter:{baseline:px(base,32,64),old:px(old,32,64),high:px(hi,32,64)},rightCenter:{baseline:px(base,96,64),old:px(old,96,64),high:px(hi,96,64)}};
  },{model:f.target,size:f.size,baseline:{rgba:Array.from(f.baseline.rgba),atlas:Array.from(f.baseline.atlas)},result:{rgba:Array.from(r.rgba),atlas:Array.from(r.pbr.atlas),sidecar:Array.from(r.pbr.sidecar),pixels:r.pbr.pixels}});
  assert(actual.oldLeftChanged>0&&actual.highLeftChanged>0,'selected island changes');assert.equal(actual.oldRightChanged,0,'legacy outside island parity');assert.equal(actual.highRightChanged,0,'Height16 outside island parity');assert.deepEqual(actual.rightCenter.old,actual.rightCenter.baseline);assert.deepEqual(actual.rightCenter.high,actual.rightCenter.baseline);
  assert.notDeepEqual(actual.leftCenter.old,actual.leftCenter.baseline);assert.notDeepEqual(actual.leftCenter.high,actual.leftCenter.baseline);
  report.actual=actual;report.pbr=r.report;report.status='PASS';
 }finally{await browser.close()}
})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'local-chart-pbr-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
