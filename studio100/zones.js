// Only a modified model needs another full copy of its geometry in a project.
// The active model stays in design.zones for older Workshop readers.
const fillPreference100='workshop.firstFill.v1';
function initialFill100(){
 try{const f=localStorage.getItem(fillPreference100);if(f==='plain'||f==='a')return f}catch{}
 return 'plain'
}
let firstFill100=initialFill100();
const own100=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
function put100(o,k,v){Object.defineProperty(o,k,{value:v,writable:true,configurable:true,enumerable:true})}
function freshZones100(fill){
 return [0,1,2,3].map(i=>({...zoneDefault(i),f:fill,s:100}))
}
function validZones100(zs){
 return Array.isArray(zs)&&zs.length===4&&zs.every(z=>z&&FILLS.some(([f])=>f===z.f)&&
  /^#[0-9a-f]{6}$/i.test(z.c)&&/^#[0-9a-f]{6}$/i.test(z.tc)&&
  ['s','x','y','r','gl','me','ts','w','sc'].every(k=>Number.isFinite(z[k]))&&z.s>0)
}
function visit100(i){
 const target=WS.guns[i],current=WS.guns[state.gun];
 if(!target||restoringProject)return;
 const book=design.moduleZones??={},visits=design.visits100??={};
 if(current&&current!==target){
  const old=own100(visits,current.name)||{};
  const base=old.fill||firstFill100;
  put100(visits,current.name,{fill:base,zone:state.zone});
  if(JSON.stringify(design.zones)!==JSON.stringify(freshZones100(base)))put100(book,current.name,clone(design.zones));
  else delete book[current.name];
  const visit=own100(visits,target.name);
  let zs=own100(book,target.name);
  if(!target.module70&&!zs&&!visit&&current.module70&&validZones100(book.base)){
   zs=book.base;delete book.base
  }
  design.zones=validZones100(zs)?clone(zs):freshZones100(visit?.fill||firstFill100);
  state.zone=visit?.zone??0;
  delete book[target.name]
 }
 if(!own100(visits,target.name))put100(visits,target.name,{fill:firstFill100,zone:state.zone});
 const last=design.last100??={};
 if(target.variantOf)put100(last,target.variantOf,target.name);
 else delete last[target.name]
}
function selectBase100(i){
 const name=WS.guns[i]?.name,variant=own100(design.last100,name);
 const index=variant?WS.guns.findIndex(m=>m.variantOf===name&&m.name===variant&&
  (!m.lazy||!localCatalog||files94.has(m.id)||importedModels.has(m.id))):-1;
 return selectGun(index>=0?index:i)
}
function validBook100(d){
 if(!['moduleZones','last100','visits100'].every(k=>d[k]===undefined||
  d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])))return false;
 return Object.values(d.moduleZones||{}).every(validZones100)&&
  Object.values(d.visits100||{}).every(v=>v&&['a','plain'].includes(v.fill)&&Number.isInteger(v.zone)&&v.zone>=0&&v.zone<=3)&&
  Object.values(d.last100||{}).every(s=>typeof s==='string')
}
function fillZones100(f,one=false){
 const targets=one?[design.zones[state.zone]]:design.zones;
 if(!targets.some(z=>z.f!==f)||!FILLS.some(([key])=>key===f))return;
 pushUndo(snapDesign());
 for(const z of targets)z.f=f;
 designChanged();requestBake(true)
}
