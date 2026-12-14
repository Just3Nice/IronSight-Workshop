'use strict';
// Account history-only raster storage, not process RSS. Canvas identity is
// shared across snapshots; cropped stroke ImageData is separately owned.
// Keep a contiguous nearest-first suffix on each side of the history cursor.
function createInkHistoryBudget104(){
 const LIMIT=200000000,STEPS=30;
 function resources(layer,out){
  if(!layer)return;
  for(const canvas of [layer.canvas,layer.mask,...Object.values(layer.mat?.maps||{})])
   if(canvas&&Number.isInteger(canvas.width)&&Number.isInteger(canvas.height)&&canvas.width>0&&canvas.height>0)out.set(canvas,canvas.width*canvas.height*4);
 }
 function entryResources(item){
  const out=new Map();
  if(item.img){const image=item.img;if(image.data&&Number.isInteger(image.data.byteLength))out.set(image.data.buffer,image.data.buffer.byteLength);else out.set(image,image.width*image.height*4);resources(item.layer,out)}
  if(item.stack)for(const {ref,data} of item.stack){resources(ref,out);resources(data,out)}
  return out
 }
 function trim(layers,undo,redo,limit=LIMIT,maxSteps=STEPS){
  if(!Array.isArray(layers)||!Array.isArray(undo)||!Array.isArray(redo)||undo===redo||!Number.isSafeInteger(limit)||limit<0||!Number.isInteger(maxSteps)||maxSteps<2)throw Error('Ink history budget');
  const live=new Map();for(const l of layers)resources(l,live);
  const seen=new Set(live.keys());let bytes=0,count=0,u=0,r=0;
  const add=(items,kept,required)=>{
   if(kept>=items.length)return false;
   const refs=entryResources(items[items.length-1-kept]);let extra=0;
   for(const [key,size] of refs)if(!seen.has(key))extra+=size;
   if(!required&&(count>=maxSteps||bytes+extra>limit))return false;
   for(const key of refs.keys())seen.add(key);
   bytes+=extra;count++;return true
  };
  // Preserve immediately adjacent undo and redo, even for an oversized
  // structural operation. Report that exception rather than silently
  // making the most recent edit irreversible.
  if(add(undo,u,true))u++;
  if(add(redo,r,true))r++;
  let openU=true,openR=true;
  while(openU||openR){
   if(openU){if(add(undo,u,false))u++;else openU=false}
   if(openR){if(add(redo,r,false))r++;else openR=false}
  }
  const droppedUndo=undo.length-u,droppedRedo=redo.length-r;
  if(droppedUndo)undo.splice(0,droppedUndo);
  if(droppedRedo)redo.splice(0,droppedRedo);
  return {historyBytes:bytes,liveRasterBytes:[...live.values()].reduce((a,b)=>a+b,0),undo:u,redo:r,droppedUndo,droppedRedo,limit,maxSteps,overBudget:bytes>limit}
 }
 return {trim,LIMIT,STEPS}
}
const InkHistoryBudget104=createInkHistoryBudget104();
if(typeof module!=='undefined')module.exports=InkHistoryBudget104;
