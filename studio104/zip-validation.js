// Candidate: ZIP validation for the local Workshop catalog. read94 still verifies SHA-256.
async function guns103(file){
 const fail=(code,name='')=>{throw Error('ZIP_'+code+(name?': '+name:''))};
 const limit=1024**3;
 if(!Number.isSafeInteger(file.size)||file.size<22||file.size>2*limit)fail('SIZE');
 const read=async(p,n)=>{
  if(!Number.isSafeInteger(p)||!Number.isSafeInteger(n)||p<0||n<0||p+n>file.size)fail('BOUNDS');
  return new DataView(await file.slice(p,p+n).arrayBuffer());
 };
 const u16=(v,p)=>v.getUint16(p,true),u32=(v,p)=>v.getUint32(p,true);
 const utf=new TextDecoder('utf-8',{fatal:true});
 const raw=(v,p,n)=>new Uint8Array(v.buffer,v.byteOffset+p,n);
 const decode=(v,p,n)=>{try{return utf.decode(raw(v,p,n))}catch{fail('ENCODING')}};
 const safe=name=>{const pieces=name.split('/');if(pieces.at(-1)==='')pieces.pop();return pieces.length>0&&pieces.every(x=>x&&x!=='.'&&x!=='..'&&!/[\x00-\x1f\x7f\\:]/.test(x))};
 const tail=await read(Math.max(0,file.size-65557),Math.min(file.size,65557));
 let e=tail.byteLength-22;
 while(e>=0&&(u32(tail,e)!==0x06054b50||e+22+u16(tail,e+20)!==tail.byteLength))e--;
 if(e<0||u32(tail,e+4)||u16(tail,e+8)!==u16(tail,e+10))fail('EOCD');
 const count=u16(tail,e+10),size=u32(tail,e+12),start=u32(tail,e+16);
 if(!count||count>20000||size>12*1024**2||start+size!==file.size-tail.byteLength+e)fail('DIRECTORY');
 const cd=await read(start,size),names=new Map(rows94.map(r=>[r.file,r])),seen=new Set(),items=[];
 let p=0,totalExpected=0;
 for(let i=0;i<count;i++){
  if(p+46>size||u32(cd,p)!==0x02014b50)fail('CENTRAL_HEADER');
  const n=u16(cd,p+28),extra=u16(cd,p+30),comment=u16(cd,p+32),end=p+46+n+extra+comment;
  if(!n||end>size||u16(cd,p+34))fail('CENTRAL_LENGTH');
  const method=u16(cd,p+10),flag=u16(cd,p+8),crc=u32(cd,p+16),length=u32(cd,p+20),bytes=u32(cd,p+24),offset=u32(cd,p+42);
  const path=decode(cd,p+46,n),pathBytes=raw(cd,p+46,n).slice();p=end;
  if(!safe(path))fail('PATH',path.slice(0,120));
  const name=path.split('/').pop(),row=names.get(name);if(!row)continue;
  if(seen.has(name))fail('DUPLICATE',name);
  if(flag&~(method===8?0x80e:0x808)||![0,8].includes(method))fail('METHOD_FLAGS',name);
  if(!Number.isSafeInteger(row.bytes)||row.bytes<=0||bytes!==row.bytes||length>bytes+65536||(method===0&&length!==bytes))fail('ENTRY_SIZE',name);
  if((totalExpected+=bytes)>limit)fail('TOTAL_SIZE');
  seen.add(name);items.push({name,pathBytes,offset,method,flag,crc,length,bytes});
 }
 if(p!==size||!items.length)fail('DIRECTORY_COUNT');
 // Validate all selected local records before allocating decompressed files.
 const spans=[];
 for(const item of items){
  const {name,pathBytes,offset,method,flag,crc,length,bytes}=item;
  if(offset+30>start)fail('LOCAL_BOUNDS',name);
  const h=await read(offset,30),n=u16(h,26),extra=u16(h,28),pos=offset+30+n+extra;
  if(u32(h,0)!==0x04034b50||u16(h,6)!==flag||u16(h,8)!==method||n!==pathBytes.length||pos+length>start)fail('LOCAL_HEADER',name);
  const localName=raw(await read(offset+30,n),0,n);
  if(!pathBytes.every((v,i)=>v===localName[i]))fail('LOCAL_NAME',name);
  const vals=[u32(h,14),u32(h,18),u32(h,22)],expected=[crc,length,bytes];
  let end=pos+length;
  if(flag&8){
   if(vals.some((v,i)=>v!==0&&v!==expected[i])||end+12>start)fail('DESCRIPTOR',name);
   const d=await read(end,Math.min(16,start-end));
   const matches=k=>d.byteLength>=k+12&&expected.every((v,i)=>u32(d,k+4*i)===v);
   const signed=d.byteLength>=16&&u32(d,0)===0x08074b50&&matches(4);
   if(!signed&&!matches(0))fail('DESCRIPTOR',name);
   end+=signed?16:12;
  }else if(vals.some((v,i)=>v!==expected[i]))fail('LOCAL_SIZE_CRC',name);
  item.pos=pos;spans.push([offset,end,name]);
 }
 spans.sort((a,b)=>a[0]-b[0]);
 for(let i=1;i<spans.length;i++)if(spans[i][0]<spans[i-1][1])fail('OVERLAP',spans[i][2]);
 const table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
 const files=[];
 for(const {name,pos,method,length,bytes,crc} of items){
  const data=file.slice(pos,pos+length),stream=method?data.stream().pipeThrough(new DecompressionStream('deflate-raw')):data.stream();
  const reader=stream.getReader(),parts=[];let total=0,c=0xffffffff;
  try{
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    if((total+=value.length)>bytes)fail('DECOMPRESS_LIMIT',name);
    for(const b of value)c=(c>>>8)^table[(c^b)&255];
    parts.push(value);
   }
  }catch(err){try{await reader.cancel()}catch{}throw err}
  finally{reader.releaseLock()}
  if(total!==bytes||((c^0xffffffff)>>>0)!==crc)fail('CRC_OR_SIZE',name);
  files.push(new File(parts,name));
 }
 return files;
}
