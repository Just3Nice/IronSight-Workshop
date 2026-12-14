'use strict';
// Renderer-derived contracts, not guesses from texture filenames or RGB statistics.
const {summarizeMap}=require('./original-color-preflight.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function rendererEvidence(html){
 check(typeof html==='string'&&html.length<64*1048576,'renderer source budget');
 const tests={
  diffuse: /texture2D\(uD,\s*vUv\)\.rgb/.test(html),
  normal: /texture2D\(uNm,\s*vUv\)\.xyz\s*\*\s*2\.0\s*-\s*1\.0/.test(html)&&/nTex:\s*makeTex\(nm\s*\|\|\s*nmFromDiffuse\(d\)/.test(html),
  normalFallback: /bump:\s*nm\s*\?\s*1\.0\s*:\s*0\.45/.test(html),
  wear: /vec2 bu\s*=\s*vec2\(vUv\.x\s*\*\s*0\.5,\s*vUv\.y\)/.test(html)&&/float e\s*=\s*texture2D\(uE,\s*bu\)\.r/.test(html)&&/float wv\s*=\s*pow\(e,\s*0\.75\)/.test(html),
  paintPbr: /ao=mix\(1\.0,rm\.b,coverage\)/.test(html)&&/gloss=mix\(gloss,1\.0-rm\.r,coverage\)/.test(html)&&/metal=mix\(metal,rm\.g,coverage\)/.test(html),
  recipeIRC2: /function layerRec\(Ly\)\s*\{\s*const r = Ly\.recipe;\s*if \(!r\) return null;/.test(html)&&/const o = \{ v: 3, a, b \}/.test(html)&&/return "IRC2-" \+ await deflate\(JSON\.stringify\(o\)\)/.test(html),
  codeLimits: html.includes('if (n > 400000)')&&html.includes('^IRC2-([A-Za-z0-9_-]{4,40000})$')
 };
 return {tests,allPassed:Object.values(tests).every(Boolean),automaticApplication:false};
}
function catalogContract(inventory){
 check(Array.isArray(inventory)&&new Set(inventory.map(x=>x.key)).size===inventory.length,'catalog inventory');
 const present=k=>inventory.find(x=>x.key===k)?.present===true;
 return {maps:[
  {key:'d',present:present('d'),meaning:'diffuse RGB',uv:'vUv',admittedAs:'baseColor'},
  {key:'nm',present:present('nm'),meaning:'renderer tangent-space normal RGB',uv:'vUv',decode:'2*rgb-1',admittedAs:null,reason:'requires source-to-Paint encoding and tangent-frame validation'},
  {key:'edge',present:present('edge'),meaning:'wear priority red channel',uv:'(vUv.x*0.5,vUv.y)',admittedAs:null,reason:'not a PBR height or AO map'},
  {key:'m',present:present('m'),meaning:'unresolved catalog auxiliary',admittedAs:null}
 ],normalSource:present('nm')?'catalog-nm':'diffuse-derived renderer fallback',fallbackBump:present('nm')?null:.45,originalHeightAvailable:false,automaticApplication:false};
}
// Numeric counterpart of nmFromDiffuse, on an already-resized 512 square
// RGBA sample. This is derived luminance relief, never a recovered game normal.
function derivedDiffuseNormal(data,width,height){
 summarizeMap(data,width,height);check(width===512&&height===512,'fallback requires renderer-sized diffuse');
 const n=width*height,H=new Float32Array(n),out=new Uint8ClampedArray(n*4);
 for(let i=0;i<n;i++)H[i]=(data[i*4]*.299+data[i*4+1]*.587+data[i*4+2]*.114)/255;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,nx=-(H[y*width+(x+1)%width]-H[y*width+(x+width-1)%width])*2.2,ny=-(H[((y+1)%height)*width+x]-H[((y+height-1)%height)*width+x])*2.2,l=Math.hypot(nx,ny,1);
  out.set([(nx/l*.5+.5)*255,(ny/l*.5+.5)*255,(.5/l+.5)*255,255],i*4)
 }
 return {data:new Uint8Array(out.buffer),width,height,provenance:'derived-diffuse-not-original',bump:.45,automaticApplication:false};
}
function irc2TransferPreflight(features){
 check(features&&typeof features==='object'&&['rasterColor','paintMaterial','height24','pictureSticker','recipeOnly'].every(k=>typeof features[k]==='boolean'),'explicit IRC2 feature flags');
 const blockers=[];
 if(features.rasterColor)blockers.push('raster color layer is not a recipe');
 if(features.paintMaterial)blockers.push('Paint/PBR maps are outside recipe code schema');
 if(features.height24)blockers.push('hybrid height preview has no native IRC2 representation');
 if(features.pictureSticker)blockers.push('picture stickers are unsupported');
 if(!features.recipeOnly)blockers.push('complete recipe design not established');
 return {candidate:blockers.length===0,blockers,irc2Encoded:false,automaticApplication:false,alternative:blockers.length?'native .workshop project or reviewed PNG layers':null};
}
module.exports={rendererEvidence,catalogContract,derivedDiffuseNormal,irc2TransferPreflight};
