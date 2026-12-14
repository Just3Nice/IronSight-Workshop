'use strict';
// Production normal excerpt and compositor, with an experimental separate Height16 texture.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const {packHeight16}=require('./height16-preview.cjs'),{previewSlope,shader:heightShader,adaptNormalExcerpt}=require('./height16-material-preview.cjs');
const {composeHeight16}=require('./height16-layer-compositor.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL',cases:[]};
const html=fs.readFileSync(path.join(__dirname,'../Workshop_104.html'),'utf8'),MS=1024;
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>=0&&j>i,a);return html.slice(i,j)};
const compose=new Function('MS','channels','ImageData','sampleMap',slice('function composeMat(s){','function refreshMat()')+';return composeMat')(MS,['Roughness','Metallic','AO','Normal','Height'],class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},c=>c);
const tile=slice('vec4 tile(vec2 uv,float side){','vec3 ggx(');
const normal=adaptNormalExcerpt(slice('vec3 n = normalize(vN), v = normalize(-vP);','vec3 L1 = normalize'));
const light=slice('vec3 L1 = normalize','float shin = mix');
const scalar=v=>{const a=new Uint8Array(MS*MS*4);for(let i=0;i<a.length;i+=4)a.set([v,v,v,255],i);return a};
const maps={Roughness:scalar(187),Metallic:scalar(149),AO:scalar(173)};
const atlas=(scale,N,H,opacity)=>{const h=new Uint8Array(MS*MS*4),n=new Uint8Array(h.length);for(let y=0;y<MS;y++)for(let x=0;x<MS;x++){const i=(y*MS+x)*4,k=Math.max(0,Math.min(255,128+(x-512)*scale));h.set([k,k,k,255],i);n.set([160,144,230,255],i)}return compose({layers:[{visible:true,opacity,mat:{enabled:true,clip:false,levels:[70,10,100,N,H],maps:{...maps,Normal:n,Height:h}}}]}).data};
const W=256,values=Float64Array.from({length:W*W},(_,i)=>.5+.003*(i%W-127.5)+.0003*(Math.floor(i/W)-127.5)),mask=new Uint8Array(W*W).fill(1),full=packHeight16(W,W,values,mask);
mask[128*W+128]=0;const hole=packHeight16(W,W,values,mask);
const flat=packHeight16(W,W,new Float64Array(W*W).fill(.5),new Uint8Array(W*W).fill(1));
// Constant native maps with two separately weighted layers and a sub-byte
// restored ramp in the upper layer. Same composed alpha in both resolutions.
const stackAt=(w,high)=>{
 const map=v=>{const a=new Uint8Array(w*w*4);for(let i=0;i<a.length;i+=4)a.set([v,v,v,255],i);return a};
 const lower={visible:true,opacity:35,mat:{enabled:true,clip:false,levels:[70,20,90,65,50],maps:{Height:map(90),Roughness:map(187),Metallic:map(149),AO:map(173),Normal:map(190)}}};
 const upper={visible:true,opacity:60,mat:{enabled:true,clip:false,levels:[40,80,60,30,75],maps:{Height:map(140),Roughness:map(97),Metallic:map(45),AO:map(210),Normal:map(155)}}};
 if(high)upper.height16={values,coverage:new Uint8Array(w*w).fill(1)};
 return [lower,upper];
};
const stack16=composeHeight16(W,W,stackAt(W,true));
const stackNative=compose({layers:stackAt(MS,false)}).data;
const centerAlpha=stackNative[(512*MS*2+512)*4+3];
assert.equal(stack16.alpha[128*W+128],centerAlpha,'stack alpha parity');
assert.equal(stack16.report.accepted,W*W,'full reconstructed layer coverage');
const cases=[['legacy',100,1,false,full],['height16',100,1,true,full],['hole fallback',100,1,true,hole],['flat height16',100,1,true,flat],['partial material alpha',50,1,true,full],['no material',100,0,true,full],['multilayer legacy',100,1,false,stack16.packed,stackNative],['multilayer Height16',100,1,true,stack16.packed,stackNative]];
const bump=[153,115,230,255],norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function reference(a,bumpStrength,has,sidecar,enabled){
 const px=(x,y,side)=>{const i=(y*2*MS+x+side*MS)*4;return Array.from(a.subarray(i,i+4),v=>v/255)};
 const sample=(x,side)=>px(x-1,511,side).map((v,i)=>(v+px(x,511,side)[i])/2);
 const nh=sample(512,1),cov=sample(512,0)[3]*has;
 const elev=x=>.5+(sample(x,1)[3]-.5)*sample(x,0)[3];
 const slope=has?previewSlope(sidecar,.5,.5,1/MS,[elev(511)-elev(513),0],()=>sample(512,0)[3],enabled):[0,0];
 const t=bump.slice(0,3).map(v=>v/127.5-1);
 const n=norm([t[0]*bumpStrength+cov*(nh[0]*255-128)/127+2*slope[0],t[1]*bumpStrength+cov*(nh[1]*255-128)/127+2*slope[1],Math.max(t[2]*(1-cov)+(nh[2]*2-1)*cov,.2)]);
 return {slope,rm:sample(512,0).map(v=>Math.round(v*255)),nh:nh.map(v=>Math.round(v*255)),pbr:[Math.round((.4*(1-cov)+(1-sample(512,0)[0])*cov)*255),Math.round((.2*(1-cov)+sample(512,0)[1]*cov)*255),Math.round((1-cov+sample(512,0)[2]*cov)*255),255],direction:n,pixels:[...n.map(v=>Math.round((v*.5+.5)*255)),255],light:[Math.round(Math.max(0,dot(n,norm([-.45,.75,.55])))*255),Math.round(Math.max(0,dot(n,norm([.7,-.35,.45])))*255),0,255]};
}
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
 const page=await browser.newPage();await page.setContent('<canvas id="gl" width="32" height="32"></canvas>');
 await page.evaluate(({tile,normal,light,bump,MS,heightShader})=>{
 const gl=document.getElementById('gl').getContext('webgl',{antialias:false,preserveDrawingBuffer:true});if(!gl||!gl.getExtension('OES_standard_derivatives'))throw Error('WebGL derivatives unavailable');if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<MS*2)throw Error('atlas exceeds GL maximum');if(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision<16)throw Error('highp unavailable');
 const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec3 vN,vP; varying vec2 vUv; void main(){vN=vec3(0.,0.,1.);vP=vec3(p-vec2(.03125),-2.);vUv=(p-vec2(.03125))*.5+.5;gl_Position=vec4(p,0.,1.);}'));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIV\nprecision highp float; varying vec3 vN,vP; varying vec2 vUv; uniform sampler2D uMat,uNm;uniform float uBump,uHas,mode;uniform vec4 uStudio101;\n'+tile+'\n'+heightShader+'\nvoid main(){vec4 rm=vec4(0.),nh=vec4(0.);if(uHas>0.){rm=tile(vUv,0.);nh=tile(vUv,1.);}float coverage=rm.a*uHas;\n'+normal+'\n'+light+'\ngl_FragColor=mode<.5?vec4(n*.5+.5,1.):mode<1.5?vec4(d1,d2,0.,1.):mode<2.5?rm:mode<3.5?nh:vec4(mix(.4,1.-rm.r,coverage),mix(.2,rm.g,coverage),mix(1.,rm.b,coverage),1.);}'));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const tex=(unit,w,h,data)=>{gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return t};
 tex(0,1,1,Uint8Array.from(bump));const mat=tex(1,MS*2,MS,null);gl.uniform1i(gl.getUniformLocation(p,'uNm'),0);gl.uniform1i(gl.getUniformLocation(p,'uMat'),1);gl.uniform4f(gl.getUniformLocation(p,'uStudio101'),1,0,1,0);const h16=tex(2,256,256,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.uniform1i(gl.getUniformLocation(p,'uHeight16'),2);gl.uniform2f(gl.getUniformLocation(p,'uHeight16Size'),256,256);gl.disable(gl.DITHER);gl.viewport(0,0,32,32);
 window.render=(bytes,strength,has,sidecar,enabled)=>{gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,h16);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,sidecar);gl.uniform1f(gl.getUniformLocation(p,'uHeight16Enabled'),enabled?1:0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mat);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,MS*2,MS,gl.RGBA,gl.UNSIGNED_BYTE,bytes);gl.uniform1f(gl.getUniformLocation(p,'uBump'),strength);gl.uniform1f(gl.getUniformLocation(p,'uHas'),has);const read=mode=>{gl.uniform1f(gl.getUniformLocation(p,'mode'),mode);gl.drawArrays(gl.TRIANGLES,0,3);const out=new Uint8Array(4);gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);return Array.from(out)};return {pixels:read(0),light:read(1),rm:read(2),nh:read(3),pbr:read(4),error:gl.getError()}};
 const dbg=gl.getExtension('WEBGL_debug_renderer_info');window.renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 },{tile,normal,light,bump,MS,heightShader});
 report.renderer=await page.evaluate(()=>window.renderer);
 for(const [name,opacity,has,enabled,t,custom] of cases){
 const data=custom||atlas(1,50,50,opacity),expected=reference(data,.65,has,t,enabled);
 if(!has){expected.rm=[0,0,0,0];expected.nh=[0,0,0,0]}
 const actual=await page.evaluate(({base64,sidecar,has,enabled})=>window.render(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),.65,has,Uint8Array.from(atob(sidecar),c=>c.charCodeAt(0)),enabled),{base64:Buffer.from(data.buffer,data.byteOffset,data.byteLength).toString('base64'),sidecar:Buffer.from(t.data).toString('base64'),has,enabled});
 const maxError=Math.max(...['pixels','light','rm','nh','pbr'].flatMap(k=>actual[k].map((v,i)=>Math.abs(v-expected[k][i]))));report.cases.push({name,expected,actual,maxError});assert.equal(actual.error,0,name);assert(maxError<=2,name+' shader/reference mismatch '+maxError)}
 const [legacy,enabled,fallback,flatCase]=report.cases;for(const k of ['pixels','light','rm','nh','pbr'])assert.deepEqual(fallback.actual[k],legacy.actual[k],'hole fallback '+k);
 for(const k of ['rm','nh','pbr']){assert.deepEqual(enabled.actual[k],legacy.actual[k],'unchanged material '+k);assert.deepEqual(flatCase.actual[k],legacy.actual[k],'flat material '+k)}
 assert(Math.abs(enabled.expected.slope[0])>0&&Math.abs(enabled.expected.slope[1])>0,'two-axis sidecar slope');
 assert(Math.abs(enabled.expected.slope[0]-legacy.expected.slope[0])>1e-5,'Height16 replaces legacy slope');
 const multi0=report.cases.find(c=>c.name==='multilayer legacy'),multi1=report.cases.find(c=>c.name==='multilayer Height16');
 for(const k of ['rm','nh','pbr'])assert.deepEqual(multi1.actual[k],multi0.actual[k],'multilayer material '+k);
 assert(multi0.expected.slope.every(x=>Math.abs(x)<1e-12)&&multi1.expected.slope.every(x=>Math.abs(x)>1e-6),'composed sidecar supplies both relief directions');
 report.status='PASS';
 }finally{await browser.close()}})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'height16-material-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
