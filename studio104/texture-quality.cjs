'use strict';
function createTextureQuality104(){
 const check=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function options(o={}){const filter=o.filter??'nearest',padding=o.padding??0;check(['nearest','bilinear'].includes(filter)&&Number.isInteger(padding)&&padding>=0&&padding<=8,'quality options');check(o.seamBlend===undefined||typeof o.seamBlend==='boolean','seam option');return {filter,padding,...(o.seamBlend===true?{seamBlend:true}:{})}}
 const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4},srgb=x=>Math.round(255*clamp(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,0,1));
 function sample(c,u,v,filter){const at=(x,y)=>c.data.subarray((clamp(y,0,c.height-1)*c.width+clamp(x,0,c.width-1))*4,(clamp(y,0,c.height-1)*c.width+clamp(x,0,c.width-1))*4+4);
  if(filter==='nearest'||c.kind==='auxiliary')return at(Math.floor(u*c.width),Math.floor(v*c.height));
  const x=u*c.width-.5,y=v*c.height-.5,ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy,ps=[at(ix,iy),at(ix+1,iy),at(ix,iy+1),at(ix+1,iy+1)],ws=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];
  // A Workshop coefficient is admissible only when every contributing sample
  // is opaque and above the shader Z floor. Rounding must not hide invalid input.
  if(c.kind==='workshopNormal'&&ps.some((p,i)=>ws[i]>0&&(p[3]!==255||p[2]<153)))return Uint8Array.of(0,0,0,0);
  const sum=f=>ps.reduce((s,p,i)=>s+f(p)*ws[i],0),alpha=sum(p=>p[3]/255);
  // Color/emissive/decal: linear-light premultiplied interpolation, not sRGB byte mixing.
  if(['baseColor','emissive','decal'].includes(c.kind))return Uint8Array.from([0,1,2].map(k=>alpha>1e-9?srgb(sum(p=>lin(p[k])*p[3]/255)/alpha):0).concat(Math.round(alpha*255)));
  return Uint8Array.from([0,1,2,3].map(k=>Math.round(sum(p=>p[k]))));
 }
 // Bounded multi-source dilation only into unoccupied atlas pixels. Equal-distance
 // conflicting owners/colors become barriers, not arbitrary winner pixels.
 function pad(data,coverage,occupied,owners,w,h,radius){
  const n=w*h;check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=2048&&h<=1024&&n<=1048576&&data.length===4*n&&coverage.length===n&&occupied.length===n&&owners.length===n&&Number.isInteger(radius)&&radius>=0&&radius<=8,'padding dimensions');
  const result=new Uint8Array(data),mask=new Uint8Array(n),seed=new Int32Array(n).fill(-1),blocked=new Uint8Array(n);let frontier=[];
  for(let i=0;i<n;i++)if(coverage[i]){check(occupied[i]===1,'coverage outside occupied');seed[i]=i;frontier.push(i)}
  let count=0,conflicts=0;
  for(let step=1;step<=radius&&frontier.length;step++){const proposals=new Map();for(const p of frontier){const x=p%w,y=Math.floor(p/w);for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){if(q<0||occupied[q]||seed[q]>=0||blocked[q])continue;const s=seed[p],old=proposals.get(q);if(old===undefined)proposals.set(q,s);else if(old>=0&&(owners[old]!==owners[s]||data.subarray(old*4,old*4+4).some((v,k)=>v!==data[s*4+k])))proposals.set(q,-1)}}
   frontier=[];for(const [q,s] of proposals){if(s<0){blocked[q]=1;conflicts++;continue}seed[q]=s;mask[q]=1;result.set(data.subarray(s*4,s*4+4),q*4);frontier.push(q);count++}
  }
  return {data:result,paddingMask:mask,paddedTexels:count,paddingConflicts:conflicts,conflictMask:blocked}
 }
 // Only exact coincident position edges within one target part, two incident
 // triangles, matched normals, and different UV. No geometric welding or hard-edge averaging.
 function seamPairs(target,w,h,geo){const edges=new Map(),pairs=[],seen=new Set();let edgeCount=0,ambiguous=0,skipped=0;
  const key=v=>v.map(x=>Object.is(x,-0)?0:x).join(','),get=(p,k,i,n)=>p[k].slice(i*n,i*n+n),same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=1e-8);
  for(const [owner,p] of target.parts.entries())for(let i=0;i<p.idx.length;i+=3){const tr=p.idx.slice(i,i+3);for(let j=0;j<3;j++){let a=tr[j],b=tr[(j+1)%3],c=tr[(j+2)%3];let ka=key(get(p,'pos',a,3)),kb=key(get(p,'pos',b,3));if(ka===kb)continue;if(ka>kb){[a,b]=[b,a];[ka,kb]=[kb,ka]}const k=owner+'|'+ka+'|'+kb,e={owner,a:get(p,'uv',a,2),b:get(p,'uv',b,2),c:get(p,'uv',c,2),na:get(p,'nrm',a,3),nb:get(p,'nrm',b,3)};let v=edges.get(k);if(!v){v=[];edges.set(k,v)}if(v.length<3)v.push(e);check(++edgeCount<=750000,'seam edge budget')}}
  const at=(e,t)=>{const uv=e.a.map((v,k)=>v+(e.b[k]-v)*t),dx=(e.c[0]-uv[0])*w,dy=(e.c[1]-uv[1])*h,d=Math.hypot(dx,dy);if(d<1e-8)return -1;const step=Math.min(.9/d,.5),x=clamp(Math.floor(uv[0]*w+dx*step),0,w-1),y=clamp(Math.floor(uv[1]*h+dy*step),0,h-1),i=y*w+x;return (geo.coverage?geo.coverage[i]===1:geo.status[i]===1)&&geo.correspondence.part[i]===e.owner?i:-1};
  let seams=0;for(const es of edges.values()){if(es.length>2){ambiguous++;continue}if(es.length!==2)continue;const [a,b]=es;if(same(a.a,b.a)&&same(a.b,b.b))continue;if(!same(a.na,b.na)||!same(a.nb,b.nb)){skipped++;continue}seams++;const steps=Math.min(256,Math.max(1,Math.ceil(Math.max(Math.hypot((a.b[0]-a.a[0])*w,(a.b[1]-a.a[1])*h),Math.hypot((b.b[0]-b.a[0])*w,(b.b[1]-b.a[1])*h)))));for(let j=0;j<steps;j++){const t=(j+.5)/steps,x=at(a,t),y=at(b,t);if(x<0||y<0||x===y)continue;const lo=Math.min(x,y),hi=Math.max(x,y),k=lo+':'+hi;if(seen.has(k))continue;seen.add(k);pairs.push([lo,hi]);check(pairs.length<=262144,'seam sample budget')}}
  const counts=new Map();for(const [a,b] of pairs){counts.set(a,(counts.get(a)||0)+1);counts.set(b,(counts.get(b)||0)+1)}
  return {seams,ambiguous,skipped,pairs:pairs.filter(([a,b])=>counts.get(a)===1&&counts.get(b)===1),conflictingSamples:pairs.filter(([a,b])=>counts.get(a)!==1||counts.get(b)!==1).length}
 }
 function blendSeams(data,coverage,seams,kind){let count=0,before=0,after=0;const eligible=['baseColor','emissive','roughness','metallic','ao','height','mask'].includes(kind);if(!eligible)return {appliedPairs:0,meanBefore:null,meanAfter:null,skippedKind:true};for(const [a,b] of seams.pairs){if(!coverage[a]||!coverage[b]||data[a*4+3]!==255||data[b*4+3]!==255)continue;for(let k=0;k<3;k++){const x=data[a*4+k],y=data[b*4+k],v=['baseColor','emissive'].includes(kind)?srgb((lin(x)+lin(y))/2):Math.round((x+y)/2);before+=Math.abs(x-y);data[a*4+k]=data[b*4+k]=v;after+=Math.abs(data[a*4+k]-data[b*4+k])}count++}return {appliedPairs:count,meanBefore:count?before/(count*3):null,meanAfter:count?after/(count*3):null,skippedKind:false}}
 // Every core row has a radius-row halo on both sides. Dilation travels
 // at most one pixel per step; therefore halo edges cannot alter the core.
 // Earlier padded rows never become seeds (coverage remains unchanged).
 // Borrowed scratch is private to one sequential bake. Every texel is
 // queued at most once; proposals use -2 (unset), -1 (conflict), or seed index.
 // Total scratch: 23 bytes/halo texel, within existing 24-byte estimate.
 function createBandPadding(w,h,radius,rows=128){
  check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=2048&&h<=2048&&Number.isInteger(rows)&&rows>=1&&rows<=128&&Number.isInteger(radius)&&radius>=0&&radius<=8,'band padding dimensions');
  const capacity=w*Math.min(rows+2*radius,h),n=w*h;
  const result=new Uint8Array(capacity*4),mask=new Uint8Array(capacity),seed=new Int32Array(capacity),blocked=new Uint8Array(capacity),proposals=new Int32Array(capacity),queue=new Int32Array(capacity),touched=new Int32Array(capacity),occupied=new Uint8Array(capacity);
  let passes=0,calls=0;
  function apply(data,coverage,status,owners,outputMask){
   check(data.length===4*n&&coverage.length===n&&status.length===n&&owners.length===n&&outputMask.length===n,'band padding dimensions');
   let count=0,conflicts=0;calls++;outputMask.fill(0);if(!radius)return {data,paddingMask:outputMask,paddedTexels:0,paddingConflicts:0};
   for(let start=0;start<h;start+=rows){
    const end=Math.min(h,start+rows),lo=Math.max(0,start-radius),hi=Math.min(h,end+radius),a=lo*w,len=(hi-lo)*w,c=(start-lo)*w,d=(end-lo)*w;
    passes++;result.set(data.subarray(a*4,(a+len)*4));mask.fill(0,0,len);seed.fill(-1,0,len);blocked.fill(0,0,len);proposals.fill(-2,0,len);
    let head=0,tail=0,nt=0;
    for(let i=0;i<len;i++){occupied[i]=status[a+i]?1:0;if(coverage[a+i]){check(occupied[i]===1,'coverage outside occupied');seed[i]=i;queue[tail++]=i}}
    function offer(q,s){
     if(q<0||q>=len||occupied[q]||seed[q]>=0||blocked[q])return;
     const old=proposals[q];
     if(old===-2){proposals[q]=s;touched[nt++]=q}
     else if(old>=0){const x=(a+old)*4,y=(a+s)*4;if(owners[a+old]!==owners[a+s]||data[x]!==data[y]||data[x+1]!==data[y+1]||data[x+2]!==data[y+2]||data[x+3]!==data[y+3])proposals[q]=-1}
    }
    for(let step=1;step<=radius&&head<tail;step++){
     const stop=tail;nt=0;
     while(head<stop){const p=queue[head++],x=p%w,s=seed[p];if(x>0)offer(p-1,s);if(x<w-1)offer(p+1,s);if(p>=w)offer(p-w,s);if(p+w<len)offer(p+w,s)}
     for(let j=0;j<nt;j++){const q=touched[j],s=proposals[q];proposals[q]=-2;if(s<0){blocked[q]=1;continue}seed[q]=s;mask[q]=1;const src=(a+s)*4;result.set(data.subarray(src,src+4),q*4);queue[tail++]=q}
    }
    data.set(result.subarray(c*4,d*4),start*w*4);outputMask.set(mask.subarray(c,d),start*w);
    for(let i=c;i<d;i++){count+=mask[i];conflicts+=blocked[i]}
   }
   return {data,paddingMask:outputMask,paddedTexels:count,paddingConflicts:conflicts}
  }
  return {apply,stats:()=>({capacity,allocations:8,bytes:23*capacity,passes,calls})}
 }
 function padBanded(data,coverage,status,owners,w,h,radius,mask,rows=128){
  return createBandPadding(w,h,radius,rows).apply(data,coverage,status,owners,mask)
 }
 // Explicit CPU mip preview, not GPU-generated mipmaps or engine LOD.
 // Integrate all source pixels, including odd edge dimensions.
 const linearLUT=Float64Array.from({length:256},(_,i)=>lin(i));
 function mipPreview(channel,level){
  let {width:w,height:h,data,kind}=channel;check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=2048&&h<=2048&&data instanceof Uint8Array&&data.length===w*h*4,'mip dimensions');check(['baseColor','emissive','decal','normal','workshopNormal','roughness','metallic','ao','height','mask','auxiliary'].includes(kind),'mip kind');const maxLevel=Math.floor(Math.log2(Math.max(w,h)));check(Number.isInteger(level)&&level>=0&&level<=maxLevel,'mip level');
  const color=['baseColor','emissive','decal'].includes(kind),normal=kind==='normal',nearest=kind==='auxiliary';for(let step=0;step<level;step++){const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),out=new Uint8Array(nw*nh*4);
   for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){const x0=x*w/nw,x1=(x+1)*w/nw,y0=y*h/nh,y1=(y+1)*h/nh,i=(y*nw+x)*4;
    if(nearest){const j=(Math.min(h-1,Math.floor((y0+y1)/2))*w+Math.min(w-1,Math.floor((x0+x1)/2)))*4;out.set(data.subarray(j,j+4),i);continue}
    let a=0,r=0,g=0,b=0;for(let sy=Math.floor(y0);sy<Math.ceil(y1);sy++)for(let sx=Math.floor(x0);sx<Math.ceil(x1);sx++){const weight=Math.max(0,Math.min(x1,sx+1)-Math.max(x0,sx))*Math.max(0,Math.min(y1,sy+1)-Math.max(y0,sy)),j=(sy*w+sx)*4,wa=weight*data[j+3]/255;a+=wa;if(color){r+=linearLUT[data[j]]*wa;g+=linearLUT[data[j+1]]*wa;b+=linearLUT[data[j+2]]*wa}else if(normal){r+=(data[j]/127.5-1)*wa;g+=(data[j+1]/127.5-1)*wa;b+=(data[j+2]/127.5-1)*wa}else{r+=data[j]*wa;g+=data[j+1]*wa;b+=data[j+2]*wa}}
    out[i+3]=Math.round(255*a/((x1-x0)*(y1-y0)));if(a<=1e-12)continue;
    if(color){out[i]=srgb(r/a);out[i+1]=srgb(g/a);out[i+2]=srgb(b/a)}
    else if(normal){const norm=Math.hypot(r,g,b);if(norm<=a*.01){out[i]=128;out[i+1]=128;out[i+2]=255}else{out[i]=Math.round(127.5*(1+r/norm));out[i+1]=Math.round(127.5*(1+g/norm));out[i+2]=Math.round(127.5*(1+b/norm))}}
    else{out[i]=Math.round(r/a);out[i+1]=Math.round(g/a);out[i+2]=Math.round(b/a)}
   }data=out;w=nw;h=nh
  }return {width:w,height:h,data,level,maxLevel,filter:nearest?'nearest (unknown auxiliary semantics)':color?'linear-light premultiplied area':normal?'alpha-weighted renormalized normal':kind==='workshopNormal'?'alpha-weighted coefficient area (experimental)':'alpha-weighted scalar area'}
 }
 // Resolution is the height of one UV column. Never silently squash a 2:1 atlas.
 function atlasDimensions(columns,resolution){check(columns===1||columns===2,'atlas columns');check(Number.isInteger(resolution)&&resolution>=1&&resolution<=2048&&columns*resolution<=2048,'atlas resolution');return {width:columns*resolution,height:resolution,columns}}
 return {options,sample,pad,padBanded,createBandPadding,seamPairs,blendSeams,mipPreview,atlasDimensions}
}
const TextureQuality104=createTextureQuality104();
if(typeof module!=='undefined')module.exports=TextureQuality104;
