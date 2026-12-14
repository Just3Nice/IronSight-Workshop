'use strict';
const fs=require('node:fs');
function fixtures(){
 const U=(n)=>new Uint8Array(n), put=(b,p,n,v)=>{const d=new DataView(b.buffer);n===2?d.setUint16(p,v,true):d.setUint32(p,v,true)}, encode=s=>Uint8Array.from(s,c=>c.charCodeAt(0)),join=(...a)=>{let b=U(a.reduce((n,x)=>n+x.length,0)),p=0;for(const x of a){b.set(x,p);p+=x.length}return b};
 const crc=a=>{let c=0xffffffff;for(const x of a){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0};
 function zip(entries,opt={}){
  let offset=0,locals=[],central=[];
  for(const o of entries){
   const path=encode(o.path||'guns/a.js'),name=encode(o.localPath||o.path||'guns/a.js'),data=encode(o.data||'abc'),payload=o.payload||data,method=o.method||0,flag=o.descriptor?8:0,checksum=crc(data),h=U(30),c=U(46);
   put(h,0,4,0x04034b50);put(h,4,2,20);put(h,6,2,o.localFlag??flag);put(h,8,2,o.localMethod??method);put(h,14,4,flag?0:(o.localCRC??checksum));put(h,18,4,flag?0:payload.length);put(h,22,4,flag?0:data.length);put(h,26,2,name.length);
   put(c,0,4,0x02014b50);put(c,4,2,20);put(c,6,2,20);put(c,8,2,flag);put(c,10,2,method);put(c,16,4,o.centralCRC??checksum);put(c,20,4,payload.length);put(c,24,4,data.length);put(c,28,2,path.length);put(c,42,4,o.offset??offset);
   let d=U(o.descriptor?(o.unsigned?12:16):0);if(flag){const p=o.unsigned?0:4;if(p)put(d,0,4,0x08074b50);put(d,p,4,o.badDescriptor?0:checksum);put(d,p+4,4,payload.length);put(d,p+8,4,data.length)}
   const l=join(h,name,payload,d);locals.push(l);central.push(join(c,path));offset+=l.length;
  }
  const cd=join(...central,opt.trailing?U(1):U(0)),e=U(22);put(e,0,4,0x06054b50);put(e,8,2,opt.diskCount??entries.length);put(e,10,2,entries.length);put(e,12,4,cd.length);put(e,16,4,offset);return join(...locals,cd,e);
 }
 return {zip,encode};
}
async function suite(parser,FileCtor,extra=false){
 const {zip,encode}=fixtures();let count=0;
 async function good(label,entries,options){const files=await parser(new FileCtor([zip(entries,options)],'test.zip'));if(files.length!==1||files[0].name!=='a.js'||(await files[0].text())!=='abc')throw Error(label);count++}
 async function bad(label,entries,options,code){let msg='';try{await parser(new FileCtor([zip(entries,options)],'test.zip'))}catch(e){msg=e.message}if(!msg.startsWith('ZIP_'+code))throw Error(label+': '+msg);count++}
 await good('root',[{path:'a.js'}]);await good('nested',[{path:'folder/guns/a.js'}]);await good('unknown ignored',[{},{path:'readme.txt'}]);await good('signed descriptor',[{descriptor:true}]);await good('unsigned descriptor',[{descriptor:true,unsigned:true}]);
 await bad('traversal',[{path:'../a.js'}],{},'PATH');await bad('absolute',[{path:'/a.js'}],{},'PATH');await bad('backslash',[{path:'guns\\a.js'}],{},'PATH');await bad('duplicate basename',[{},{path:'other/a.js'}],{},'DUPLICATE');await bad('local name mismatch',[{localPath:'guns/b.js'}],{},'LOCAL_NAME');await bad('local flags mismatch',[{localFlag:8}],{},'LOCAL_HEADER');await bad('local method mismatch',[{localMethod:8}],{},'LOCAL_HEADER');await bad('local CRC mismatch',[{localCRC:0}],{},'LOCAL_SIZE_CRC');await bad('wrong descriptor',[{descriptor:true,badDescriptor:true}],{},'DESCRIPTOR');await bad('central count mismatch',[{}],{diskCount:0},'EOCD');await bad('trailing central byte',[{}],{trailing:true},'DIRECTORY_COUNT');await bad('wrong expected size',[{data:'abcd'}],{},'ENTRY_SIZE');await bad('corrupt stored bytes',[{payload:encode('xyz')}],{},'CRC_OR_SIZE');await bad('unknown only',[{path:'readme.txt'}],{},'DIRECTORY_COUNT');
 if(extra){await good('deflate',[{method:8,payload:Uint8Array.of(75,76,74,6,0)}]);await bad('deflate exceeds expected',[{method:8,payload:Uint8Array.of(75,76,74,78,1,0)}],{},'DECOMPRESS_LIMIT')}
 return count;
}
const source=fs.readFileSync(__dirname+'/zip-validation.js','utf8');
const parser=new Function('rows94',source+'\nreturn guns103')([{file:'a.js',bytes:3}]);
suite(parser,File,true).then(n=>console.log('PASS '+n+' ZIP assertions with native File/DecompressionStream')).catch(e=>{console.error(e);process.exitCode=1});
