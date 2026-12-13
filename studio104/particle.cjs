// Test renderer state transitions without a GPU. gltest.sh exercises the real shaders.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'../Workshop_104.html','utf8');
const src=fs.readFileSync(__dirname+'/state.js','utf8')+html.slice(html.indexOf(' const soft96=program('),html.indexOf(' const clock93='));
const calls=[],tex=[{width:32,height:32},{width:32,height:32},{width:8,height:8}];
let broken=false;
const api={getExtension:()=>null,isEnabled:()=>true,getParameter:k=>k==='MAX_VERTEX_ATTRIBS'?0:k==='ACTIVE_TEXTURE'?4:k==='DEPTH_WRITEMASK'?false:k===0x9241?true:k==='CURRENT_PROGRAM'?'custom':3,ONE:1,ONE_MINUS_SRC_ALPHA:771,ZERO:0,BLEND:0xbe2,UNPACK_PREMULTIPLY_ALPHA_WEBGL:0x9241,
 getAttribLocation:(_,name)=>({shade:1,roll:2,uvBox:3})[name],
 getUniformLocation:(_,name)=>name,createTexture:()=>({}),texImage2D(...args){
  assert.deepEqual(calls.filter(c=>c[0]==='pixelStorei').at(-1),['pixelStorei',0x9241,true]);
  if(args.at(-1)===tex[2])throw Error('bad image')
 }
};
const gl=new Proxy(api,{get:(obj,key)=>obj[key]??(/^[A-Z]/.test(key)?key:(...args)=>{
 calls.push([key,...args]);if(broken&&key==='drawArrays')throw Error('aborted pass')
})});
const particles96=spec=>({out:spec.layers.map((_,i)=>[0,0,0,.5,1,1,1,1,i,0,0,0,1,1]),extent:1});
const env={signal:{aborted:false},gl,prog:'main',program:()=>true,onlyAttribs(){},dust91:true,cur:{G:{L:1}},cv:{height:256},particles96,
 sprite97:l=>tex[l.id],hidden99:l=>l.skip99,additive99:l=>l.add97};
vm.runInNewContext(src,env);
const layers=[{id:0,add97:true},{id:2,add97:true},{id:1,add97:false,cut99:.35},{id:0,skip99:true}];
const run=()=>env.draw96({mvp:[]},{spec96:{layers}},0,[0,0,0],[1,0,0],[0,1,0],[0,0,1],1,[1,1,1]);
const find=name=>calls.filter(c=>c[0]===name);
function check(){
 assert.deepEqual(find('blendFuncSeparate').at(-1),['blendFuncSeparate',3,3,3,3]);
 assert.deepEqual(find('activeTexture').at(-1),['activeTexture',4]);
 assert.deepEqual(find('depthMask').at(-1),['depthMask',false]);
 assert.deepEqual(find('enable').at(-1),['enable',0xbe2]);
 assert.deepEqual(find('useProgram').at(-1),['useProgram','custom']);
 assert.deepEqual(find('pixelStorei').at(-1),['pixelStorei',0x9241,true]);
}
run();check();
assert.deepEqual(find('blendFunc').map(c=>c.slice(1)),[[1,1],[1,771]]);
assert.equal(find('drawArrays').length,2);
assert.equal(find('deleteTexture').length,1);
assert.deepEqual(find('uniform1f').at(-1),['uniform1f','cut',.35]);
broken=true;assert.throws(run,/aborted pass/);check();
console.log('PASS mixed batches, failed uploads and renderer cleanup');
