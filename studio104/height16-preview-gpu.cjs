'use strict';
// Experimental separate Height16 sampler + controlled lighting, not production shader.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const {packHeight16,sampleHeight16,glsl}=require('./height16-preview.cjs');
const channel=process.env.WORKSHOP_BROWSER||'chrome',report={browser:channel,sha:process.env.GITHUB_SHA||null,status:'FAIL',cases:[]};
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const light=norm([-.45,.75,.55]);
function expected(t,u,v,scale){
 const s=sampleHeight16(t,u,v),q=Math.round(s.height*65535),clamp=x=>Math.max(0,Math.min(1,x));
 const taps=[sampleHeight16(t,clamp(u-1/t.width),v),sampleHeight16(t,clamp(u+1/t.width),v),sampleHeight16(t,u,clamp(v-1/t.height)),sampleHeight16(t,u,clamp(v+1/t.height))];
 const covered=s.coverage>=.999999&&taps.every(x=>x.coverage>=.999999);
 const n=norm(covered?[-scale*(taps[1].height-taps[0].height),-scale*(taps[3].height-taps[2].height),1]:[0,0,1]);
 return {sample:[q>>>8,q&255,Math.round(s.coverage*255),255],normal:[...n.map(x=>Math.round((x*.5+.5)*255)),255],light:[Math.round(Math.max(0,dot(n,light))*255),covered?255:0,0,255]};
}
(async()=>{const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
 const page=await browser.newPage();await page.setContent('<canvas id="gl" width="1" height="1"></canvas>');
 report.precision=await page.evaluate(glsl=>{
  const gl=document.getElementById('gl').getContext('webgl',{antialias:false,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL unavailable');
  const high=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);if(!high||high.precision<16)throw Error('insufficient fragment highp precision');
  const compile=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(p,compile(gl.FRAGMENT_SHADER,'precision highp float;uniform vec2 uv;uniform float mode,scale;\n'+glsl+`
void main(){
 vec2 s=height16Sample(uv);
 if(mode<.5){float q=floor(s.x*65535.+.5);gl_FragColor=vec4(floor(q/256.)/255.,mod(q,256.)/255.,s.y,1.);return;}
 vec2 dx=vec2(1./uHeight16Size.x,0.),dy=vec2(0.,1./uHeight16Size.y);
 vec2 l=height16Sample(uv-dx),r=height16Sample(uv+dx),t=height16Sample(uv-dy),b=height16Sample(uv+dy);
 bool covered=min(min(min(l.y,r.y),min(t.y,b.y)),s.y)>=.999999;
 vec3 n=normalize(covered?vec3(-scale*(r.x-l.x),-scale*(b.x-t.x),1.):vec3(0.,0.,1.));
 gl_FragColor=mode<1.5?vec4(n*.5+.5,1.):vec4(max(0.,dot(n,normalize(vec3(-.45,.75,.55)))),covered?1.:0.,0.,1.);
}`));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);gl.disable(gl.DITHER);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.uniform1i(gl.getUniformLocation(p,'uHeight16'),0);gl.viewport(0,0,1,1);
  window.renderHeight16=({width,height,data,u,v,scale})=>{
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,Uint8Array.from(data));gl.uniform2f(gl.getUniformLocation(p,'uHeight16Size'),width,height);gl.uniform2f(gl.getUniformLocation(p,'uv'),u,v);gl.uniform1f(gl.getUniformLocation(p,'scale'),scale);
   const read=m=>{gl.uniform1f(gl.getUniformLocation(p,'mode'),m);gl.drawArrays(gl.TRIANGLES,0,3);const a=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return Array.from(a)};
   return {sample:read(0),normal:read(1),light:read(2),error:gl.getError()};
  };
  return {bits:high.precision,range:[high.rangeMin,high.rangeMax],renderer:gl.getParameter(gl.RENDERER)};
 },glsl);
 const ramp=packHeight16(8,8,Float64Array.from({length:64},(_,i)=>.5+.0003*(i%8+Math.floor(i/8)-7)),new Uint8Array(64).fill(1));
 const carry=packHeight16(2,2,Float64Array.from([255,256,511,512],x=>x/65535),Uint8Array.of(1,1,1,1));
 const hole=packHeight16(2,2,Float64Array.from([.5,.9,.9,.9]),Uint8Array.of(1,0,0,0));
 for(const [name,t,u,v,scale] of [['carry',carry,.5,.5,128],['clamped',carry,0,0,128],['partial coverage',hole,.5,.5,128],['hole',hole,1,1,128],['sub-byte relief',ramp,.5,.5,256],['flat strength',ramp,.5,.5,0]]){
  const want=expected(t,u,v,scale),actual=await page.evaluate(args=>window.renderHeight16(args),{width:t.width,height:t.height,data:Array.from(t.data),u,v,scale});
  const code=a=>a[0]*256+a[1],codeError=Math.abs(code(want.sample)-code(actual.sample)),maxError=Math.max(...['normal','light'].flatMap(k=>actual[k].map((v,i)=>Math.abs(v-want[k][i]))));
  report.cases.push({name,expected:want,actual,codeError,maxError});assert.equal(actual.error,0,name);assert(codeError<=1&&Math.abs(actual.sample[2]-want.sample[2])<=1&&maxError<=2,name+' shader/reference mismatch');
 }
 const relief=report.cases.find(x=>x.name==='sub-byte relief'),flat=report.cases.find(x=>x.name==='flat strength');
 assert(Math.abs(relief.actual.normal[0]-flat.actual.normal[0])>=5,'sub-byte gradient affects normal');report.status='PASS';
 }finally{await browser.close()}})().catch(e=>{report.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'height16-preview-gpu-'+channel+'.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))});
