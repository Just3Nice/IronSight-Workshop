const atlas97=new Map(),materials97=new Map(),textures97=new Map();
function sprite97(l){
 const type=style97(l),key=l.image97||type;
 if(atlas97.has(key))return atlas97.get(key);
 if(atlas97.size>=80)atlas97.delete(atlas97.keys().next().value);
 if(l.image97&&/^data:image\/(webp|png);base64,/.test(l.image97)){
  const img=new Image();img.src=l.image97;atlas97.set(key,img);return img
 }
 const c=mk(128),x=c.getContext('2d'),im=x.createImageData(128,128);
 for(let i=0;i<16384;i++){
  const a=(i%128-63.5)/64,b=((i>>7)-63.5)/64,r=Math.hypot(a,b),w=Math.atan2(b,a),noise=.55+.2*Math.sin(11*a+8*b+1.7*Math.cos(15*b))+.13*Math.cos(19*a-11*b)+.09*Math.sin(31*b+39*a);
  let k=Math.exp(-4*r*r)*(1-r*r);
  if(type==='ring')k=.75*Math.exp(-490*(r-.67)**2)+.22*Math.exp(-65*(r-.67)**2);
  if(type==='mist')k=noise*(1-r*r)**2;
  if(type==='star')k=(.9*Math.exp(-r*21*Math.abs(Math.sin(2*w)))+.45*Math.exp(-10*r*r))*(1-r)**2;
  if(type==='flame')k=Math.exp(-7*(a+.12*Math.sin(6*b))**2-2*b*b)*(.55+noise)*(1-r);
  im.data.set([255,255,255,r>=1?0:k*255],i*4)
 }
 x.putImageData(im,0,0);atlas97.set(key,c);return c
}
function match97(map,key){
 const n=norm97(key);return map.has(n)?map.get(n):map.get(n.split('/').pop())
}
function styleSpec97(spec){
 return {...spec,layers:spec.layers.map(l=>{
  const mat=match97(materials97,l.material);
  const tex=mat?.tex||l.material,file=mat?.skip?undefined:match97(textures97,tex);
  return {...l,tex100:file?.webkitRelativePath||tex,matIssue100:mat===null?'ambiguous':undefined,
   problem100:mat?.skip||file?undefined:file===null?'ambiguous':'missing',add97:mat?.add??style97(l)!=='mist',cut99:mat?.cut||0,skip99:!!mat?.skip,
   gain97:mat?.gain||1,image97:file,vmt97:!!mat}
 })}
}
async function importFiles97(files,progress){
 let bad=0,n=0;const m=new Map(),t=new Map();
 for(const f of files){
  if(!/\.vm[t]$|\.vtf$/i.test(f.name))continue;
  try{
   if(f.size>32*1024**2)throw Error();
   const key=norm97(f.webkitRelativePath||f.name),alias=norm97(f.name);
   let obj,map;
   if(/\.vmt$/i.test(f.name)){map=m;obj=vmt97(await f.text())}
   else{
    map=t;obj=f
   }
   map.set(key,obj);if(!map.has(alias))map.set(alias,obj);else if(alias!==key)map.set(alias,null);
   if(++n%20===0){progress(n);await new Promise(done=>setTimeout(done,0))}
  }catch{bad++}
 }
 if(m.size){materials97.clear();for(const [k,v] of m)materials97.set(k,v)}
 if(t.size){textures97.clear();for(const [k,v] of t)textures97.set(k,v)}
 return {bad,n}
}

// Old .workshop files include the atlas but may not have the Sprite render mode.
// Detect opaque black backing once per old image, never key out translucent smoke.
const mattes99=new WeakMap();
function hasMatte99(data,w,h){
 let dark=0,edge=0,peak=0;
 if(w<4||h<4)return false;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  if(data[i+3]!==255)return false;
  const v=Math.max(data[i],data[i+1],data[i+2]);
  peak=Math.max(v,peak);
  if(!x||!y||x===w-1||y===h-1){edge++;if(v<14)dark++}
 }
 return peak>40&&dark>=.6*edge
}
function additive99(l,im){
 if(l.add97!==false)return true;
 if(!l.image97||l.cut99!=null)return false;
 if(!mattes99.has(im)){
  const w=Math.min(768,im.width),h=Math.min(768,im.height),c=mk(w,h),x=c.getContext('2d',{willReadFrequently:true});
  x.drawImage(im,0,0,w,h);mattes99.set(im,hasMatte99(x.getImageData(0,0,w,h).data,w,h));c.width=0
 }
 return mattes99.get(im)
}
function hidden99(l){
 // Old versions sometimes displayed a refractive normal map as a solid card.
 return l.skip99??(l.vmt97&&/(?:^|\/)(?:effect_mask|nothing2|bombinomicon_distortion)$/.test(norm97(l.material)))
}
// Canvas ImageData stores straight RGBA. Keep premultiplied radiance but only
// accumulate coverage where there is actual light, including after tinting.
function shade99(d,tint,light,cut){
 const [r,g,b]=tint;
 for(let i=0;i<d.length;i+=4){
  const a=d[i+3];
  if(!a||a<255*cut){d[i]=d[i+1]=d[i+2]=d[i+3]=0;continue}
  const R=d[i]*r,G=d[i+1]*g,B=d[i+2]*b;
  if(!light){d[i]=R;d[i+1]=G;d[i+2]=B;continue}
  const v=Math.max(d[i],d[i+1],d[i+2]),t=a>=254?Math.max(0,Math.min(1,(v-4)/8)):1;
  const energy=a/255*t*t*(3-2*t),coverage=Math.min(255,Math.max(R,G,B)*energy);
  const k=coverage>0?255*energy/coverage:0;
  d[i]=R*k;d[i+1]=G*k;d[i+2]=B*k;d[i+3]=coverage
 }
}
