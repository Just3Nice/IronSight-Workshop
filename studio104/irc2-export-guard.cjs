'use strict';
// Conservative guard for the existing v3 recipe codec; no new IRC2 format.
// Compare active compositing state rather than merely accepting a parsed recipe.
// Inactive mask caches and zero-strength tint are not visual/export guarantees.
function irc2Semantic104(stacks,design,parsed){
 const errors=[];
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const color=c=>typeof c==='string'?c.toLowerCase():c;
 const fields=(o,keys)=>keys.map(k=>o?.[k]);
 const mask=m=>{
  if(!m)return null;
  if(m.kind==='none')return ['none'];
  if(m.kind==='color')return ['color',m.inv,m.cols.map(color),m.tol,m.soft];
  if(m.kind==='paint')return ['paint',m.inv,m.strokes];
  return ['unsupported',m.kind];
 };
 const zone=z=>[...fields(z,['f','s','r','x','y','gl','me','ts','w','sc']),color(z?.c),color(z?.tc)];
 if(!eq(fields(design.blend,['o','m']),fields(parsed.blend,['o','m'])))errors.push('Pattern blend would change');
 if(!Array.isArray(parsed.zones)||!eq(design.zones.map(zone),parsed.zones.map(zone)))errors.push('Zone material settings would change');
 for(let k=0;k<stacks.length;k++){
  const live=stacks[k].layers,back=k===0?parsed.a:parsed.b;
  if(!Array.isArray(back)||live.length!==back.length){errors.push('Pattern '+(k+1)+' layer count would change');continue;}
  for(let i=0;i<live.length;i++){
   const a=live[i],b=back[i],prefix='Pattern '+(k+1)+' layer '+(i+1)+': ';
   if(!eq(fields(a,['op','bm','vis']),fields(b,['op','bm','vis'])))errors.push(prefix+'compositing would change');
   if(!eq(mask(a.mask),mask(b.mask)))errors.push(prefix+'active mask would change');
   if(!eq(fields(a.tune,['h','s','b','c']),fields(b.t,['h','s','b','c'])))errors.push(prefix+'tone would change');
   const tint=t=>[t?.s,t?.s?color(t.c):null];
   if(!eq(tint(a.tint),tint(b.ti)))errors.push(prefix+'active tint would change');
   const edits=es=>es.map(e=>[e.x,e.y,e.m,color(e.c),e.t]);
   if(!eq(edits(a.edits),edits(b.e)))errors.push(prefix+'edits would change');
  }
 }
 return errors;
}
function irc2Audit104({stacks,design,surfaces,bank,model,canZip,points,pointLimit,layerLimit,recipeObject,parseDesign,finish}){
 const blockers=[];
 const add=(s)=>blockers.push(s);
 if(!canZip)add('Compression unavailable');
 if(surfaces.size)add('Paint surfaces / raster layers / PBR maps ('+surfaces.size+' model(s))');
 if(bank.size)add('Per-model pattern bank');
 if(model?.module70||model?.variantOf)add('Custom model / variant');
 for(const k of Object.keys(design)){
  if(['zones','over','stickers','blend','visits100','last100'].includes(k))continue;
  const v=design[k];if(v!=null&&(typeof v!=='object'||Object.keys(v).length))add('Project-only design: '+k);
 }
 if(finish)add('Project submission metadata');
 for(let k=0;k<stacks.length;k++){
  const layers=stacks[k].layers;
  if(!layers.length||layers.length>layerLimit)add('Pattern '+(k+1)+' layer count');
  for(let i=0;i<layers.length;i++){
   const l=layers[i],prefix='Pattern '+(k+1)+' layer '+(i+1)+': ';
   if(!l.recipe)add(prefix+'raster/no recipe');
   if(l.label101)add(prefix+'custom layer name');
  }
 }
 if(points>pointLimit)add('Paint mask point limit');
 const stickerKeys=new Set(['g','t','x','p','tri','u','v','s','r','c']);
 for(const s of design.stickers){
  if(s.t==='picture')add('Picture sticker');
  else if(Object.keys(s).some(k=>!stickerKeys.has(k)&&s[k]!==undefined))add('Project-only sticker properties');
  if(Math.round(s.u*1e4)/1e4!==s.u||Math.round(s.v*1e4)/1e4!==s.v)add('Sticker UV precision');
 }
 let json=null;
 if(!blockers.length){
  try{
   const o=recipeObject();
   if(!o)throw Error('no recipe');
   json=JSON.stringify(o);
   if(new TextEncoder().encode(json).length>400000)add('IRC2 decoded size limit (400000 bytes)');
   const p=parseDesign(o);
   if(!p||p.ver!==3)add('Native IRC2 parser rejected recipe');
   else {
    blockers.push(...irc2Semantic104(stacks,design,p));
    // parseDesign silently skips unknown/lazy guns, invalid/default overrides, excess stickers.
    const ov={};for(const [g,entries] of Object.entries(o.o||{}))ov[g]=Object.fromEntries(entries);
    const normalize=v=>JSON.stringify(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([g,m])=>[g,Object.entries(m).sort(([a],[b])=>Number(a)-Number(b))]));
    if(normalize(ov)!==normalize(p.over))add('Model part overrides would be dropped');
    if((o.k||[]).length!==p.stickers.length)add('Model stickers would be dropped');
    else if(design.stickers.some((s,i)=>{const t=p.stickers[i];return [...stickerKeys].some(k=>s[k]!==t[k]);}))add('Sticker fields would change');
   }
  }catch{add('Native recipe validation failed')}
 }
 return {candidate:!blockers.length,blockers,json: blockers.length?null:json};
}
async function irc2EncodeChecked104(audit,compress){
 const a=audit();if(!a.candidate)return {code:'',blockers:a.blockers};
 const encoded=await compress(a.json);
 if(!/^[A-Za-z0-9_-]{4,40000}$/.test(encoded))return {code:'',blockers:['IRC2 encoded size / alphabet limit']};
 const b=audit();
 if(!b.candidate||b.json!==a.json)return {code:'',blockers:[...b.blockers,'Design changed during export; retry']};
 return {code:'IRC2-'+encoded,blockers:[]};
}
if(typeof module==='object'&&module.exports)module.exports={irc2Audit104,irc2EncodeChecked104};
