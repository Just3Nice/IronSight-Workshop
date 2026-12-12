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
 const n=norm97(key);return map.get(n)||map.get(n.split('/').pop())
}
function styleSpec97(spec){
 return {...spec,layers:spec.layers.map(l=>{
  const mat=match97(materials97,l.material);
  return {...l,add97:mat?.add??style97(l)!=='mist',gain97:mat?.gain||1,image97:match97(textures97,mat?.tex||l.material),vmt97:!!mat}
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
    if(t.size>=1024)throw Error();
    const {W,H,data}=vtf97(new Uint8Array(await f.arrayBuffer())),full=mk(W,H),scale=Math.min(1,192/Math.max(W,H)),c=mk(Math.max(1,W*scale|0),Math.max(1,H*scale|0));
    full.getContext('2d').putImageData(new ImageData(data,W,H),0,0);
    c.getContext('2d').drawImage(full,0,0,c.width,c.height);full.width=0;map=t;obj=c.toDataURL('image/webp',.94)
   }
   map.set(key,obj);if(!map.has(alias))map.set(alias,obj);else if(alias!==key)map.set(alias,null);
   if(++n%20===0){progress(n);await new Promise(done=>setTimeout(done,0))}
  }catch{bad++}
 }
 if(m.size){materials97.clear();for(const [k,v] of m)materials97.set(k,v)}
 if(t.size){textures97.clear();for(const [k,v] of t)textures97.set(k,v)}
 return {bad,n}
}
