// Stage 4: actual header validator against valid formats and damaged structures.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const source=process.argv[2]||path.join(__dirname,'import-limits.js');
const decoded=[];const {imageDimensions104:dimensions}=vm.runInNewContext(fs.readFileSync(source,'utf8')+'\n;({imageDimensions104})',{atob:s=>{decoded.push(s.length);return atob(s)}});
const fixture=fs.readFileSync(path.join(__dirname,'import-mime.test.cjs'),'utf8').match(/const jpeg=Buffer\.from\('([^']+)'/);
assert(fixture);const jpeg=Buffer.from(fixture[1],'base64');
assert.equal(crypto.createHash('sha256').update(jpeg).digest('hex'),'b3756e17ecd75e109d69800a8064efce5500b1b574d100354308b2a0d9dec6e7');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFUlEQVR4nGPkVfRtZEACTAxogLAAAEEKAQQbw0xkAAAAAElFTkSuQmCC','base64');
const vp8=Buffer.from('UklGRjIAAABXRUJQVlA4ICYAAACQAQCdASoEAAQAAUAmJZACdLoAA5gA/vrv7/uCk9DZ5ea+IFuAAA==','base64');
const vp8l=Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvA8AAEAfQkDa0qYGBiOh/AAA=','base64');
const vp8x=Buffer.from('UklGRlgAAABXRUJQVlA4WAoAAAAYAAAAAwAAAwAAVlA4TBEAAAAvA8AAEAfQkDa0qYGBiOh/AABFWElGIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA','base64');
const uri=(type,b)=>'data:image/'+type+';base64,'+b.toString('base64');
const altered=(buf,fn)=>{const b=Buffer.from(buf);fn(b);return b};
const app=Buffer.alloc(60004);app[0]=255;app[1]=239;app.writeUInt16BE(60002,2);
const exif=Buffer.from(app);exif[1]=225;Buffer.from('45786966000049492a0008000000000000000000','hex').copy(exif,4);
const long=Buffer.concat([jpeg.subarray(0,2),exif,app,jpeg.subarray(2)]);
const rows=[];function check(name,fn){try{fn();rows.push({name,pass:true});console.log('PASS '+name)}catch(e){rows.push({name,pass:false,error:e.message});console.error('FAIL '+name+': '+e.message)}}
function good(type,b){const d=dimensions(uri(type,b));assert.deepEqual([d.width,d.height,d.bytes],[4,4,b.length])}
function bad(type,b){assert.throws(()=>dimensions(uri(type,b)),/лимит ресурсов проекта/i)}
for(const [name,type,b] of [['PNG','png',png],['JPEG','jpeg',jpeg],['VP8','webp',vp8],['VP8L','webp',vp8l],['VP8X','webp',vp8x]])check(name,()=>good(type,b));
check('PNG IHDR length',()=>bad('png',altered(png,b=>b.writeUInt32BE(0,8))));
check('PNG IHDR CRC',()=>bad('png',altered(png,b=>b[32]^=1)));
check('RIFF length',()=>bad('webp',altered(vp8,b=>b.writeUInt32LE(0,4))));
check('WebP chunk length',()=>bad('webp',altered(vp8l,b=>b.writeUInt32LE(0,16))));
check('VP8X reserved bits',()=>bad('webp',altered(vp8x,b=>b[20]|=192)));
check('VP8L invalid version',()=>bad('webp',altered(vp8l,b=>b[24]|=32)));
check('JPEG malformed SOF length',()=>bad('jpeg',Buffer.from('ffd8ffc000020800040004ffd9','hex')));
check('JPEG multiple APP segments, >98 KiB',()=>{decoded.length=0;good('jpeg',long);assert(Math.max(...decoded)<=4096,'bounded decoded window');assert(decoded.reduce((n,x)=>n+x,0)<32768,'skip metadata without decoding all bytes')});
const summary={source,passes:rows.filter(r=>r.pass).length,failures:rows.filter(r=>!r.pass).length,rows};console.log(JSON.stringify(summary));if(summary.failures)process.exitCode=1;
