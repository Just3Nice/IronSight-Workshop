'use strict';
// Same Canvas 2D layer operations as Workshop composite/inkSource/layerFilter.
// Transparent background: this snapshot contains captured raster layers, not the game's base.
const HeightColorReview104=(()=>{
 function compose(w,h,outputs,manifest,columns=1,resolutionLimit=256){
  const check=(v,m)=>{if(!v)throw Error(m)};
  check([1,2].includes(columns)&&Number.isInteger(h)&&h>=1&&[256,512].includes(resolutionLimit)&&h<=resolutionLimit&&w===h*columns&&Array.isArray(manifest)&&manifest.length>=1&&manifest.length<=3&&Array.isArray(outputs)&&outputs.length<=9,'color review budget');
  const n=w*h,byId=new Map(outputs.map(o=>[o.id,o]));
  check(byId.size===outputs.length,'duplicate color output');
  const canvas=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const dst=canvas(),src=canvas(),maskCanvas=canvas(),ctx=dst.getContext('2d'),sc=src.getContext('2d'),mc=maskCanvas.getContext('2d');
  check(ctx&&sc&&mc&&typeof ctx.filter==='string','Canvas filter unavailable');
  const covered=new Uint8Array(n).fill(1);
  const get=(id,kind)=>{const o=byId.get(id);check(o?.kind===kind&&o.width===w&&o.height===h&&o.data instanceof Uint8Array&&o.data.length===4*n&&o.coverage instanceof Uint8Array&&o.coverage.length===n&&o.coverage.every(v=>v<=1),'invalid color map '+id);return o};
  let layers=0;
  for(const l of manifest){
   const visible=l.visible??true,opacity=l.opacity??100,blend=l.blend??'source-over',tone=l.tone??{};
   check(typeof visible==='boolean'&&Number.isFinite(opacity)&&opacity>=0&&opacity<=100,'invalid color layer');
   check(['source-over','multiply','screen','overlay','soft-light','difference'].includes(blend),'unsupported blend');
   const limits={h:[-180,180],s:[0,250],b:[0,200],c:[0,200]};
   check(tone&&typeof tone==='object'&&!Array.isArray(tone)&&Object.entries(tone).every(([k,v])=>Object.hasOwn(limits,k)&&Number.isInteger(v)&&v>=limits[k][0]&&v<=limits[k][1]),'invalid tone');
   if(!visible||!opacity)continue;
   const color=get(l.id,'baseColor'),mask=l.maskId&&!l.bypass?get(l.maskId,'mask'):null;
   // Do not trust padding or absent samples; all visible layer inputs must be covered.
   for(let i=0;i<n;i++)if(!color.coverage[i]||(mask&&!mask.coverage[i]))covered[i]=0;
   sc.globalCompositeOperation='source-over';sc.clearRect(0,0,w,h);sc.putImageData(new ImageData(new Uint8ClampedArray(color.data),w,h),0,0);
   if(mask){
    const bytes=new Uint8ClampedArray(n*4);
    for(let i=0;i<n;i++)if(mask.coverage[i]){const j=i*4;check(mask.data[j]===mask.data[j+1]&&mask.data[j]===mask.data[j+2]&&mask.data[j+3]===255,'invalid baked mask');bytes[j+3]=mask.data[j]}
    mc.putImageData(new ImageData(bytes,w,h),0,0);
    sc.globalCompositeOperation=l.inverted?'destination-in':'destination-out';sc.drawImage(maskCanvas,0,0);sc.globalCompositeOperation='source-over';
   }
   const {h:angle=0,s=100,b=100,c=100}=tone;
   ctx.globalAlpha=opacity/100;ctx.globalCompositeOperation=blend;
   check(ctx.globalCompositeOperation===blend,'Canvas blend unavailable');
   ctx.filter=l.tone==null?'none':'hue-rotate('+angle+'deg) saturate('+s+'%) brightness('+b+'%) contrast('+c+'%)';
   check(l.tone==null||ctx.filter!=='none','Canvas tone unavailable');
   ctx.drawImage(src,0,0);layers++;
  }
  const data=new Uint8Array(ctx.getImageData(0,0,w,h).data);
  let pixels=0;
  for(let i=0;i<n;i++){if(!covered[i])data.fill(0,i*4,i*4+4);else if(data[i*4+3])pixels++}
  return {data,coverage:covered,pixels,layers,width:w,height:h};
 }
 return {compose};
})();
if(typeof module!=='undefined')module.exports=HeightColorReview104;
