// Stage 4: Base64 canonical tails and accounting of serialized references.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=process.argv[2]||path.join(__dirname,'import-limits.js');
const {base64Bytes104:bytes,validateProjectLimits104:validate,imageDimensions104:dimensions,PROJECT_LIMITS104:L}=vm.runInNewContext(fs.readFileSync(source,'utf8')+'\n;({base64Bytes104,validateProjectLimits104,imageDimensions104,PROJECT_LIMITS104})',{atob});
const enc=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).toString('base64');
function project(extra={}){return {models:[{id:'fixture',pieces:[{}],parts:[{pos:enc(new Float32Array(9)),nrm:enc(new Int8Array(9)),uv:enc(new Uint16Array(6)),idx:enc(new Uint16Array([0,1,2])),pid:enc(new Uint8Array(3))}]}],...extra}}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGPkz7vHAANMDEgANwcAQ/sBY3HH/b0AAAAASUVORK5CYII=','base64');
const uri=b=>'data:image/png;base64,'+b.toString('base64');
const image=uri(png);
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const rows=[];
function check(name,fn){try{fn();rows.push({name,pass:true});console.log('PASS '+name)}catch(e){rows.push({name,pass:false,error:e.message});console.error('FAIL '+name+': '+e.message)}}
const rejected=value=>assert.throws(()=>validate(value),/лимит ресурсов проекта/i);
check('canonical padded and unpadded',()=>{for(const [s,n] of [['Zg==',1],['Zg',1],['Zm8=',2],['Zm8',2],['Zm9v',3],['AAAA',3],['/w==',1],['//8=',2]])assert.equal(bytes(s),n,s)});
check('all one-byte tail sextets padded',()=>{for(let i=0;i<64;i++)assert.equal(bytes('A'+alphabet[i]+'=='),i%16===0?1:null)});
check('all one-byte tail sextets unpadded',()=>{for(let i=0;i<64;i++)assert.equal(bytes('A'+alphabet[i]),i%16===0?1:null)});
check('all two-byte tail sextets padded',()=>{for(let i=0;i<64;i++)assert.equal(bytes('AA'+alphabet[i]+'='),i%4===0?2:null)});
check('all two-byte tail sextets unpadded',()=>{for(let i=0;i<64;i++)assert.equal(bytes('AA'+alphabet[i]),i%4===0?2:null)});
check('malformed alphabet, padding and length',()=>{for(const s of ['', 'A','A===','====','AA=A','AAA===','AA==AAAA','AA-_','AA A','A\tAA'])assert.equal(bytes(s),null,s)});
check('trailing newline and CR rejected',()=>{for(const s of ['AAA\n','AAA\r','AA\n','AA\r','AAAAAA\r\n','AAA\u2028','AAA\u2029'])assert.equal(bytes(s),null,s)});
check('inclusive decoded size',()=>{assert.equal(bytes('AAAA',3),3);assert.equal(bytes('AAAA',2),null);assert.equal(bytes('AA==',1),1);assert.equal(bytes('AA==',0),null)});
check('geometry rejects noncanonical tail',()=>{const p2=project();const coords=new Float32Array(3);p2.models[0].parts[0]={pos:enc(coords),nrm:enc(new Int8Array(3)),uv:enc(new Uint16Array(2)),idx:enc(new Uint16Array([0,0,0])),pid:'AB=='};rejected(p2)});
check('image noncanonical tail rejected',()=>{const b=Buffer.concat([png,Buffer.alloc((1-png.length%3+3)%3)]);const canonical=b.toString('base64');assert(canonical.endsWith('=='));const i=canonical.length-3,noncanonical=canonical.slice(0,i)+alphabet[alphabet.indexOf(canonical[i])+1]+'==';assert(Buffer.from(noncanonical,'base64').equals(b));assert.throws(()=>dimensions('data:image/png;base64,'+noncanonical),/лимит ресурсов проекта/i)});
check('legal shared subtree preserved',()=>{const shared={raster:image};assert(validate(project({extra:[shared,shared,shared]})))});
check('self-cycle rejected',()=>{const p=project();p.self=p;rejected(p)});
check('array cycle rejected',()=>{const a=[];a.push(a);rejected(project({extra:a}))});
check('expanded shared-node budget',()=>{let shared={value:1};for(let i=0;i<20;i++)shared={left:shared,right:shared};rejected(project({extra:shared}))});
check('sparse array slots counted across siblings',()=>{const a=new Array(550000),b=new Array(550000);rejected(project({a,b}))});
check('image count charges shared reference',()=>{const shared={raster:image};assert(validate(project({extra:Array(L.maxImageCount).fill(shared)})));rejected(project({extra:Array(L.maxImageCount+1).fill(shared)}))});
function header(w,h){const b=Buffer.from(png);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);let crc=0xffffffff;for(let i=12;i<29;i++){crc^=b[i];for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}b.writeUInt32BE((crc^0xffffffff)>>>0,29);return b}
check('shared decoded pixel budget inclusive',()=>{const shared={raster:uri(header(4096,4096))};assert(validate(project({extra:Array(10).fill(shared)})));rejected(project({extra:Array(11).fill(shared)}))});
check('shared compressed bytes budget inclusive',()=>{const b=Buffer.alloc(L.maxImageBytes);png.copy(b);const shared={raster:uri(b)};assert(validate(project({extra:Array(5).fill(shared)})));rejected(project({extra:Array(6).fill(shared)}))});
check('depth guard preserved',()=>{let v={};for(let i=0;i<65;i++)v={v};rejected(project({extra:v}))});
const summary={source,passes:rows.filter(r=>r.pass).length,failures:rows.filter(r=>!r.pass).length,rows};console.log(JSON.stringify(summary));if(summary.failures)process.exitCode=1;
