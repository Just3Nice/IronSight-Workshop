'use strict';

const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const channel=process.env.WORKSHOP_BROWSER||'chrome',root=path.resolve(__dirname,'..');
const report={browser:channel,baseline:'repository Workshop_104.html (not live launcher)',diagnosticIntegrated:'pre-fix accumulator restored in legacy diagnostic variants only',productionBaseline:'fresh stock session per IRC fixture; original strict legacy gates retained',status:'FAIL',productionStatus:'NOT_RUN',cases:[]};

const adapter="(function installAdapter(){\n window.crossIRC2QA={\n  async load(raw){const c=await parseCode(raw);if(!c)throw Error('native parser rejected code');if(!await applyCode(c,false))throw Error('native apply rejected code');return c.ver;},\n  async encode(o,legacy=false){return legacy?'IRC1-'+b64u(JSON.stringify(o)):'IRC2-'+await deflate(JSON.stringify(o));},\n  async exportCode(){const code=await currentCode();if(!code||!code.startsWith('IRC2-'))throw Error('native export refused');return code;},\n  fixture(){\n   const o=designObj();if(!o)throw Error('initial recipe unavailable');\n   const gen={p:'digital',c:['123456','345678','aa8855','ddddcc'],s:3,m:47,r:123456,fx:[73,17,11]};\n   o.a=[{sol:'345678'},{...gen,t:[13,87,4,-5],ti:['765432',27],bo:[68,0],mk:[1,0,['345678'],25,10]}];\n   o.b=[{v:'carbon'},{sol:'ac4356',bo:[81,0],mk:[2,0,[[0,42,18,100,110,35,20]]]}];\n   o.bl=[72,0];o.z=o.z.map((z,i)=>[...z.slice(0,1),['123456','456789','89abcd','cdef12'][i],...z.slice(2)]);\n   delete o.o;delete o.k;\n   const G=WS.guns.find(g=>!g.lazy&&Array.isArray(g.pieces)&&g.pieces.some(p=>Number.isInteger(p.z)&&p.z>=0&&p.z<=3));\n   if(!G)throw Error('no loaded model with a piece assignment');\n   const i=G.pieces.findIndex(p=>Number.isInteger(p.z)&&p.z>=0&&p.z<=3);\n   o.o={[G.name]:[[i,(G.pieces[i].z+1)%4]]};\n   const rotated=JSON.parse(JSON.stringify(o));rotated.b[0].rot=2;\n   const v2={a:gen,b:{v:'carbon'},z:o.z,bl:o.bl,o:o.o};\n   return {v3:o,v2,v1:gen,rotated};\n  },\n  flushOnly(){flush();},\n  async snapshot(){\n   flush();\n   const captures=[],diagnostics=[],fresh=[];\n   const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;\n   function capture(name,c){const bytes=read(c);captures.push({name,width:c.width,height:c.height,bytes});return bytes;}\n   function delta(a,b){\n    let differingBytes=0,differingPixels=0,maxDelta=0,firstPixel=-1;\n    if(a.length!==b.length)throw Error('diagnostic size mismatch');\n    for(let i=0;i<a.length;i+=4){\n     let changed=false;\n     for(let j=0;j<4;j++){const d=Math.abs(a[i+j]-b[i+j]);if(d){changed=true;differingBytes++;maxDelta=Math.max(maxDelta,d);}}\n     if(changed){differingPixels++;if(firstPixel<0)firstPixel=i/4;}\n    }\n    return {differingBytes,differingPixels,maxDelta,firstPixel,firstActual:firstPixel<0?null:Array.from(a.slice(firstPixel*4,firstPixel*4+4)),firstRebuilt:firstPixel<0?null:Array.from(b.slice(firstPixel*4,firstPixel*4+4))};\n   }\n   // Freeze all live pixels and recipe synchronously, before any digest awaits.\n   for(const [k,S] of stacks.entries()){\n    for(const [i,l] of S.layers.entries()){\n     const label=k+':'+i;capture(label+':source',l.src);capture(label+':output',layerOut(l));\n     if(l.mask.kind!=='none'&&l.vis&&l.op){if(!l.mC)throw Error('missing active mask');capture(label+':mask',l.mC);}\n    }\n    capture(k+':stack',S.out);\n   }\n   capture('A+B',abTile());\n   const recipe=JSON.parse(JSON.stringify(designObj()));\n   // Independent accumulator; do not replace live cache, change selection or suppress failures.\n   for(const [k,S] of stacks.entries()){\n    const c=mk(N),ctx=c.getContext('2d',SW),sigs=belowSigs(S);\n    clearTile(ctx);\n    for(const [i,l] of S.layers.entries())drawLayer(ctx,l,i,sigs[i]);\n    const name=k+':stack',bytes=read(c);\n    const live=captures.find(x=>x.name===name).bytes,liveDelta=delta(live,bytes);\n    const prefix=S.pre.idx,valid=prefix>0&&prefix<S.layers.length&&sigs[prefix]===S.pre.sig;\n    const cachePaths=[];\n    let prefixDelta=null;\n    if(valid&&liveDelta.differingBytes){\n     // Replay the same cached-prefix boundary on independent surfaces.\n     // Keep the strict live and fresh RGBA comparisons unchanged.\n     const p=mk(N),px=p.getContext('2d',SW);\n     clearTile(px);\n     for(let i=0;i<prefix;i++)drawLayer(px,S.layers[i],i,sigs[i]);\n     prefixDelta=delta(read(S.preC),read(p));\n     for(const [variant,source,useReadback] of [['native-cached-prefix',S.preC,false],['fresh-prefix-copy',p,false],['native-prefix-readback',S.preC,true],['fresh-prefix-readback',p,true]]){\n      const tmp=mk(N),tx=tmp.getContext('2d',SW);\n      if(useReadback)tx.putImageData(source.getContext('2d',SW).getImageData(0,0,N,N),0,0);\n      else copyInto(tx,source);\n      for(let i=prefix;i<S.layers.length;i++)drawLayer(tx,S.layers[i],i,sigs[i]);\n      const rebuilt=read(tmp);\n      cachePaths.push({variant,liveDelta:delta(live,rebuilt),fullRebuildDelta:delta(bytes,rebuilt)});\n      tmp.width=0;\n     }\n     p.width=0;\n    }\n    diagnostics.push({name,cachePrefix:prefix,cachePrefixValid:valid,delta:liveDelta,prefixDelta,cachePaths,bytes});\n    fresh.push(c);\n   }\n   const c=mk(N),ctx=c.getContext('2d',SW),mode=MODES.find(x=>x[0]===design.blend.m)||MODES[0];\n   ctx.globalCompositeOperation='copy';ctx.globalAlpha=1;ctx.drawImage(fresh[0],0,0);\n   ctx.globalCompositeOperation=mode[2];ctx.globalAlpha=design.blend.o/100;ctx.drawImage(fresh[1],0,0);\n   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;\n   const bytes=read(c);diagnostics.push({name:'A+B',delta:delta(captures.find(x=>x.name==='A+B').bytes,bytes),bytes});\n   // Compare native source surfaces with fresh software canvases seeded from\n   // their canonical RGBA readbacks. Stage hashes locate the first divergence.\n   // Run only for rotated B fixtures; do not mutate live layers or masks.\n   const probes=[],factorProbes=[],replayProbes=[];\n   if(recipe.b?.[0]?.rot===2){\n    const S=stacks[1];\n    const freshCanvas=()=>{const c=mk(N);return {c,x:c.getContext('2d',SW)};};\n    const normalized=(src)=>{\n     const {c,x}=freshCanvas();\n     const data=src.getContext('2d').getImageData(0,0,N,N);\n     x.putImageData(data,0,0);\n     return c;\n    };\n    for(const variant of ['native-input','canonical-input']){\n     const {c:acc,x}=freshCanvas();clearTile(x);\n     const source=src=>variant==='canonical-input'?normalized(src):src;\n     const stages=[];\n     const stage=(name,canvas)=>{stages.push({name,bytes:read(canvas)});};\n     for(const [i,l] of S.layers.entries()){\n      if(!l.vis||!l.op)continue;\n      let img=source(layerOut(l));\n      stage(i+':input',img);\n      if(l.mask.kind!=='none'){\n       const scratch=freshCanvas();\n       copyInto(scratch.x,img);stage(i+':copied',scratch.c);\n       const mask=source(l.mC);stage(i+':mask',mask);\n       scratch.x.globalCompositeOperation=l.mask.inv?'destination-out':'destination-in';\n       scratch.x.drawImage(mask,0,0);scratch.x.globalCompositeOperation='source-over';\n       img=scratch.c;stage(i+':masked',img);\n      }\n      x.globalCompositeOperation=(LMODES.find(m=>m[0]===l.bm)||LMODES[0])[2];\n      x.globalAlpha=l.op/100;x.drawImage(img,0,0);\n      x.globalCompositeOperation='source-over';x.globalAlpha=1;\n      stage(i+':accumulator',acc);\n     }\n     probes.push({variant,stages,finalDelta:delta(captures.find(v=>v.name==='1:stack').bytes,read(acc))});\n    }\n    // Change exactly one input to the second blend at a time. Reuse native\n    // mask/copy operations; hash full RGBA rather than relying on a sample.\n    for(const variant of ['bottom-readback','masked-readback','accumulator-readback']){\n     const {c:acc,x}=freshCanvas();clearTile(x);\n     for(const [i,l] of S.layers.entries()){\n      if(!l.vis||!l.op)continue;\n      let img=layerOut(l);\n      if(i===0&&variant==='bottom-readback')img=normalized(img);\n      if(l.mask.kind!=='none'){\n       const scratch=freshCanvas();\n       copyInto(scratch.x,img);\n       scratch.x.globalCompositeOperation=l.mask.inv?'destination-out':'destination-in';\n       scratch.x.drawImage(l.mC,0,0);scratch.x.globalCompositeOperation='source-over';\n       img=scratch.c;\n      }\n      if(i===1&&variant==='masked-readback')img=normalized(img);\n      if(i===1&&variant==='accumulator-readback'){\n       const pixels=x.getImageData(0,0,N,N);\n       x.putImageData(pixels,0,0);\n      }\n      x.globalCompositeOperation=(LMODES.find(m=>m[0]===l.bm)||LMODES[0])[2];\n      x.globalAlpha=l.op/100;x.drawImage(img,0,0);\n      x.globalCompositeOperation='source-over';x.globalAlpha=1;\n     }\n     const bytes=read(acc);\n     factorProbes.push({variant,bytes,liveDelta:delta(captures.find(v=>v.name==='1:stack').bytes,bytes)});\n    }\n    // Independently replay the three candidate source-generation paths.\n    // No live layer writes: each candidate owns temporary canvases.\n    const bottom=S.layers[0],camo=WS.camos.find(c=>c.key===bottom.recipe?.v);\n    if(!camo||bottom.outC||bottom.mask.kind!=='none')throw Error('unexpected replay fixture');\n    const image=await cachedImg(camo.img);\n    if(!image)throw Error('missing replay source');\n    for(const variant of ['stock-load-stock-turn','stock-load-exact-turn','normalized-load-stock-turn']){\n     const {c:source,x:src}=freshCanvas();\n     src.imageSmoothingEnabled=true;\n     if(variant==='normalized-load-stock-turn'){\n      const raster=freshCanvas();raster.x.imageSmoothingEnabled=true;\n      raster.x.drawImage(image,0,0,N,N);\n      src.putImageData(raster.x.getImageData(0,0,N,N),0,0);\n      raster.c.width=0;\n     }else{\n      src.globalCompositeOperation='copy';src.drawImage(image,0,0,N,N);src.globalCompositeOperation='source-over';\n     }\n     for(let t=0;t<bottom.recipe.rot;t++){\n      if(variant==='stock-load-exact-turn'){\n       const input=src.getImageData(0,0,N,N),output=src.createImageData(N,N);\n       const p=new Uint32Array(input.data.buffer),q=new Uint32Array(output.data.buffer);\n       for(let y=0;y<N;y++)for(let x=0;x<N;x++)q[x*N+N-1-y]=p[y*N+x];\n       src.putImageData(output,0,0);\n      }else{\n       const turn=mk(N),ctx=turn.getContext('2d');\n       ctx.translate(N,0);ctx.rotate(Math.PI/2);ctx.drawImage(source,0,0);\n       src.globalCompositeOperation='copy';src.drawImage(turn,0,0);src.globalCompositeOperation='source-over';\n       turn.width=0;\n      }\n     }\n     const {c:acc,x}=freshCanvas();clearTile(x);\n     for(const [i,l] of S.layers.entries()){\n      if(!l.vis||!l.op)continue;\n      let img=i===0?source:layerOut(l),scratch=null;\n      if(l.mask.kind!=='none'){\n       scratch=freshCanvas();copyInto(scratch.x,img);\n       scratch.x.globalCompositeOperation=l.mask.inv?'destination-out':'destination-in';\n       scratch.x.drawImage(l.mC,0,0);scratch.x.globalCompositeOperation='source-over';img=scratch.c;\n      }\n      x.globalCompositeOperation=(LMODES.find(m=>m[0]===l.bm)||LMODES[0])[2];\n      x.globalAlpha=l.op/100;x.drawImage(img,0,0);\n      x.globalCompositeOperation='source-over';x.globalAlpha=1;\n      if(scratch)scratch.c.width=0;\n     }\n     const bytes=read(acc),sourceBytes=read(source);\n     replayProbes.push({variant,bytes,sourceBytes,sourceDelta:delta(captures.find(v=>v.name==='1:0:source').bytes,sourceBytes),liveDelta:delta(captures.find(v=>v.name==='1:stack').bytes,bytes)});\n     source.width=0;acc.width=0;\n    }\n   }\n   const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');\n   const canvases=await Promise.all(captures.map(async({bytes,...meta})=>({...meta,hash:await hash(bytes)})));\n   const rebuilt=await Promise.all(diagnostics.map(async({bytes,...meta})=>({...meta,hash:await hash(bytes)})));\n   const operations=await Promise.all(probes.map(async({stages,...meta})=>({...meta,stages:await Promise.all(stages.map(async({name,bytes})=>({name,hash:await hash(bytes)})))})));\n   const factors=await Promise.all(factorProbes.map(async({bytes,...meta})=>({...meta,hash:await hash(bytes)})));\n   const replays=await Promise.all(replayProbes.map(async({bytes,sourceBytes,...meta})=>({...meta,hash:await hash(bytes),sourceHash:await hash(sourceBytes)})));\n   return {recipe,canvases,rebuilt,operations,factors,replays};\n  }\n };\n})();\n";

