function textureInfo100(bytes,count){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const fmt=d.getUint32(52,true);
 return {fmt:({0:'RGBA8888',1:'ABGR8888',2:'RGB888',3:'BGR888',5:'I8',8:'A8',11:'ARGB8888',12:'BGRA8888',13:'DXT1',14:'DXT3',15:'DXT5',16:'BGRX8888',20:'DXT1 1-bit',22:'UV88'})[fmt]||String(fmt),
  w:d.getUint16(16,true),h:d.getUint16(18,true),count}
}
function statistics100(d){
 let zero=0,solid=0,min=255,max=0;
 for(let i=3;i<d.length;i+=4){
  const a=d[i];if(!a)zero++;if(a===255)solid++;
  min=Math.min(a,min);max=Math.max(a,max)
 }
 return {min,max,clear:zero,full:solid,partial:d.length/4-zero-solid}
}
function inspect100(host){
 const root=document.createElement('details');root.className='inspect100';root.translate=false;
 root.innerHTML='<summary><span data-w100="inspect"></span><small></small></summary><div class="inspectBody100"><div><select></select><p></p><label><span data-w100="frame"></span> <output></output><input type="range" min="1" value="1"></label><small></small></div><div class="swatches100"></div></div>';
 host.append(root);
 const sel=root.querySelector('select'),line=root.querySelector('p'),range=root.querySelector('input'),detail=root.querySelector('div small'),summary=root.querySelector('summary small'),counter=root.querySelector('output');
 const views=['source','alpha','result'].map(key=>{
  const f=document.createElement('figure'),cap=document.createElement('figcaption'),c=mk(144);
  cap.dataset.w100=key;f.append(c,cap);root.querySelector('.swatches100').append(f);return c
 });
 let layers=[],generation=0;
 const issue=l=>l.skip99?'refract':l.problem100;
 function show(next){
  layers=next?.layers||[];generation++;root.hidden=!layers.length;labels100(root);
  const count=layers.filter(l=>issue(l)||!l.vmt97).length;
  summary.textContent=' · '+layers.length+(count?'   ⚠ '+count:'');
  sel.ariaLabel=t100('inspect');
  sel.replaceChildren(...layers.map((l,i)=>new Option((i+1)+'  '+(issue(l)||!l.vmt97?'⚠ ':'')+(l.material||'—').split(/[\\/]/).pop(),String(i))));
  range.value=1;draw()
 }
 async function draw(){
  const my=++generation,l=layers[sel.selectedIndex];if(!root.open||!l)return;
  for(const c of views)c.getContext('2d').clearRect(0,0,c.width,c.height);
  const frames=l.sheets98?.flatMap(s=>s.frames)||[],n=frames.length||1;
  range.max=String(n);range.disabled=n<2;range.value=Math.min(n,Math.max(1,+range.value));counter.textContent=range.value+' / '+n;
  const note=issue(l),meta=l.info100;
  line.textContent=['VMT · '+(l.material||'—')+(!l.vmt97?' · '+t100(l.matIssue100||'missing'):''),
    'VTF · '+(l.tex100||'—'),note?t100(note):'',meta?[meta.fmt,meta.w+' × '+meta.h].join(' · '):''].filter(Boolean).join('\n');
  detail.textContent='';if(!l.image97||hidden99(l))return;
  try{
   const im=sprite97(l);if(im.decode)await im.decode();if(my!==generation||!root.open)return;
   const light=additive99(l,im),uv=frames[+range.value-1]?.rect||[0,0,1,1];
   const x=Math.max(0,Math.round(uv[0]*im.width)),y=Math.max(0,Math.round(uv[1]*im.height));
   const w=Math.max(1,Math.min(im.width-x,Math.round(uv[2]*im.width)-x)),h=Math.max(1,Math.min(im.height-y,Math.round(uv[3]*im.height)-y));
   if(w>1024||h>1024)throw Error();
   const c=mk(w,h),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,x,y,w,h,0,0,w,h);
   const image=ctx.getImageData(0,0,w,h),d=image.data,stats=statistics100(d),scale=144/Math.max(w,h);
   const paint=i=>views[i].getContext('2d').drawImage(c,(144-w*scale)/2,(144-h*scale)/2,w*scale,h*scale);
   paint(0);
   const gray=ctx.createImageData(w,h);
   for(let i=0;i<d.length;i+=4){const a=d[i+3];gray.data[i]=gray.data[i+1]=gray.data[i+2]=a;gray.data[i+3]=255}
   ctx.putImageData(gray,0,0);paint(1);
   shade99(d,[1,1,1],light,l.cut99||0);ctx.putImageData(image,0,0);paint(2);
   line.textContent+='\n'+t100(light?'added':'normal')+' · '+t100('atlas')+' '+im.width+' × '+im.height;
   detail.textContent='α '+stats.min+'–'+stats.max+' · '+['clear','partial','full'].map(k=>t100(k)+' '+(100*stats[k]/(w*h)).toFixed(1)+'%').join(' · ')
  }catch{if(my===generation)detail.textContent=t100('unsupported')}
 }
 root.ontoggle=draw;sel.onchange=()=>{range.value='1';draw()};range.oninput=draw;
 $('#language60').addEventListener('change',()=>{labels100(root);sel.ariaLabel=t100('inspect');draw()});show(null);
 return show
}
