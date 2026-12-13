const fs=require('node:fs'),assert=require('node:assert/strict');
const text=fs.readFileSync('tabs.js','utf8'),requireProject=assert,surfaces=new Map();
eval(text.slice(text.indexOf(' function suspendInk'),text.indexOf(' function retained()')));
let n=0;
for(let stop=1;stop<=8;stop++){
 const map=new Map(),checks=[];
 let deleted=0;
 for(const name of ['a','b']){
  const layer={name,visible:true,canvas:{name},mask:{name}};
  const original={...layer},slot={data:{...layer}},undo=[{stack:[slot]}],redo=[{stack:[slot]}];
  const proxy=new Proxy(layer,{deleteProperty(obj,key){if(++deleted===stop)throw Error('fault');return Reflect.deleteProperty(obj,key)}});
  map.set(name,{layers:[proxy],undo,redo});
  checks.push(()=>{assert.deepEqual(layer,original);for(const key of ['canvas','mask']){assert.equal(slot.data[key],original[key]);assert.equal(proxy[key],original[key])}});
 }
 assert.throws(()=>suspendInk(map),/fault/);assert.equal(deleted,stop);checks.forEach(c=>c());n++
}
console.log('PASS journal rollback',n,'interruptions, 2 surfaces, shared mask and canvas, undo/redo');