const files={production:'Workshop_104_transfer.html',stock:'Workshop_104.html',integrated:'Workshop_104_transfer.html',candidate:'Workshop_104_transfer.html',fullRecompose:'Workshop_104_transfer.html',prefixReadback:'Workshop_104_transfer.html',stagedReset:'Workshop_104_transfer.html',stagedReadBarrier:'Workshop_104_transfer.html',freshAccumulator:'Workshop_104_transfer.html',freshCompositor:'Workshop_104_transfer.html'},temps=[];
function instrument(kind){
 let src=fs.readFileSync(path.join(root,files[kind]),'utf8');
 const anchor='function designObj() {';
 // Keep all original 123 diagnostics against exactly the pre-fix accumulator.
 // The new production mode uses the generated editor without undoing its fix.
 const legacyAccumulator="const acc = S.octx;\n  let start = 0;\n  if (S.pre.idx > 0 && S.pre.idx < L.length && sigs[S.pre.idx] === S.pre.sig) { start = S.pre.idx; copyInto(acc, S.preC); }\n  else clearTile(acc);";
 const canonicalAccumulator="/* IRC2_STAGE39_CANONICAL_ACCUMULATOR */\n  S.out=mk(N); S.octx=S.out.getContext(\"2d\",SW); S.preC=mk(N); S.prectx=S.preC.getContext(\"2d\",SW); S.pre={idx:-1,sig:\"\"};\n  const acc=S.octx; const start=0; clearTile(acc);";
 if(kind!=='stock'&&kind!=='production'&&src.includes(canonicalAccumulator)){
  assert.equal(src.split(canonicalAccumulator).length,2,'legacy diagnostic accumulator anchor');
  src=src.replace(canonicalAccumulator,()=>legacyAccumulator);
 }
 if(kind==='production')assert.equal(src.split(canonicalAccumulator).length,2,'production must contain canonical accumulator');
 if(kind==='candidate'){
  // Experiment only: replace persistent stack backing surfaces after successful
  // import, before UI callbacks can compose. Do not modify stock or production.
  const loadAnchor='S.layers = L; S.sel = L.length - 1;';
  assert.equal(src.split(loadAnchor).length,2,'candidate loadStack anchor');
  src=src.replace(loadAnchor,()=>loadAnchor+
   '\n  S.out=mk(N); S.octx=S.out.getContext("2d",SW);'+
   '\n  S.preC=mk(N); S.prectx=S.preC.getContext("2d",SW);'+
   '\n  S.pre={idx:-1,sig:""}; S.sig=null; S.mainKey=""; S.mainCols=[]; abDirty=true;');
 }
 if(kind==='fullRecompose'||kind==='prefixReadback'){
  const reuse='if (S.pre.idx > 0 && S.pre.idx < L.length && sigs[S.pre.idx] === S.pre.sig) { start = S.pre.idx; copyInto(acc, S.preC); }\n  else clearTile(acc);';
  assert.equal(src.split(reuse).length,2,kind+' compose prefix anchor');
  // Full rebuild keeps the signature short-circuit and preview prefix cache.
  // Readback retains cache reuse but avoids the canvas-to-canvas copy path.
  const replacement=kind==='fullRecompose'?'clearTile(acc);':
   'if (S.pre.idx > 0 && S.pre.idx < L.length && sigs[S.pre.idx] === S.pre.sig) { start = S.pre.idx; acc.globalCompositeOperation="source-over"; acc.globalAlpha=1; acc.putImageData(S.prectx.getImageData(0,0,N,N),0,0); }\n  else clearTile(acc);';
  src=src.replace(reuse,()=>replacement);
 }
 if(kind==='stagedReset'||kind==='stagedReadBarrier'){
  // The integrated applyCode commits staged layers directly, bypassing loadStack.
  // Keep canvas identities, reset their state/backing stores at that actual boundary.
  const commit='S.layers=L;S.sel=L.length-1;';
  assert.equal(src.split(commit).length,2,kind+' staged applyCode anchor');
  src=src.replace(commit,()=>commit+
   '\n  S.out.width=N; S.preC.width=N; S.pre={idx:-1,sig:""}; S.sig=null; S.mainKey=""; S.mainCols=[]; abDirty=true;'+
   '\n  scr.width=N; abc.width=N; window.__irc2StageResetCount=(window.__irc2StageResetCount||0)+1;');
  if(kind==='stagedReadBarrier'){
   const accum='const acc = S.octx;\n  let start = 0;';
   assert.equal(src.split(accum).length,2,kind+' compose accumulator anchor');
   src=src.replace(accum,()=>accum+'\n  acc.canvas.width=N; S.pre={idx:-1,sig:""};');
   const scratch='copyInto(scrx, src);\n    scrx.globalCompositeOperation';
   assert.equal(src.split(scratch).length,2,kind+' mask scratch anchor');
   src=src.replace(scratch,()=>'scr.width=N; copyInto(scrx, src);\n    scrx.globalCompositeOperation');
   const blend='acc.globalAlpha = Ly.op / 100;\n  acc.drawImage(img, 0, 0);';
   assert.equal(src.split(blend).length,2,kind+' blend anchor');
   // A read-only barrier, not a lossy get/put roundtrip. Do not modify source RGBA.
   src=src.replace(blend,()=> 'acc.globalAlpha = Ly.op / 100;\n  img.getContext("2d",SW).getImageData(0,0,N,N);\n  acc.getImageData(0,0,N,N);\n  acc.drawImage(img, 0, 0);');
  }
 }
 if(kind==='freshAccumulator'||kind==='freshCompositor'){
  // Unlike width resets, allocate genuinely new Canvas2D contexts. Separate
  // accumulator/prefix identity from the masked scratch and A+B identities.
  function patchOnce(a,b){
   assert.equal(src.split(a).length,2,kind+' surface anchor '+a);
   src=src.replace(a,()=>b);
  }
  const reuse='const acc = S.octx;\n  let start = 0;\n  if (S.pre.idx > 0 && S.pre.idx < L.length && sigs[S.pre.idx] === S.pre.sig) { start = S.pre.idx; copyInto(acc, S.preC); }\n  else clearTile(acc);';
  patchOnce(reuse,'S.out=mk(N); S.octx=S.out.getContext("2d",SW); S.preC=mk(N); S.prectx=S.preC.getContext("2d",SW); S.pre={idx:-1,sig:""};\n  const acc=S.octx; const start=0; clearTile(acc);\n  window.__irc2FreshComposeCount=(window.__irc2FreshComposeCount||0)+1;');
  if(kind==='freshCompositor'){
   patchOnce('copyInto(scrx, src);\n    scrx.globalCompositeOperation','const localScratch=mk(N), scrx=localScratch.getContext("2d",SW);\n    copyInto(scrx, src);\n    scrx.globalCompositeOperation');
   patchOnce('    img = scr;','    img = localScratch;');
   patchOnce('const abc = mk(N), abctx = abc.getContext("2d", SW);','let abc = mk(N), abctx = abc.getContext("2d", SW);');
   patchOnce('  if (abDirty) {\n    const m = MODES.find','  if (abDirty) {\n    abc=mk(N); abctx=abc.getContext("2d",SW);\n    const m = MODES.find');
  }
 }
 assert.equal(src.split(anchor).length,2,kind+' native scope anchor');
 const dest=path.join(root,'.irc2-cross-'+kind+'.html');temps.push(dest);
 fs.writeFileSync(dest,src.replace(anchor,()=>adapter+anchor));return dest;
}
function compare(label,expected,actual){
 const differences=[];
 try{assert.deepEqual(actual.recipe,expected.recipe);}catch{differences.push('recipe');}
 const a=new Map(expected.canvases.map(c=>[c.name,c])),b=new Map(actual.canvases.map(c=>[c.name,c]));
 for(const name of new Set([...a.keys(),...b.keys()])){
  const x=a.get(name),y=b.get(name);
  if(!x||!y||x.width!==y.width||x.height!==y.height||x.hash!==y.hash)differences.push(name);
 }
 const rebuildDifferences=expected.rebuilt.filter(x=>actual.rebuilt.find(y=>y.name===x.name)?.hash!==x.hash).map(x=>x.name);
 const cacheDifferences={expected:expected.rebuilt.filter(x=>x.delta.differingBytes),actual:actual.rebuilt.filter(x=>x.delta.differingBytes)};
 const operationDifferences=expected.operations.map(p=>{
  const q=actual.operations.find(x=>x.variant===p.variant);
  if(!q)return {variant:p.variant,missing:true};
  const different=p.stages.filter(x=>q.stages.find(y=>y.name===x.name)?.hash!==x.hash).map(x=>x.name);
  return {variant:p.variant,first:different[0]??null,different,expectedLiveDelta:p.finalDelta,actualLiveDelta:q.finalDelta};
 });
 if(expected.operations.length||actual.operations.length){
  assert.equal(expected.operations.length,2,label+' expected diagnostic variants');
  assert.equal(actual.operations.length,2,label+' actual diagnostic variants');
  for(const p of expected.operations)assert.ok(p.stages.length>=5,label+' diagnostic stage count');
  console.log(JSON.stringify({label,operationDifferences}));
 }
 const factorDifferences=expected.factors.map(p=>{
  const q=actual.factors.find(x=>x.variant===p.variant);
  assert.ok(q,label+' missing factor '+p.variant);
  return {variant:p.variant,exact:p.hash===q.hash,expectedLiveDelta:p.liveDelta,actualLiveDelta:q.liveDelta};
 });
 if(expected.operations.length||actual.operations.length){
  assert.deepEqual(expected.factors.map(x=>x.variant),['bottom-readback','masked-readback','accumulator-readback']);
  assert.deepEqual(actual.factors.map(x=>x.variant),expected.factors.map(x=>x.variant));
  console.log(JSON.stringify({label,factorDifferences}));
 }else{assert.equal(expected.factors.length,0);assert.equal(actual.factors.length,0);}
 const replayDifferences=expected.replays.map(p=>{
  const q=actual.replays.find(x=>x.variant===p.variant);
  assert.ok(q,label+' missing replay '+p.variant);
  return {variant:p.variant,exact:p.hash===q.hash,sourceExact:p.sourceHash===q.sourceHash,expectedSourceDelta:p.sourceDelta,actualSourceDelta:q.sourceDelta,expectedLiveDelta:p.liveDelta,actualLiveDelta:q.liveDelta};
 });
 if(expected.operations.length||actual.operations.length){
  assert.deepEqual(expected.replays.map(x=>x.variant),['stock-load-stock-turn','stock-load-exact-turn','normalized-load-stock-turn']);
  assert.deepEqual(actual.replays.map(x=>x.variant),expected.replays.map(x=>x.variant));
  console.log(JSON.stringify({label,replayDifferences}));
 }else{assert.equal(expected.replays.length,0);assert.equal(actual.replays.length,0);}
 report.cases.push({label,replayDifferences,status:differences.length?'DIFFERENT':'PASS',differences,rebuildDifferences,cacheDifferences,operationDifferences,factorDifferences,expected,actual});
 if(differences.length)console.error(JSON.stringify({label,differences,rebuildDifferences,cacheDifferences}));
}
(async()=>{
 let browser;
 try{
  const paths={production:instrument('production'),stock:instrument('stock'),integrated:instrument('integrated'),candidate:instrument('candidate'),fullRecompose:instrument('fullRecompose'),prefixReadback:instrument('prefixReadback'),stagedReset:instrument('stagedReset'),stagedReadBarrier:instrument('stagedReadBarrier'),freshAccumulator:instrument('freshAccumulator'),freshCompositor:instrument('freshCompositor')};
  // Repeat the same strict matrix with the requested GPU and Canvas2D flags.
  // WORKSHOP_RENDER_MODE=swiftshader reproduces the preceding CI launch flags.
  const renderMode=process.env.WORKSHOP_RENDER_MODE||'disable-gpu';
  assert.ok(['swiftshader','disable-gpu'].includes(renderMode),'unknown WORKSHOP_RENDER_MODE');
  const args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
  if(renderMode==='disable-gpu')args.push('--disable-gpu','--disable-accelerated-2d-canvas');
  browser=await chromium.launch({channel,args});
  const os=require('node:os');
  report.environment={renderMode,channel,browserVersion:browser.version(),os:{platform:os.platform(),release:os.release(),version:os.version(),arch:os.arch()},args};
  const cdp=await browser.newBrowserCDPSession();
  try{
   report.environment.browserInfo=await cdp.send('Browser.getVersion');
   const info=await cdp.send('SystemInfo.getInfo');
   report.environment.gpu=info.gpu;
   report.environment.effectiveCommandLine=info.commandLine;
  }catch(e){report.environment.cdpError=String(e);}
  finally{await cdp.detach();}
  console.log(JSON.stringify({environment:report.environment}));
  async function session(kind,fn){
   const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(pathToFileURL(paths[kind]).href);
    await page.waitForSelector('#projects:not([inert])');
    await page.waitForSelector('#glLoading',{state:'hidden'});
    if(kind!=='stock')await page.waitForSelector('#transfer104');
    const load=async code=>{
     const trace=kind==='stagedReset'||kind==='stagedReadBarrier';
     const before=trace?await page.evaluate(()=>window.__irc2StageResetCount||0):0;
     const ver=await page.evaluate(s=>window.crossIRC2QA.load(s),code);
     if(trace){
      const after=await page.evaluate(()=>window.__irc2StageResetCount||0);
      assert.equal(after-before,ver===1?1:2,kind+' staged commit actually executed');
     }
     return ver;
    };
    const snapshot=()=>page.evaluate(()=>window.crossIRC2QA.snapshot());
    const exportCode=()=>page.evaluate(()=>window.crossIRC2QA.exportCode());
    const result=await fn({page,load,snapshot,exportCode});
    if(kind==='freshAccumulator'||kind==='freshCompositor')assert.ok(await page.evaluate(()=>window.__irc2FreshComposeCount||0),kind+' real compose path executed');
    assert.deepEqual(errors,[],kind+' uncaught page errors');return result;
   }finally{await page.close();}
  }
  const stock=await session('stock',async q=>{
   const f=await q.page.evaluate(()=>window.crossIRC2QA.fixture());
   const encode=(o,legacy=false)=>q.page.evaluate(({o,legacy})=>window.crossIRC2QA.encode(o,legacy),{o,legacy});
   const baseline=await encode(f.v3);assert.equal(await q.load(baseline),3);
   const v3={code:await q.exportCode(),snapshot:await q.snapshot()};
   assert.equal(v3.snapshot.canvases.length,13,'mixed fixture canvas count');
   assert.deepEqual(v3.snapshot.recipe.o,f.v3.o,'model piece override survives stock loading');
   const v2Code=await encode(f.v2);assert.equal(await q.load(v2Code),2);
   const v2={code:v2Code,snapshot:await q.snapshot()};
   assert.equal(await q.load(v3.code),3);
   const v1Code=await encode(f.v1,true);assert.equal(await q.load(v1Code),1);
   const v1={code:v1Code,snapshot:await q.snapshot()};
   assert.deepEqual(v1.snapshot.recipe.b,v3.snapshot.recipe.b,'IRC1 preserves B stack');
   assert.equal(await q.load(await encode(f.rotated)),3);
   const rotated={code:await q.exportCode(),snapshot:await q.snapshot()};
   const extra={};
   for(const [name,rot,opacity] of [['quarterLow',1,1],['threeQuarterHigh',3,99],['quarterOpaque',1,100],['threeQuarterHidden',3,0]]){
    const recipe=JSON.parse(JSON.stringify(f.v3));
    recipe.b[0].rot=rot;
    recipe.b[1].bo=[opacity,0];
    const code=await encode(recipe);
    assert.equal(await q.load(code),3,'stock fixture '+name);
    extra[name]={code,snapshot:await q.snapshot()};
   }
   return {v3,v2,v1,rotated,...extra};
  });
  const extraNames=['quarterLow','threeQuarterHigh','quarterOpaque','threeQuarterHidden'];
  const allNames=['v3','v2','v1','rotated',...extraNames];
  const integrated=await session('integrated',async q=>{
   const out={};
   for(const [name,version] of [['v3',3],['v2',2],['v1',1],['rotated',3],...extraNames.map(name=>[name,3])]){
    if(name==='v1')assert.equal(await q.load(stock.v3.code),3);
    assert.equal(await q.load(stock[name].code),version,'stock to integrated '+name);
    const snapshot=await q.snapshot();
    compare('stock -> integrated '+name,stock[name].snapshot,snapshot);
    out[name]={code:await q.exportCode(),snapshot};
   }
   return out;
  });
  const second=await session('stock',async q=>{
   const out={};
   for(const name of allNames){
    assert.equal(await q.load(integrated[name].code),3,'integrated native re-export '+name);
    const snapshot=await q.snapshot();
    compare('integrated -> stock '+name,integrated[name].snapshot,snapshot);
    if(extraNames.includes(name)){
     compare('cycle 1 stock reference '+name,stock[name].snapshot,snapshot);
     out[name]=await q.exportCode();
    }
   }
   return out;
  });
  // Replay the exact same inputs in a new stock page to distinguish a
  // baseline history-dependent raster from an integrated-only regression.
  // Keep the original strict comparisons to the warm stock reference.
  const coldStock=await session('stock',async q=>{
   const out={};
   for(const name of extraNames){
    assert.equal(await q.load(second[name]),3,'cold stock cycle 2 '+name);
    out[name]=await q.snapshot();
    compare('stock history invariance '+name,stock[name].snapshot,out[name]);
   }
   return out;
  });
  await session('integrated',async q=>{
   for(const name of extraNames){
    assert.equal(await q.load(second[name]),3,'cycle 2 '+name);
    const snapshot=await q.snapshot();
    compare('cycle 2 integrated reference '+name,stock[name].snapshot,snapshot);
    compare('cycle 2 matched-history stock -> integrated '+name,coldStock[name],snapshot);
   }
  });
  // Preserve every original hard gate; evaluate the fresh-stack candidate
  // against both histories and the independently captured cold stock raster.
  const warmCandidate=await session('candidate',async q=>{
   for(const [name,version] of [['v3',3],['v2',2],['v3',3],['v1',1],['rotated',3]]){
    assert.equal(await q.load(stock[name].code),version,'candidate warm-up '+name);
    await q.snapshot();
   }
   const out={};
   for(const name of extraNames){
    assert.equal(await q.load(second[name]),3,'candidate warm '+name);
    out[name]=await q.snapshot();
    compare('fresh-stack warm vs cold stock '+name,coldStock[name],out[name]);
   }
   return out;
  });
  await session('candidate',async q=>{
   for(const name of extraNames){
    assert.equal(await q.load(second[name]),3,'candidate cold '+name);
    const snapshot=await q.snapshot();
    compare('fresh-stack cold vs cold stock '+name,coldStock[name],snapshot);
    compare('fresh-stack history invariance '+name,warmCandidate[name],snapshot);
   }
  });
  // Preserve the original stock and candidate gates, including failures.
  // New alternatives use identical input codes and explicitly matched histories.
  for(const kind of ['fullRecompose','prefixReadback','stagedReset','stagedReadBarrier','freshAccumulator','freshCompositor']){
   const warm=await session(kind,async q=>{
    for(const [name,version] of [['v3',3],['v2',2],['v3',3],['v1',1],['rotated',3]]){
     assert.equal(await q.load(stock[name].code),version,kind+' warm-up '+name);
     await q.snapshot();
    }
    const out={};
    for(const name of extraNames){
     assert.equal(await q.load(second[name]),3,kind+' warm '+name);
     const snapshot=await q.snapshot();
     out[name]=snapshot;
     compare(kind+' warm vs cold stock '+name,coldStock[name],snapshot);
    }
    return out;
   });
   await session(kind,async q=>{
    for(const name of extraNames){
     assert.equal(await q.load(second[name]),3,kind+' cold '+name);
     const snapshot=await q.snapshot();
     compare(kind+' cold vs cold stock '+name,coldStock[name],snapshot);
     compare(kind+' history invariance '+name,warm[name],snapshot);
    }
   });
  }
  // Isolate whether intermediate diagnostic getImageData calls change the
  // raster: identical bytes, import order and explicit flushes in both editors.
  // Use one known failing fixture to limit overhead; preserve all 92 gates.
  const probeName='quarterLow',probeCode=second[probeName];
  const warmSequence=[['v3',3],['v2',2],['v3',3],['v1',1],['rotated',3]];
  const observed={};
  for(const editor of ['stock','integrated']){
   observed[editor]={};
   for(const mode of ['cold','warm-flush-only','warm-snapshot']){
    observed[editor][mode]=await session(editor,async q=>{
     if(mode!=='cold'){
      for(const [name,version] of warmSequence){
       assert.equal(await q.load(stock[name].code),version,'observer '+editor+' '+mode+' '+name);
       if(mode==='warm-snapshot')await q.snapshot();
       else await q.page.evaluate(()=>window.crossIRC2QA.flushOnly());
      }
     }
     assert.equal(await q.load(probeCode),3,'observer final '+editor+' '+mode);
     return q.snapshot();
    });
   }
   compare('observer '+editor+' history without intermediate readback',observed[editor].cold,observed[editor]['warm-flush-only']);
   compare('observer '+editor+' effect of intermediate readback',observed[editor]['warm-flush-only'],observed[editor]['warm-snapshot']);
  }
  for(const mode of ['cold','warm-flush-only','warm-snapshot']){
   compare('observer matched history '+mode,observed.stock[mode],observed.integrated[mode]);
  }
  assert.equal(report.cases.length,123);
  // The stock editor itself has history-dependent RGBA. Do not silently
  // discard its failing gates or accept a nonzero tolerance. Independently
  // require the production editor to match a fresh stock session exactly,
  // after both cold and warm import histories and in both export directions.
  const productionStart=report.cases.length,canonical={};
  for(const name of allNames){
   canonical[name]=await session('stock',async q=>{
    if(name==='v1')assert.equal(await q.load(stock.v3.code),3);
    assert.equal(await q.load(stock[name].code),name==='v1'?1:name==='v2'?2:3);
    return q.snapshot();
   });
  }
  const production=await session('production',async q=>{
   const out={};
   for(const name of allNames){
    if(name==='v1')assert.equal(await q.load(stock.v3.code),3);
    assert.equal(await q.load(stock[name].code),name==='v1'?1:name==='v2'?2:3);
    const snapshot=await q.snapshot();
    compare('production warm vs canonical stock '+name,canonical[name],snapshot);
    out[name]={snapshot,code:await q.exportCode()};
   }
   return out;
  });
  for(const name of allNames){
   await session('production',async q=>{
    if(name==='v1')assert.equal(await q.load(stock.v3.code),3);
    assert.equal(await q.load(stock[name].code),name==='v1'?1:name==='v2'?2:3);
    const snapshot=await q.snapshot();
    compare('production cold vs canonical stock '+name,canonical[name],snapshot);
    compare('production history invariance '+name,production[name].snapshot,snapshot);
    assert.equal(await q.load(production[name].code),3);
    compare('production export reimport '+name,snapshot,await q.snapshot());
   });
   await session('stock',async q=>{
    assert.equal(await q.load(production[name].code),3);
    compare('production export to fresh stock '+name,canonical[name],await q.snapshot());
   });
  }
  // Exercise the actual fixed editor with the same observer controls used
  // against the legacy compositor. Do not let intermediate diagnostic
  // readbacks become a hidden prerequisite for canonical output.
  const productionObserver={};
  for(const mode of ['cold','warm-flush-only','warm-snapshot']){
   productionObserver[mode]=await session('production',async q=>{
    if(mode!=='cold'){
     for(const [name,version] of warmSequence){
      assert.equal(await q.load(stock[name].code),version,'production observer '+mode+' '+name);
      if(mode==='warm-snapshot')await q.snapshot();
      else await q.page.evaluate(()=>window.crossIRC2QA.flushOnly());
     }
    }
    assert.equal(await q.load(probeCode),3,'production observer final '+mode);
    return q.snapshot();
   });
  }
  compare('production observer cold vs stock cold',observed.stock.cold,productionObserver.cold);
  compare('production observer history without intermediate readback',productionObserver.cold,productionObserver['warm-flush-only']);
  compare('production observer history with intermediate readback',productionObserver.cold,productionObserver['warm-snapshot']);
  compare('production observer effect of intermediate readback',productionObserver['warm-flush-only'],productionObserver['warm-snapshot']);
  assert.equal(report.cases.length,productionStart+44);
  // Each cycle consumes its previous native export, not the original fixture.
  // Changing order exposes cumulative serialization and raster drift.
  const cumulativeStart=report.cases.length;
  const cumulative=await session('production',async q=>{
   const codes=Object.fromEntries(allNames.map(name=>[name,production[name].code]));
   const orders=[allNames.slice().reverse(),allNames.slice(3).concat(allNames.slice(0,3)),allNames.slice()];
   for(const [i,order] of orders.entries()){
    for(const name of order){
     assert.equal(await q.load(codes[name]),3,'production cumulative cycle '+(i+1)+' '+name);
     compare('production cumulative cycle '+(i+1)+' '+name,canonical[name],await q.snapshot());
     codes[name]=await q.exportCode();
    }
   }
   return codes;
  });
  for(const name of allNames){
   await session('stock',async q=>{
    assert.equal(await q.load(cumulative[name]),3,'production cumulative export '+name);
    compare('production cumulative export to fresh stock '+name,canonical[name],await q.snapshot());
   });
  }
  assert.equal(report.cases.length,cumulativeStart+32);
  assert.equal(report.cases.length,productionStart+76);
  report.cumulativeStatus=report.cases.slice(cumulativeStart).every(c=>c.status==='PASS')?'PASS':'DIFFERENCES';
  console.log(JSON.stringify({cumulativeStatus:report.cumulativeStatus,cumulativeCases:report.cases.length-cumulativeStart,cycles:3}));
  report.productionStatus=report.cases.slice(productionStart).every(c=>c.status==='PASS')?'PASS':'DIFFERENCES';
  console.log(JSON.stringify({productionStatus:report.productionStatus,productionCases:report.cases.length-productionStart,legacyDifferences:report.cases.slice(0,productionStart).filter(c=>c.status!=='PASS').length}));
  const differences=report.cases.filter(c=>c.status!=='PASS');
  if(differences.length){report.status='DIFFERENCES';throw Error(differences.map(c=>c.label+': '+c.differences.join(', ')).join('; '));}
  report.status='PASS';
 }catch(e){report.error=String(e);throw e;}
 finally{
  if(browser)await browser.close();
  for(const p of temps)fs.rmSync(p,{force:true});
  fs.writeFileSync(path.join(__dirname,'irc2-stock-compatibility-'+channel+'.json'),JSON.stringify(report,null,2));
 }
})().catch(e=>{console.error(e);process.exitCode=1});
