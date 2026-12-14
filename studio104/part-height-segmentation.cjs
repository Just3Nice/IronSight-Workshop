'use strict';
// Preview-only clipped material segmentation at the exact compositor raster size.
// Shared map/mask buffers are borrowed read-only; never persist these layer views.
function segmentHeightPreview(layer,target,geo,width,height,overrides){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(Number.isInteger(width)&&Number.isInteger(height)&&width===height&&width>=1&&width<=256,'segmentation dimensions');
 const n=width*height,bytes=n*4,rgba=v=>(v instanceof Uint8Array||v instanceof Uint8ClampedArray)&&v.length===bytes;
 check(layer?.visible===true&&Number.isFinite(layer.opacity)&&layer.opacity>0&&layer.opacity<=100&&layer.mat?.enabled===true&&layer.mat.clip===true,'visible clipped material required');
 check(Array.isArray(layer.mat.levels)&&layer.mat.levels.length===5&&layer.mat.levels.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&rgba(layer.canvas)&&rgba(layer.mat.maps?.Height),'valid Height material required');
 check(!layer.mask||rgba(layer.mask),'invalid mask raster');
 check(Object.values(layer.mat.maps).every(v=>v==null||rgba(v)),'material map raster dimensions');
 check(Array.isArray(target?.parts)&&target.parts.length>0&&target.parts.length<=4096&&target.parts.every(p=>typeof p.id==='string'&&p.id.length>0)&&new Set(target.parts.map(p=>p.id)).size===target.parts.length,'invalid target part IDs');
 check(geo.coverage instanceof Uint8Array&&geo.coverage.length===n&&geo.status instanceof Uint8Array&&geo.status.length===n&&geo.correspondence?.part instanceof Int32Array&&geo.correspondence.part.length===n,'invalid ownership buffers');
 check(Array.isArray(overrides)&&overrides.length<=16,'override budget');
 const byId=new Map(),known=new Set(target.parts.map(p=>p.id)),original=layer.mat.levels[4];
 for(const o of overrides){check(o&&known.has(o.part)&&!byId.has(o.part)&&Number.isInteger(o.strength)&&o.strength>=0&&o.strength<=100,'invalid override');byId.set(o.part,o.strength)}
 const groups=new Map(),owner=geo.correspondence.part;
 // Every active clipped texel must be unambiguous; do not silently discard padding or holes.
 for(let i=0;i<n;i++){
  if(!layer.canvas[i*4+3])continue;
  check(geo.coverage[i]===1&&geo.status[i]===1&&owner[i]>=0&&owner[i]<target.parts.length,'unowned active texel');
  const id=target.parts[owner[i]].id,H=byId.get(id)??original;
  let g=groups.get(H);if(!g){g={strength:H,texels:0,parts:new Set()};groups.set(H,g)}
  g.texels++;g.parts.add(id);
 }
 check(groups.size>0&&groups.size<=16,'segment budget');
 for(const id of byId.keys())check(Array.from(groups.values()).some(g=>g.parts.has(id)),'override has no active coverage');
 for(const g of groups.values())g.canvas=new Uint8Array(bytes);
 for(let i=0;i<n;i++){
  const j=i*4;if(!layer.canvas[j+3])continue;
  const H=byId.get(target.parts[owner[i]].id)??original;
  groups.get(H).canvas.set(layer.canvas.subarray(j,j+4),j);
 }
 const segments=Array.from(groups.values(),g=>({strength:g.strength,texels:g.texels,parts:[...g.parts],layer:{...layer,canvas:g.canvas,mat:{...layer.mat,levels:[...layer.mat.levels.slice(0,4),g.strength],maps:{...layer.mat.maps}}}}));
 return {segments,originalStrength:original,allocatedBytes:groups.size*bytes,previewOnly:true,warning:'Disjoint clipped raster preview only; no native layer export, resampling, color-stack or IRC2 equivalence.'};
}
module.exports={segmentHeightPreview};
