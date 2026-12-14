'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewAdaptiveTilePbr}=require('./adaptive-tile-pbr.cjs'),{previewLocalChartPbr}=require('./local-chart-pbr.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL'};
(async()=>{const f=fixture(),full=previewLocalChartPbr(f),tile=previewAdaptiveTilePbr(f),hi=previewAdaptiveTilePbr({...f,size:2048});assert.equal(full.reason,null);assert.equal(tile.reason,null);assert.equal(hi.reason,null);
 const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{const page=await browser.newPage();await page.setContent('<canvas id="gl" width="256" height="256"></canvas>');
 for(const file of ['anchor-picker.cjs','height16-pbr-view.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,file),'utf8')});
 const serialize=r=>({width:r.width,height:r.height,columns:r.columns,reason:r.reason,tile:r.tile,rgba:Array.from(r.rgba),pbr:{atlas:Array.from(r.pbr.atlas),sidecar:Array.from(r.pbr.sidecar),pixels:r.pbr.pixels}});
 report.actual=await page.evaluate(({model,base,full,tile,hi})=>{
  const c=document.getElementById('gl'),bytes=a=>Uint8Array.from(a),restore=r=>({...r,rgba:bytes(r.rgba),pbr:{...r.pbr,atlas:bytes(r.pbr.atlas),sidecar:bytes(r.pbr.sidecar)}});
  const draw=(r,color,w,h,mode)=>{HeightPbrView104.draw(c,model,color,w,h,r,mode,0,[],null,false,128);const gl=c.getContext('webgl'),out=new Uint8Array(256*256*4);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,out);if(gl.getError())throw Error('readPixels');return out};
  const b=bytes(base.rgba),f=restore(full),t=restore(tile),h=restore(hi);
  const reference={...f,pbr:{...f.pbr,atlas:bytes(base.atlas),sidecar:new Uint8Array(f.pbr.sidecar.length)}};
  const baseline=draw(reference,b,base.width,base.height,'pbr16');
  const diff=(a,b,side)=>{let n=0;for(let y=0;y<256;y++)for(let x=side==='right'?128:0;x<(side==='left'?128:256);x++){const i=(y*256+x)*4;if(a.subarray(i,i+4).some((v,k)=>v!==b[i+k]))n++}return n};
  const results={};for(const mode of ['pbr8','pbr16']){const a=draw(f,f.rgba,128,128,mode),z=draw(t,b,128,128,mode);results[mode]={fullTileDifference:diff(a,z),selectedChanged:diff(baseline,z,'left'),otherChanged:diff(baseline,z,'right')}}
  const high=draw(h,b,128,128,'pbr16');results.high={selectedChanged:diff(baseline,high,'left'),otherChanged:diff(baseline,high,'right')};
  HeightPbrView104.dispose(c);return results;
 },{model:f.target,base:{width:f.baseline.width,height:f.baseline.height,rgba:Array.from(f.baseline.rgba),atlas:Array.from(f.baseline.atlas)},full:serialize(full),tile:serialize(tile),hi:serialize(hi)});
 for(const mode of ['pbr8','pbr16']){assert.equal(report.actual[mode].fullTileDifference,0,'128 full/crop framebuffer parity');assert(report.actual[mode].selectedChanged>0);assert.equal(report.actual[mode].otherChanged,0)}
 assert(report.actual.high.selectedChanged>0);assert.equal(report.actual.high.otherChanged,0);report.status='PASS';report.high=hi.report;
 }finally{await browser.close()}
})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'adaptive-tile-pbr-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
