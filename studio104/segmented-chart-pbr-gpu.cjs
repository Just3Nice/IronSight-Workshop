'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{fixture}=require('./adaptive-tile-pbr.test.cjs'),{previewAdaptiveTilePbr}=require('./adaptive-tile-pbr.cjs'),{previewSegmentedChartHeight}=require('./segmented-chart-height16.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL'};
(async()=>{const f=fixture(),args={...f,size:1024,coreSize:64},single=previewAdaptiveTilePbr(args),segmented=previewSegmentedChartHeight({...args,includePbr:true});assert.equal(single.reason,null);assert.equal(segmented.reason,null);assert(segmented.report.pbr.seamCenters>0);
 const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{const page=await browser.newPage();await page.setContent('<canvas id="gl" width="256" height="256"></canvas>');
 for(const file of ['anchor-picker.cjs','height16-pbr-view.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,file),'utf8')});
 const serialize=r=>({width:r.width,height:r.height,columns:r.columns,reason:r.reason,tile:r.tile,rgba:Array.from(r.rgba),pbr:{atlas:Array.from(r.pbr.atlas),sidecar:Array.from(r.pbr.sidecar),pixels:r.pbr.pixels}});
 report.actual=await page.evaluate(({model,base,single,segmented})=>{
  const c=document.getElementById('gl'),bytes=a=>Uint8Array.from(a),restore=r=>({...r,rgba:bytes(r.rgba),pbr:{...r.pbr,atlas:bytes(r.pbr.atlas),sidecar:bytes(r.pbr.sidecar)}});
  const a=restore(single),b=restore(segmented),baseline=bytes(base.rgba);
  const draw=(r,mode,angle)=>{HeightPbrView104.draw(c,model,baseline,base.width,base.height,r,mode,angle,[],null,false,128);const gl=c.getContext('webgl'),out=new Uint8Array(256*256*4);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,out);if(gl.getError())throw Error('readPixels');return out};
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a.subarray(i,i+4).some((v,k)=>v!==b[i+k]))n++;return n};
  const cases=[];for(const mode of ['pbr8','pbr16'])for(const angle of [0,.35,-.25]){const u=draw(a,mode,angle),v=draw(b,mode,angle);cases.push({mode,angle,differentPixels:diff(u,v)})}
  const noPbr={...b,pbr:{...b.pbr,sidecar:new Uint8Array(b.pbr.sidecar.length)}};
  const changed=diff(draw(noPbr,'pbr16',0),draw(b,'pbr16',0));
  // A synthetic wide buffer exercises the larger GPU texture contract separately.
  const wideW=600,wideH=8,wide={width:wideW,height:wideH,columns:1,reason:null,tile:{atlasSize:2048,crop:{x:0,y:0,width:wideW,height:wideH},admitted:true,segmented:true},rgba:new Uint8Array(wideW*wideH*4),pbr:{atlas:new Uint8Array(wideW*wideH*8),sidecar:new Uint8Array(wideW*wideH*4),pixels:1}};
  draw(wide,'pbr16',0);
  HeightPbrView104.dispose(c);
  const cold=draw(b,'pbr16',0),coldStats=HeightPbrView104.stats(c);
  const warm=draw(b,'pbr16',0),warmStats=HeightPbrView104.stats(c);
  const rotating=draw(b,'pbr16',.35),rotationStats=HeightPbrView104.stats(c);
  const center=b.pbr.sidecar.findIndex((v,i)=>i%4===2&&v===255);
  if(center<0)throw Error('missing center for cache mutation');
  const j=center-2;b.rgba[j]^=255;
  const edited=draw(b,'pbr16',0),editStats=HeightPbrView104.stats(c);
  b.rgba[j]^=255;
  const restored=draw(b,'pbr16',0),restoreStats=HeightPbrView104.stats(c);
  HeightPbrView104.dispose(c);
  const disposed=HeightPbrView104.stats(c)===null;
  const reloaded=draw(b,'pbr16',0),reloadStats=HeightPbrView104.stats(c);
  // Exercise the actual hybrid shader with all valid support promoted to
  // 24-bit; original material Height8 and center mask must remain identical.
  const hybrid={...b,pbr:{...b.pbr,encoding:'height16-24-hybrid-preview-v1',sidecar:b.pbr.sidecar.slice()}};
  for(let i=0;i<hybrid.pbr.sidecar.length;i+=4){const d=hybrid.pbr.sidecar;if(d[i+3]!==255)continue;const code=Math.round((d[i]*256+d[i+1])/65535*16777215),center=d[i+2]===255;d[i]=code>>>16;d[i+1]=(code>>>8)&255;d[i+2]=code&255;d[i+3]=center?129:128}
  const hybrid8=diff(draw(b,'pbr8',0),draw(hybrid,'pbr8',0));
  const hybrid16=diff(draw(b,'pbr16',0),draw(hybrid,'pbr16',0));
  HeightPbrView104.dispose(c);
  // Use the same slope helper in a diagnostic fragment. Integer subtraction
  // before division must retain 1-code and carry-boundary differences.
  const gl=c.getContext('webgl'),src=HeightPbrView104.fragment;
  const helper=src.slice(src.indexOf(' vec4 matAt('),src.indexOf(' vec3 brdf('));
  const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs='precision highp float;uniform sampler2D uMaterial,uSidecar;uniform vec2 tileDims;uniform float restored,hybrid24;'+helper+'void main(){float d=slopeBetween(vec2(0.,0.),vec2(1.,0.))*16777215.;gl_FragColor=vec4(d/255.,0.,0.,1.);}';
  const compile=(type,source)=>{const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
  const sv=compile(gl.VERTEX_SHADER,vs),sf=compile(gl.FRAGMENT_SHADER,fs),pr=gl.createProgram();gl.attachShader(pr,sv);gl.attachShader(pr,sf);gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
  const buf=gl.createBuffer(),tex=gl.createTexture();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(pr,'uSidecar'),0);gl.uniform1i(gl.getUniformLocation(pr,'uMaterial'),0);gl.uniform2f(gl.getUniformLocation(pr,'tileDims'),2,1);gl.uniform1f(gl.getUniformLocation(pr,'restored'),1);gl.uniform1f(gl.getUniformLocation(pr,'hybrid24'),1);gl.viewport(0,0,1,1);gl.disable(gl.DEPTH_TEST);
  const bytes24=v=>[v>>>16,(v>>>8)&255,v&255,128],precision=[];
  for(const [a,b] of [[16777215,16777214],[8388608,8388607],[65536,65533],[256,255]]){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2,1,0,gl.RGBA,gl.UNSIGNED_BYTE,Uint8Array.from([...bytes24(a),...bytes24(b)]));gl.drawArrays(gl.TRIANGLES,0,3);const out=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);precision.push({expected:a-b,actual:out[0]})}
  if(gl.getError())throw Error('hybrid precision GPU error');gl.disableVertexAttribArray(loc);gl.deleteTexture(tex);gl.deleteBuffer(buf);gl.deleteProgram(pr);gl.deleteShader(sv);gl.deleteShader(sf);
  return {cases,changed,wideTextureAccepted:true,hybrid:{pbr8Difference:hybrid8,pbr16Difference:hybrid16,precision},cache:{coldStats,warmStats,rotationStats,editStats,restoreStats,reloadStats,disposed,warmDifference:diff(cold,warm),rotatedDifference:diff(cold,rotating),restoredDifference:diff(cold,restored),reloadedDifference:diff(cold,reloaded),editedDifference:diff(cold,edited)}};
 },{model:f.target,base:{width:f.baseline.width,height:f.baseline.height,rgba:Array.from(f.baseline.rgba)},single:serialize(single),segmented:serialize(segmented)});
 assert(report.actual.changed>0,'nonempty visual PBR result');assert(report.actual.cases.every(c=>c.differentPixels===0),'single/segmented framebuffer parity');assert(report.actual.wideTextureAccepted);
 const k=report.actual.cache;assert.equal(k.coldStats.uploads,4);assert.equal(k.warmStats.uploads,4);assert.equal(k.rotationStats.uploads,4);assert.equal(k.warmStats.hits,4);assert.equal(k.rotationStats.hits,8);assert.equal(k.editStats.uploads,5);assert.equal(k.restoreStats.uploads,6);assert.equal(k.reloadStats.uploads,4);assert(k.disposed);assert.equal(k.warmDifference,0);assert.equal(k.restoredDifference,0);assert.equal(k.reloadedDifference,0);assert(k.coldStats.retainedBytes>0);assert.equal(report.actual.hybrid.pbr8Difference,0);assert(report.actual.hybrid.precision.every(x=>x.expected===x.actual),'24-bit integer slope precision');report.status='PASS';report.pbr=segmented.report.pbr;
 }finally{await browser.close()}
})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'segmented-chart-pbr-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
