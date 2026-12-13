// Only the active model owns live 1024px editing canvases. Inactive patterns
// hold PNG strings (cached by revision) and detached, editable metadata.
const bank101=new Map();
let seed101=null,patternUI101=()=>{};
function finishGenerator101(){
 for(const s of stacks)for(const l of s.layers)if(genTimers.has(l.id)){
  clearGenTimer(l);generate(l,true)
 }
}
function storeLayer101(layer){
 const {label101,origin,from,recipe,tune,tint,gen,genRot,edits,solid,op,bm,vis,mask}=layer;
 return {...clone({label101,origin,from,recipe,tune,tint,gen,genRot,edits,solid,op,bm,vis,mask}),
  pixels:projectPNG(layer.src,layer.srcRev),
  up:{edge:layer.up.edge,rep:layer.up.rep,image:projectPNG(layer.up.img)}}
}
function snapshot101(){
 finishGenerator101();
 return {patterns:stacks.map(s=>({selected:s.sel,layers:s.layers.map(storeLayer101)})),blend:{...design.blend}}
}
function equal101(a,b){
 if(!a||!b||a.blend.o!==b.blend.o||a.blend.m!==b.blend.m)return false;
 return a.patterns.every((s,k)=>{
  const t=b.patterns[k];
  return s.selected===t.selected&&s.layers.length===t.layers.length&&s.layers.every((x,i)=>{
   const y=t.layers[i],{pixels,up,...settings}=x,{pixels:other,up:upload,...rest}=y;
   return pixels===other&&up.image===upload.image&&up.edge===upload.edge&&up.rep===upload.rep&&JSON.stringify(settings)===JSON.stringify(rest)
  })
 })
}
function copySource101(name){
 if(seed101)bank101.set(name,snapshot101())
}
function replaceStacks101(prepared){
 for(const stack of stacks){
  const next=prepared[stack.k];if(!next)continue;
  for(const old of stack.layers){old.tok++;clearGenTimer(old)}
  stack.tok++;
  Object.assign(stack,next,{sig:null,mainKey:'',mainCols:[]});stack.pre.idx=-1;
 }
 abDirty=true;cached93=-1
}
function validateSet101(set){
 requireProject(set&&Array.isArray(set.patterns)&&set.patterns.length===2&&MODES.some(([m])=>m===set.blend?.m)&&isInt(set.blend.o,0,100));
 for(const pattern of set.patterns){
  requireProject(Array.isArray(pattern?.layers)&&pattern.layers.length>=1&&pattern.layers.length<=MAX_LAYERS&&isInt(pattern.selected,0,pattern.layers.length-1));
  const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
  for(const s of pattern.layers){
   requireProject(s&&(s.label101==null||typeof s.label101==="string"&&s.label101.length<=48)&&LMODES.some(([m])=>m===s.bm)&&Array.isArray(s.edits)&&s.tune&&s.gen&&s.tint&&
    ['none','paint','color'].includes(s.mask?.kind)&&isInt(s.up?.rep,1,4)&&isInt(s.op,0,100)&&color(s.tint.c)&&
    Array.isArray(s.gen.c)&&s.gen.c.every(color)&&Array.isArray(s.mask.cols)&&s.mask.cols.every(color)&&
    Array.isArray(s.mask.strokes)&&s.mask.strokes.every(stroke=>parseMask([2,0,[stroke]],Infinity))&&
    exportImage(s.pixels)&&(!s.up.image||exportImage(s.up.image))&&(s.origin!=='upload'||s.up.image))
  }
 }
}
async function prepareStacks101(set,only=-1){
 validateSet101(set);
 const prepared=[];
 for(const [k,pattern] of set.patterns.entries()){
  if(only!==-1&&k!==only)continue;
  const layers=[];
  for(const source of pattern.layers){
   const layer=newLayer(k),{pixels,up,...options}=source;
   for(const key of ['label101','origin','from','recipe','tune','tint','gen','genRot','edits','solid','op','bm','vis','mask'])layer[key]=clone(options[key]);
   layer.sctx.drawImage(await decodeProjectImage(pixels,N),0,0);
   projectImages.set(layer.src,{revision:layer.srcRev,png:pixels});
   layer.up={edge:up.edge,rep:up.rep,img:up.image?await decodeProjectImage(up.image):null};
   if(layer.up.img)projectImages.set(layer.up.img,{revision:0,png:up.image});
   layers.push(layer)
  }
  prepared[k]={layers,sel:pattern.selected}
 }
 return prepared
}
// Project v6 uses one image table across all patterns, including uploads.
// Settings stay independent even if the pixel content is identical.
function mapImages101(set,visit){
 requireProject(Array.isArray(set?.patterns)&&set.patterns.length===2);
 return {blend:set.blend,patterns:set.patterns.map(s=>{
  requireProject(Array.isArray(s?.layers)&&s.layers.length>=1&&s.layers.length<=MAX_LAYERS);
  return {selected:s.selected,layers:s.layers.map(l=>{
   requireProject(l&&l.up);
   return {...l,pixels:visit(l.pixels),up:{...l.up,image:l.up.image==null?null:visit(l.up.image)}}
  })}
 })}
}
function pack101(current){
 const pool=[],ids=new Map();
 function add(png){
  if(!ids.has(png)){ids.set(png,pool.length);pool.push(png)}
  return ids.get(png)
 }
 const pack=set=>mapImages101(set,add);
 const patterns=pack(current).patterns;
 const seed=equal101(current,seed101)?null:pack(seed101);
 const entries=Array.from(bank101,([name,set])=>[name,pack(set)]);
 return {patterns,patternBank101:{pool,seed,entries}}
}
async function readBank101(data,byName){
 const saved=data.version===6?data.patternBank101:null;
 if(data.version===6)requireProject(saved&&Array.isArray(saved.entries)&&saved.entries.length<byName.size&&Array.isArray(saved.pool));
 function unpack(set){
  const raw=saved?mapImages101(set,i=>{
   requireProject(isInt(i,0,saved.pool.length-1));return saved.pool[i]
  }):set;
  validateSet101(raw);return raw
 }
 const active=unpack({patterns:data.patterns,blend:data.design.blend});
 const seed=saved?.seed!=null?unpack(saved.seed):active,book=new Map();
 for(const entry of saved?.entries||[]){
  requireProject(Array.isArray(entry)&&entry.length===2&&typeof entry[0]==='string'&&byName.has(entry[0])&&entry[0]!==data.active&&!book.has(entry[0]));
  book.set(entry[0],unpack(entry[1]))
 }
 const prepared=await prepareStacks101(active);
 const checked=new Set(active.patterns.flatMap(s=>s.layers.map(l=>l.pixels)));
 for(const set of [seed,...book.values()])for(const stack of set.patterns)for(const layer of stack.layers){
  if(!checked.has(layer.pixels)){await decodeProjectImage(layer.pixels,N);checked.add(layer.pixels)}
  if(layer.up.image&&!checked.has(layer.up.image)){
   const loaded=await decodeProjectImage(layer.up.image);
   if(loaded.naturalWidth===N&&loaded.naturalHeight===N)checked.add(layer.up.image)
  }
 }
 return {seed,book,prepared}
}
function installBank101({seed,book}){
 bank101.clear();for(const [name,set] of book)bank101.set(name,set);
 seed101={patterns:seed.patterns,blend:{...seed.blend}}
}
async function nextPatterns101(i,ticket){
 const name=WS.guns[i].name;
 const target=bank101.get(name)||seed101;
 let live=snapshot101(),prepared;
 if(!equal101(live,target)){
  prepared=await prepareStacks101(target);
  if(ticket!==gunWant)return null;
  live=snapshot101()
 }
 return {name,live,target,prepared}
}
function switchPatterns101(change){
 const {name,live,target,prepared}=change;
 if(!equal101(live,seed101))bank101.set(gunName(),live);
 else bank101.delete(gunName());
 bank101.delete(name);
 if(prepared)replaceStacks101(prepared);
 else for(const s of stacks){s.tok++;for(const l of s.layers)l.tok++}
 design.blend={...target.blend};abDirty=true
}
function transfer101(){
 const box=document.createElement('details');box.id='transfer101';box.translate=false;
 box.innerHTML='<summary data-w100="take"></summary><div><select></select><button class="btn small"></button><button class="btn small" data-w100="both"></button></div><p data-w100="undoCopy"></p><output role="status"></output>';
 $('#assign100').after(box);
 const menu=box.querySelector('select'),[single,both]=box.querySelectorAll('button'),output=box.querySelector('output');
 let previous='',busy=false,memo=null;
 patternUI101=()=>{
  const current=gunName();if(previous!==current){previous=current;output.textContent=''}
  const key=menu.value;labels100(box);
  const keys=JSON.stringify([lang60,...bank101.keys()]);
  if(memo!==keys){memo=keys;menu.replaceChildren(new Option(t100('initial'),''),...Array.from(bank101.keys(),n=>new Option(n,n)));
  if(key&&bank101.has(key))menu.value=key}
  menu.ariaLabel=t100('take');single.textContent=t100('copyPattern')+' '+patLetter(act)
 };
 async function copy(only){
  if(busy||!projectEnabled||undoBusy||!seed101)return;
  const set=menu.value?bank101.get(menu.value):seed101;if(!set)return;
  const i=state.gun,ticket=gunWant,rev=projectRevision;busy=true;
  single.disabled=both.disabled=true;output.textContent='…';
  try{
   const ready=await prepareStacks101(set,only);
   if(ticket!==gunWant||i!==state.gun||rev!==projectRevision||undoBusy||!projectEnabled){output.textContent=t100('cancelled');return}
   if(only===-1){pushUndo(snapStack(0),snapStack(1),snapDesign());design.blend={...set.blend}}
   else pushUndo(snapStack(only));
   replaceStacks101(ready);syncLayerUI();setTab(tabFor(LA()),true);designChanged();changed();output.textContent=t100('copied')
  }catch{output.textContent=t100('unreadable')}
  finally{busy=single.disabled=both.disabled=false}
 }
 single.onclick=()=>copy(act);both.onclick=()=>copy(-1);menu.onchange=()=>output.textContent='';
 $('#language60').addEventListener('change',patternUI101);patternUI101()
}
