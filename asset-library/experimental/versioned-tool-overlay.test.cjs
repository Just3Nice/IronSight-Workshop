'use strict';

const {planOverlay}=require('./versioned-tool-overlay.cjs');

function run(planOverlay){
  const a="a".repeat(64),b="b".repeat(64),c="c".repeat(64);
  const old={baseSha256:a,overlaySha256:null,version:"0.1"};
  const file={path:"ui/editor.js",bytes:7,sha256:c};
  const m={baseSha256:a,overlaySha256:b,version:"0.2",packageBytes:5,files:[file]};
  const results=[];
  const ok=(v,msg)=>{if(!v)throw Error(msg);};
  const reject=(fn,msg)=>{let thrown=false;try{fn();}catch(e){thrown=e instanceof TypeError&&e.message.includes(msg);}ok(thrown,"expected "+msg);};
  const group=(name,fn)=>{fn();results.push(name);};
  group("incremental plan and rollback record",()=>{const p=planOverlay(old,m);ok(p.action==="stage-overlay"&&p.downloadBytes===5&&p.expandedBytes===7,"plan");ok(p.nextRecord.overlaySha256===b&&p.previousRecord.overlaySha256===null,"records");ok(old.version==="0.1"&&m.files[0]===file,"input unchanged");});
  group("recorded overlay requires verification",()=>{const p=planOverlay({...old,version:"0.2",overlaySha256:b},m);ok(p.action==="verify-recorded-overlay"&&p.downloadBytes===0,"already recorded");reject(()=>planOverlay({...old,overlaySha256:b},m),"inconsistent version");});
  group("base identity",()=>reject(()=>planOverlay(old,{...m,baseSha256:c}),"base mismatch"));
  group("metadata validation",()=>{for(const bad of [null,{...m,overlaySha256:"bad"},{...m,packageBytes:0},{...m,version:""},{...m,files:[]}])reject(()=>planOverlay(old,bad),"invalid overlay");reject(()=>planOverlay({...old,baseSha256:"bad"},m),"invalid installed");});
  group("package and expanded limits",()=>{reject(()=>planOverlay(old,m,{maxPackageBytes:4}),"budget");reject(()=>planOverlay(old,m,{maxExpandedBytes:6}),"budget");reject(()=>planOverlay(old,{...m,files:[file,{...file,path:"b"}]},{maxFiles:1}),"budget");reject(()=>planOverlay(old,m,{maxFiles:0}),"invalid limits");ok(planOverlay(old,m,{maxPackageBytes:5,maxExpandedBytes:7,maxFiles:1}).expandedBytes===7,"inclusive limit");});
  group("file metadata",()=>{for(const f of [{...file,bytes:-1},{...file,bytes:1.5},{...file,sha256:"z".repeat(64)}])reject(()=>planOverlay(old,{...m,files:[f]}),"invalid file");});
  group("portable path rejection",()=>{for(const path of ["../x","/x","C:/x","a\\b","a//b","a/./b","a/../b","a/nul.txt","a/com1","a/b.","a/%2e","a/ b",".git/config"])reject(()=>planOverlay(old,{...m,files:[{...file,path}]}),"unsafe portable path");});
  group("case-insensitive duplicates and file-directory collisions",()=>{reject(()=>planOverlay(old,{...m,files:[file,{...file,path:"UI/EDITOR.JS"}]}),"collision");for(const paths of [["a","a/b"],["A/b","a"]])reject(()=>planOverlay(old,{...m,files:paths.map(path=>({...file,path}))}),"collision");});
  group("deterministic order and immutable output",()=>{const p=planOverlay(old,{...m,files:[{...file,path:"z"},file]});ok(p.files[0].path===file.path&&Object.isFrozen(p)&&Object.isFrozen(p.files)&&Object.isFrozen(p.files[0])&&Object.isFrozen(p.nextRecord),"immutable sorted");});
  return results;
}

if(require.main===module)console.log(JSON.stringify(run(planOverlay),null,2));
module.exports={run:()=>run(planOverlay)};
