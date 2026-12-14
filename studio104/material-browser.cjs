'use strict';
function exercise(){
 const A=WorkshopMaterials104,cv=document.createElement('canvas');cv.width=cv.height=96;document.body.append(cv);const gl=cv.getContext('webgl',{antialias:false,alpha:true,preserveDrawingBuffer:true}),engine=createMaterialPreview104(gl),checks=[];
 const ok=(v,m)=>{if(!v)throw Error(m);checks.push(m)},d=A.defaults(),p=d.projection,map={id:'checker',width:2,height:2,data:new Uint8Array([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255])};
 const mesh=(n=[0,0,1],z=.25)=>new Float32Array([-.95,-.95,z,...n,.25,.25,.95,-.95,z,...n,.25,.25,.95,.95,z,...n,.25,.25,-.95,-.95,z,...n,.25,.25,.95,.95,z,...n,.25,.25,-.95,.95,z,...n,.25,.25]);
 const draw=(m,verts=mesh(),tex=null,lighting={})=>{engine.draw(verts,m,tex,null,lighting);const data=new Uint8Array(96*96*4);gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError())throw Error('readPixels');return data};
 const at=(d,x,y)=>Array.from(d.slice((y*96+x)*4,(y*96+x)*4+4)),dist=(a,b)=>a.slice(0,3).reduce((s,x,i)=>s+Math.abs(x-b[i]),0),same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=1),colors=d=>{const s=new Set();for(let i=0;i<d.length;i+=4)if(d[i+3])s.add(d.slice(i,i+3).join(','));return s.size};
 try{
 const uv=draw({...d,baseColorMap:'checker'},mesh(),map);ok(colors(uv)===1,'UV constant color');ok(at(uv,48,48)[3]===255,'visible pixels');
 const planar={...d,baseColorMap:'checker',projection:{...p,mode:'planar'}},tri={...planar,projection:{...p,mode:'triplanar'}},z=draw(planar,mesh(),map);ok(colors(z)>=4,'planar Z four colors');
 const x=draw({...planar,projection:{...planar.projection,axis:'x'}},mesh(),map);ok(colors(x)>=2,'planar X two colors');ok(!same(z,x),'axis changes pixels');
 for(const [axis,normal] of [['x',[1,0,0]],['y',[0,1,0]],['z',[0,0,1]]])ok(same(draw({...planar,projection:{...planar.projection,axis}},mesh(normal),map),draw(tri,mesh(normal),map)),'triplanar '+axis+' parity');
 const mixed=[.70710678,0,.70710678];ok(!same(draw(tri,mesh(mixed),map),draw(planar,mesh(mixed),map)),'mixed normals blend');
 ok(!same(draw({...planar,projection:{...p,mode:'planar',offset:[.5,0]}},mesh(),map),z),'projection offset');
 const base={...d,baseColor:[.35,.2,.1],roughness:.6},dielectric=draw(base),metal=draw({...base,metallic:1});ok(dist(at(dielectric,48,48),at(metal,48,48))>10,'metallic changes pixels');
 const smooth=draw({...base,roughness:.2},mesh(),null,{light:[.15,0,1]}),rough=draw({...base,roughness:.9},mesh(),null,{light:[.15,0,1]});ok(dist(at(smooth,48,48),at(rough,48,48))>3,'roughness changes pixels');
 ok(dist(at(draw({...base,ao:0}),48,48),at(dielectric,48,48))>2,'AO changes pixels');ok(at(draw({...base,emissive:[1,0,0],emissiveStrength:.5}),48,48)[0]>at(dielectric,48,48)[0],'emissive changes pixels');
 let unsupported=false;try{draw({...base,clearcoat:1})}catch(e){unsupported=e.message.includes('unsupported preview')}ok(unsupported,'unsupported rejected');
 let missing=false;try{draw({...d,baseColorMap:'missing'},mesh(),map)}catch(e){missing=e.message.includes('missing texture')}ok(missing,'missing texture rejected');
 engine.dispose();engine.dispose();let released=false;try{draw(d)}catch{released=true}ok(released,'dispose');return {checks,pixels:{dielectric:at(dielectric,48,48),metal:at(metal,48,48),smooth:at(smooth,48,48),rough:at(rough,48,48)},gl:gl.getParameter(gl.VERSION)}
 }finally{engine.dispose()}
}
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const channel=process.env.WORKSHOP_BROWSER||'chrome',result={schema:1,sha:process.env.GITHUB_SHA||null,channel,environment:'headless SwiftShader WebGL1, synthetic triangles',status:'FAIL',checks:[]};
(async()=>{assert(['chrome','msedge'].includes(channel));const browser=await chromium.launch({channel,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{result.browserVersion=browser.version();const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent('<!doctype html><body></body>');for(const file of ['material-schema.cjs','material-preview.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,file),'utf8')});Object.assign(result,await page.evaluate(exercise));assert.equal(result.checks.length,17);assert.deepEqual(errors,[]);result.status='PASS'}finally{await browser.close()}})().catch(e=>{result.error=String(e.stack||e);console.error(e);process.exitCode=1}).finally(()=>{fs.writeFileSync(path.join(__dirname,'material-projection-'+channel+'.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))});
