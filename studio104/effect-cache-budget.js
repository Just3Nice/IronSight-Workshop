// Limits refer to retained RGBA frame estimates, not native process or VRAM.
const EFFECT_CACHE104=Object.freeze({bytes:128*1024*1024,entries:64});
const frameBytes104=value=>value.frames.reduce((n,f)=>n+4*f.c.width*f.c.height,0);
function effectSources104(d){
 const out=new Set();
 for(const item of [...(d?.stickers||[]),...Object.values(d?.motion91||{}).flatMap(m=>[m.fx,...(m.others||[])])]){
  const src=item?.file93||item?.media93||ef93[item?.kind];if(src)out.add(src)
 }
 return out
}
function effectPins104(){
 const out=effectSources104(design);
 if(ui91.file93)out.add(ui91.file93);
 const pic=files93.get(state.pendingPic);if(pic)out.add(pic);
 return out
}
function effectBudget104(entries){
 let bytes=0;for(const value of entries.values())bytes+=frameBytes104(value);
 return {bytes,entries:entries.size}
}
function effectFits104(entries){
 const b=effectBudget104(entries);return b.bytes<=EFFECT_CACHE104.bytes&&b.entries<=EFFECT_CACHE104.entries
}
// Plan admission without mutating the old cache; never evict protected sources.
function effectPlan104(incoming,pins){
 const combined=new Map(frames93);
 for(const [src,value] of incoming)combined.set(src,frames93.get(src)||value);
 const removed=[];
 for(const [src,value] of combined){
  if(effectFits104(combined))break;
  if(pins.has(src)||incoming.has(src))continue;
  combined.delete(src);removed.push([src,value])
 }
 if(!effectFits104(combined))throw Error(T93('limit'));
 return {combined,removed}
}
function touchEffect104(src){
 const value=frames93.get(src);if(value){frames93.delete(src);frames93.set(src,value)}return value
}
function stageEffect104(staged,src,value){
 const old=staged.frames.get(src);staged.frames.set(src,value);
 if(!effectFits104(staged.frames)){
  if(old)staged.frames.set(src,old);else staged.frames.delete(src);
  throw Error(T93('limit'))
 }
 return value
}
function admitEffect104(src,value){
 const plan=effectPlan104(new Map([[src,value]]),effectPins104());
 for(const [key,old] of plan.removed)if(frames93.get(key)===old)frames93.delete(key);
 frames93.set(src,value);return value
}
const retryEffect104=new Map();
function retryEffectLater104(src){
 retryEffect104.delete(src);retryEffect104.set(src,performance.now()+5000);
 if(retryEffect104.size>64)retryEffect104.delete(retryEffect104.keys().next().value)
}
