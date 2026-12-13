const zipCRC98=Uint32Array.from({length:256},(_,x)=>{for(let i=0;i<8;i++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x});
async function readZip98(file){
 const read=async(p,n)=>{if(p<0||n<0||p+n>file.size)throw Error('ZIP');return new DataView(await file.slice(p,p+n).arrayBuffer())};
 const end=await read(file.size-22,22),count=end.getUint16(10,true),size=end.getUint32(12,true),start=end.getUint32(16,true);
 if(end.getUint32(0,true)!==0x06054b50||count>20000||size>12*1024**2||size+start!==file.size-22)throw Error('ZIP');
 const cd=await read(start,size),files=[],utf=new TextDecoder(),seen=new Set();
 for(let i=0,p=0;i<count;i++){
  if(cd.getUint32(p,true)!==0x02014b50||cd.getUint16(p+10,true)||cd.getUint16(p+8,true)&1)throw Error('ZIP');
  const crc=cd.getUint32(p+16,true),n=cd.getUint32(p+24,true),off=cd.getUint32(p+42,true),len=cd.getUint16(p+28,true);
  const path=utf.decode(new Uint8Array(cd.buffer,p+46,len));
  p+=46+len+cd.getUint16(p+30,true)+cd.getUint16(p+32,true);
  if(!/^(particles\/.+\.pcf|materials\/.+\.vm[t]|materials\/.+\.vtf)$/i.test(path))continue;
  if(seen.has(path)||n>32*1024**2||path.includes('..'))throw Error('ZIP');
  seen.add(path);
  const arrayBuffer=async()=>{
   const h=await read(off,30),pos=off+30+h.getUint16(26,true)+h.getUint16(28,true);
   if(h.getUint32(0,true)!==0x04034b50||pos+n>start)throw Error('ZIP');
   const b=(await read(pos,n)).buffer;let x=-1;
   for(const v of new Uint8Array(b))x=(x>>>8)^zipCRC98[(x^v)&255];
   if((~x>>>0)!==crc)throw Error('CRC32');
   return b
  };
  files.push({name:path.split('/').pop(),webkitRelativePath:path,size:n,arrayBuffer,text:async()=>utf.decode(await arrayBuffer())})
 }
 if(!files.length)throw Error('ZIP');
 return files
}
