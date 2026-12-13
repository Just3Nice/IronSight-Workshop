// Extract only catalog entries of known size. read94 verifies SHA-256 before parsing.
async function guns103(file){
 const read=async(p,n)=>{
  if(p<0||n<0||p+n>file.size)throw Error('ZIP');
  return new DataView(await file.slice(p,p+n).arrayBuffer())
 };
 const tail=await read(Math.max(0,file.size-65557),Math.min(file.size,65557));
 let e=tail.byteLength-22;
 while(e>=0&&(tail.getUint32(e,true)!==0x06054b50||e+22+tail.getUint16(e+20,true)!==tail.byteLength))e--;
 if(e<0||tail.getUint32(e+4,true))throw Error('ZIP');
 const count=tail.getUint16(e+10,true),size=tail.getUint32(e+12,true),start=tail.getUint32(e+16,true);
 if(count>20000||size>12*1024**2||start+size!==file.size-tail.byteLength+e)throw Error('ZIP');
 const cd=await read(start,size),names=new Map(rows94.map(r=>[r.file,r])),seen=new Set(),utf=new TextDecoder(),items=[];
 for(let i=0,p=0;i<count;i++){
  if(cd.getUint32(p,true)!==0x02014b50)throw Error('ZIP');
  const n=cd.getUint16(p+28,true),method=cd.getUint16(p+10,true),flag=cd.getUint16(p+8,true);
  const offset=cd.getUint32(p+42,true),length=cd.getUint32(p+20,true),bytes=cd.getUint32(p+24,true);
  const name=utf.decode(new Uint8Array(cd.buffer,p+46,n)).split(/[\\/]/).pop();
  p+=46+n+cd.getUint16(p+30,true)+cd.getUint16(p+32,true);
  const row=names.get(name);if(!row)continue;
  if(seen.has(name)||flag&1||![0,8].includes(method)||length>row.bytes+65536||bytes!==row.bytes)throw Error(name);
  seen.add(name);items.push({name,offset,method,length,bytes})
 }
 if(!items.length)throw Error('ZIP');
 const files=[];
 for(const {name,offset,method,length,bytes} of items){
  const h=await read(offset,30),pos=offset+30+h.getUint16(26,true)+h.getUint16(28,true);
  if(h.getUint32(0,true)!==0x04034b50||h.getUint16(8,true)!==method||pos+length>start)throw Error(name);
  let data=file.slice(pos,pos+length);
  if(method){
   const reader=data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   const parts=[];let total=0;
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    if((total+=value.length)>bytes){await reader.cancel();throw Error(name)}
    parts.push(value)
   }
   data=new Blob(parts)
  }
  if(data.size!==bytes)throw Error(name);
  files.push(new File([data],name))
 }
 return files
}
