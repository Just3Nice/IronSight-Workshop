'use strict';
// Mock DOM and delayed renderer; no actual WebGL or game assets.
const fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../asset-library/asset-library.js'),'utf8');
const oldSource=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
(async()=>{
const tick=async()=>{for(let i=0;i<50;i++)await Promise.resolve()};
function setup(source){
 const observed=[],captures=[],selects=[],pending=[],roots=[];
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.value="";this.open=false;this.disabled=false;this.parent=null;}
  append(...c){for(const x of c){x.parent=this;this.children.push(x);if(this.tag==="select"&&this.children.length===1)this.value=x.value}}
  get parentElement(){return this.parent;}
  insertAdjacentElement(_,x){this.parent.append(x)}
  get isConnected(){return roots.includes(this)||!!this.parent?.isConnected}
  replaceChildren(...c){for(const x of this.children)x.parent=null;this.children=[];this.append(...c)}
  addEventListener(n,f){(this.events[n]??=[]).push(f)}
  emit(n,e={}){for(const f of this.events[n]||[])f(e)}
  setAttribute(){} focus(){}
  match(s){return s.startsWith("#")?this.id===s.slice(1):s.startsWith(".")?(this.className||"").split(" ").includes(s.slice(1)):this.tag===s}
  querySelectorAll(s){return this.children.flatMap(x=>[...(x.match(s)?[x]:[]),...x.querySelectorAll(s)])}
  querySelector(s){return this.querySelectorAll(s)[0]||null}
  showModal(){this.open=true}
  close(){this.open=false;this.emit("close")}
 }
 const doc={head:new E("head"),body:new E("body"),createElement:t=>new E(t),querySelector(s){return this.body.querySelector(s)}};
 roots.push(doc.head,doc.body);
 const gunFind=new E("input");gunFind.id="gunFind";doc.body.append(gunFind);
 const menu=new E("div");menu.id="gunMenu";doc.body.append(menu);
 class IO{constructor(cb){this.cb=cb;observed.push(this);this.frames=new Set()}observe(x){this.frames.add(x)}unobserve(x){this.frames.delete(x)}disconnect(){this.frames.clear()}fire(){this.cb([...this.frames].map(target=>({target,isIntersecting:true})))}}
 const win={};const guns=["a","b","c"].map(id=>({id,name:id,cat:"test"}));
 new Function("window","document","IntersectionObserver","fetch","location","requestAnimationFrame",source)(win,doc,IO,async url=>({ok:true,json:async()=>url.includes("manifest")?{assets:[]}:{guns,variants:[]}}),{protocol:"http:"},()=>{});
 win.installIronSightAssetLibrary92({WS:{guns:[]},fillGunMenu(){},syncGunMenu(){},getCurrentGunIndex(){return 0},captureAssetPreview(id){captures.push(id);return new Promise((resolve,reject)=>pending.push({resolve:()=>resolve("data:image/jpeg;base64,abc"),reject:()=>reject(Error("mock capture failure"))}))},selectGunById:async id=>{selects.push(id);return true}});
 return {doc,captures,selects,pending,io:observed[0],open:doc.querySelector("#assetLibraryOpen92"),dialog:doc.querySelector("#assetLibraryDialog92")};
}
const assert=(b,m)=>{if(!b)throw Error(m)};
const results=[];
for(const action of ["close-button","escape","load","filter","rejected-capture","reopen"]){
 const t=setup(source);t.open.onclick();await tick();t.io.fire();await tick();assert(t.captures.join()==="a",action+" start: "+t.captures);
 if(["close-button","rejected-capture","reopen"].includes(action))t.dialog.querySelector(".alHead").querySelector("button").onclick();
 if(action==="escape"){let stopped=false;t.dialog.emit("cancel",{preventDefault(){stopped=true}});assert(stopped,"prevent escape");}
 if(action==="load"){const buttons=t.dialog.querySelectorAll(".alLoad");buttons[2].onclick();buttons[1].onclick();}
 if(action==="filter"){const search=t.dialog.querySelector("input");search.value="c";search.oninput();t.io.fire();}
 await tick();assert(t.dialog.open,action+" modal before active finishes");assert(t.captures.length===1,action+" no concurrency");
 const job=t.pending.shift();if(action==="rejected-capture")job.reject();else job.resolve();await tick();
 if(action==="filter"){assert(t.captures.join()==="a,c","filter stale b suppressed: "+t.captures);t.pending.shift().resolve();await tick();assert(t.dialog.open,"filter stays open");}
 else {assert(t.captures.length===1,action+" no stale capture");assert(!t.dialog.open,action+" closes after restoration");if(action==="load")assert(t.selects.join()==="c","select intended model once");}
 if(action==="reopen"){t.open.onclick();await tick();t.io.fire();await tick();assert(t.captures.join()==="a,a","cancelled preview retried on reopen");t.dialog.querySelector(".alHead").querySelector("button").onclick();t.pending.shift().resolve();await tick();assert(!t.dialog.open,"reopen closes");}
 results.push({action,status:"PASS"});
}
if(oldSource){
 const old=setup(oldSource);old.open.onclick();await tick();old.io.fire();await tick();old.dialog.querySelector(".alHead").querySelector("button").onclick();assert(!old.dialog.open,"old closes immediately");old.pending.shift().resolve();await tick();assert(old.captures.length===2,"old queued preview reproduced");
}
return results;
})().then(results=>console.log(JSON.stringify(results,null,2))).catch(e=>{console.error(e);process.exitCode=1});
