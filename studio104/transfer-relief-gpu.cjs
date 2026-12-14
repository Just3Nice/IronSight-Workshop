'use strict';
// Production shader excerpt + production compositor, controlled planar WebGL fixture.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL',cases:[]};
const html=fs.readFileSync(path.join(__dirname,'../Workshop_104.html'),'utf8'),MS=1024;
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>=0&&j>i,a);return html.slice(i,j)};
const compose=new Function('MS','channels','ImageData','sampleMap',slice('function composeMat(s){','function refreshMat()')+';return composeMat')(MS,['Roughness','Metallic','AO','Normal','Height'],class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},c=>c);
const tile=slice('vec4 tile(vec2 uv,float side){','vec3 ggx(');
const normal=slice('vec3 n = normalize(vN), v = normalize(-vP);','vec3 L1 = normalize');
const light=slice('vec3 L1 = normalize','float shin = mix');
const atlas=(scale,N,H,opacity)=>{const h=new Uint8Array(MS*MS*4),n=new Uint8Array(h.length);for(let y=0;y<MS;y++)for(let x=0;x<MS;x++){const i=(y*MS+x)*4,k=Math.max(0,Math.min(255,128+(x-512)*scale));h.set([k,k,k,255],i);n.set([160,144,230,255],i)}return compose({layers:[{visible:true,opacity,mat:{enabled:true,clip:false,levels:[70,10,100,N,H],maps:{Normal:n,Height:h}}}]}).data};
const cases=[['baseline',1,50,50,100,.65,1],['compressed gradient',2,50,50,100,.65,1],['partial coverage',2,50,50,50,.65,1],['normal only',2,50,0,100,.65,1],['height only',2,0,50,100,.65,1],['no original bump',2,50,50,100,0,1],['original bump only',2,50,50,100,.65,0],['compensated gradient',2,50,25,100,.65,1]];
const bump=[153,115,230,255],norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function reference(a,bumpStrength,has){
 const px=(x,y,side)=>{const i=(y*2*MS+x+side*MS)*4;return Array.from(a.subarray(i,i+4),v=>v/255)};
 const sample=(x,side)=>px(x-1,511,side).map((v,i)=>(v+px(x,511,side)[i])/2);
 const nh=sample(512,1),cov=sample(512,0)[3]*has;
 const elev=x=>.5+(sample(x,1)[3]-.5)*sample(x,0)[3];
 const slope=has?elev(511)-elev(513):0;
 const t=bump.slice(0,3).map(v=>v/127.5-1);
 const n=norm([t[0]*bumpStrength+cov*(nh[0]*255-128)/127+2*slope,t[1]*bumpStrength+cov*(nh[1]*255-128)/127,Math.max(t[2]*(1-cov)+(nh[2]*2-1)*cov,.2)]);
 return {slope,direction:n,pixels:[...n.map(v=>Math.round((v*.5+.5)*255)),255],light:[Math.round(Math.max(0,dot(n,norm([-.45,.75,.55])))*255),Math.round(Math.max(0,dot(n,norm([.7,-.35,.45])))*255),0,255]};
}
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
 const page=await browser.newPage();await page.setContent('<canvas id="gl" width="32" height="32"></canvas>');
 await page.evaluate(({tile,normal,light,bump,MS})=>{
 const gl=document.getElementById('gl').getContext('webgl',{antialias:false,preserveDrawingBuffer:true});if(!gl||!gl.getExtension('OES_standard_derivatives'))throw Error('WebGL derivatives unavailable');if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<MS*2)throw Error('atlas exceeds GL maximum');
 const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec3 vN,vP; varying vec2 vUv; void main(){vN=vec3(0.,0.,1.);vP=vec3(p-vec2(.03125),-2.);vUv=(p-vec2(.03125))*.5+.5;gl_Position=vec4(p,0.,1.);}'));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIV\nprecision highp float; varying vec3 vN,vP; varying vec2 vUv; uniform sampler2D uMat,uNm;uniform float uBump,uHas,mode;uniform vec4 uStudio101;\n'+tile+'\nvoid main(){vec4 rm=vec4(0.),nh=vec4(0.);if(uHas>0.){rm=tile(vUv,0.);nh=tile(vUv,1.);}float coverage=rm.a*uHas;\n'+normal+'\n'+light+'\ngl_FragColor=mode<.5?vec4(n*.5+.5,1.):vec4(d1,d2,0.,1.);}'));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const tex=(unit,w,h,data)=>{gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return t};
 tex(0,1,1,Uint8Array.from(bump));const mat=tex(1,MS*2,MS,null);gl.uniform1i(gl.getUniformLocation(p,'uNm'),0);gl.uniform1i(gl.getUniformLocation(p,'uMat'),1);gl.uniform4f(gl.getUniformLocation(p,'uStudio101'),1,0,1,0);gl.viewport(0,0,32,32);
 window.render=(bytes,strength,has)=>{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mat);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,MS*2,MS,gl.RGBA,gl.UNSIGNED_BYTE,bytes);gl.uniform1f(gl.getUniformLocation(p,'uBump'),strength);gl.uniform1f(gl.getUniformLocation(p,'uHas'),has);const read=mode=>{gl.uniform1f(gl.getUniformLocation(p,'mode'),mode);gl.drawArrays(gl.TRIANGLES,0,3);const out=new Uint8Array(4);gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);return Array.from(out)};return {pixels:read(0),light:read(1),error:gl.getError()}};
 const dbg=gl.getExtension('WEBGL_debug_renderer_info');window.renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 },{tile,normal,light,bump,MS});
 report.renderer=await page.evaluate(()=>window.renderer);
 for(const [name,scale,N,H,opacity,strength,has] of cases){
 const data=atlas(scale,N,H,opacity),expected=reference(data,strength,has);
 // Construct typed array inside browser from base64; avoid multi-million JSON number payload.
 const actual=await page.evaluate(({base64,strength,has})=>window.render(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),strength,has),{base64:Buffer.from(data.buffer,data.byteOffset,data.byteLength).toString('base64'),strength,has});
 const maxError=Math.max(...['pixels','light'].flatMap(k=>actual[k].map((v,i)=>Math.abs(v-expected[k][i]))));report.cases.push({name,expected,actual,maxError});assert.equal(actual.error,0,name);assert(maxError<=2,name+' shader/reference mismatch '+maxError)}
 assert(Math.abs(report.cases[1].expected.slope)>Math.abs(report.cases[0].expected.slope)*1.5,'compressed slope must increase');const baseline=report.cases[0],compressed=report.cases[1],corrected=report.cases.at(-1);
 const delta=(a,b)=>Math.abs(a.expected.slope-b.expected.slope);
 assert(delta(corrected,baseline)<delta(compressed,baseline),'compensation reduces reference slope error');
 report.compensation={baselineSlope:baseline.expected.slope,compressedSlope:compressed.expected.slope,correctedSlope:corrected.expected.slope,baselineToCorrectedMaxByteDifference:Math.max(...['pixels','light'].flatMap(k=>baseline.actual[k].map((v,i)=>Math.abs(v-corrected.actual[k][i])))),scope:'controlled planar ramp, not real-model equivalence'};
 report.status='PASS';
 }finally{await browser.close()}})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'transfer-relief-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
