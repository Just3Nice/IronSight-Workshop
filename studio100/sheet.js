function sheet98(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=i=>d.getUint32(i,true),f=i=>d.getFloat32(i,true);
 if(u(8)<3||u(68)>128)return [];
 for(let i=0;i<u(68);i++){
  if((u(80+i*8)&0xffffff)!==16)continue;
  let p=u(84+i*8),end=p+4+u(p),version=u(p+4),n=u(p+8);p+=12;
  if(end>bytes.length||version>1||n>1024)throw Error('SHEET');
  const list=[];
  for(let j=0;j<n;j++){
   const id=u(p),clamp=!!u(p+4),count=u(p+8),frames=[];p+=16;
   if(count>4096||p+count*(version?68:20)>end)throw Error('Frames');
   let total=0;
   for(let z=0;z<count;z++){
    let delay=f(p);total+=delay>0&&Number.isFinite(delay)?delay:1;
    let rect=[f(p+4),f(p+8),f(p+12),f(p+16)];
    if(!rect.every(Number.isFinite))throw Error('UV');
    frames.push({rect,end:total});p+=version?68:20
   }
   if(frames.length)list.push({id,clamp,total,frames})
  }
  return list
 }
 return []
}
const rect98=[0,0,1,1];
function frame98(l,age,phase,seed){
 const sheets=l.sheets98;if(!sheets?.length)return rect98;
 const id=(l.seq98||0)+Math.floor(seed*(1+Math.max(0,(l.last98||0)-(l.seq98||0))));
 const seq=sheets.find(x=>x.id===id)||sheets[0];
 const rate=l.rate98||0;
 const time=seq.native&&!rate?age*12:l.fit98?phase*seq.total:l.fps98?age*rate*seq.total/seq.frames.length:age*rate*seq.total;
 const t=seq.clamp?Math.min(time,seq.total):time%seq.total;
 return (seq.frames.find(x=>x.end>t)||seq.frames.at(-1)).rect
}
const decoded98=new Map();
async function texture98(file){
 if(decoded98.has(file))return decoded98.get(file);
 const bytes=new Uint8Array(await file.arrayBuffer()),sheets98=sheet98(bytes);
 const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),W=head.getUint16(16,true),H=head.getUint16(18,true);
 const count=sheets98.length?1:Math.max(1,Math.min(64,head.getUint16(24,true))),cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);
 const scale=Math.min(1,(sheets98.length||count>1?768:256)/Math.max(W*cols,H*rows)),w=Math.max(1,W*scale|0),h=Math.max(1,H*scale|0),c=mk(cols*w,rows*h),frames=[];
 if(!W||!H||W>4096||H>4096)throw Error('VTF');
 const full=mk(W,H);
 for(let i=0;i<count;i++){
  const {data}=vtf97(bytes,i),x=i%cols,y=Math.floor(i/cols);
  full.getContext('2d').putImageData(new ImageData(data,W,H),0,0);
  c.getContext('2d').drawImage(full,x*w,y*h,w,h);
  frames.push({end:i+1,rect:[(x+.002)/cols,(y+.002)/rows,(x+.998)/cols,(y+.998)/rows]})
 }
 full.width=0;
 if(count>1)sheets98.push({id:0,clamp:false,total:count,frames,native:true});
 const entry={info100:textureInfo100(bytes,count),image97:c.toDataURL('image/webp',.94),sheets98};
 if(decoded98.size>=36)decoded98.delete(decoded98.keys().next().value);
 decoded98.set(file,entry);return entry
}
async function prepare98(spec,valid){
 const result=styleSpec97(spec);let failures=0;
 for(const layer of result.layers){
  const file=layer.image97;delete layer.image97;
  if(!valid())return null;
  if(file)try{Object.assign(layer,await texture98(file))}catch{layer.problem100='unsupported';failures++}
 }
 return {result,failures}
}
