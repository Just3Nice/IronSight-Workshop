// Deterministic reachability audit; estimated RGBA bytes only, not process RSS.
const fs=require('node:fs'),assert=require('node:assert/strict');
class HTMLCanvasElement{constructor(n){this.width=this.height=n}}
class HTMLImageElement{}
class ImageData extends HTMLCanvasElement{}
const txt=fs.readFileSync(__dirname+'/tabs.js','utf8');
const docs=[],current={},surfaces=new Map(),requireProject=assert;
eval(txt.slice(txt.indexOf(' function suspendInk'),txt.indexOf(' function snap()')));
for(const size of [2048,4096])for(const count of [3,5,10]){
 docs.length=0;
 const levels=count===3?1:3,models=count===5?3:1;
 for(let i=1;i<count;i++){
  const ink=new Map();
  for(let m=0;m<models;m++){
   const layers=Array.from({length:levels},()=>({canvas:new HTMLCanvasElement(size),mask:new HTMLCanvasElement(size),mat:{maps:count===10?Array.from({length:5},()=>new HTMLCanvasElement(1024)):[]}}));
   ink.set(m,{layers,base:new HTMLCanvasElement(size),undo:Array.from({length:30},()=>({layer:layers[0],img:new ImageData(32)})),redo:[]})
  }
  docs.push({ink})
 }
 const before=retained();
 for(const d of docs)d.ink=suspendInk(d.ink);
 const after=retained();
 assert.equal(after.bytes,(count-1)*models*30*32*32*4);
 for(const d of docs){
  for(const [id,h] of d.ink)surfaces.set(id,{layers:h.refs.map(()=>({canvas:new HTMLCanvasElement(size)}))});
  resumeInk(d.ink);
  for(const s of surfaces.values())assert.equal(s.undo[0].layer,s.layers[0]);
  surfaces.clear()
 }
 console.log({size,count,models,levels,before,after})
}
