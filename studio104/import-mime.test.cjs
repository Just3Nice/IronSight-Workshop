// Regression for STAB-007: execute the actual shared header validator.
// Synthetic 4x4 images generated with Pillow; no community/game assets.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=process.argv[2]||path.join(__dirname,'import-limits.js');
const {imageDimensions104:dimensions}=vm.runInNewContext(fs.readFileSync(source,'utf8')+'\n;({imageDimensions104})',{atob});
const jpeg=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAEAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDnaKKK/QD4w//Z','base64');
assert.equal(jpeg.length,633,'JPEG fixture length');assert.equal(require('node:crypto').createHash('sha256').update(jpeg).digest('hex'),'b3756e17ecd75e109d69800a8064efce5500b1b574d100354308b2a0d9dec6e7','JPEG fixture SHA-256');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGPkz7vHAANMDEgANwcAQ/sBY3HH/b0AAAAASUVORK5CYII=','base64');
const webp=Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAAAQAgCdASoEAAQAAUAmJaACdLoB+AH4AAPIAP7vdtf+0sl69n+mh/9Tgwc+fj/AAAA=','base64');
// Insert a valid APP15 metadata segment (60,000 bytes) without changing SOF or image data.
const app=Buffer.alloc(60004);app[0]=255;app[1]=239;app.writeUInt16BE(60002,2);
const longJpeg=Buffer.concat([jpeg.subarray(0,2),app,jpeg.subarray(2)]);
const uri=(prefix,buf)=>prefix+','+buf.toString('base64');
let passes=0,failures=0;
function check(name,fn){try{fn();passes++;console.log('PASS '+name)}catch(error){failures++;console.error('FAIL '+name+': '+error.message)}}
function accept(prefix,buf){const d=dimensions(uri(prefix,buf));assert.deepEqual([d.width,d.height,d.bytes],[4,4,buf.length])}
for(const prefix of ['data:image/jpeg;base64','DATA:IMAGE/JPEG;BASE64','data:Image/JpEg;base64']){
 check('JPEG '+prefix,()=>accept(prefix,jpeg));
 check('JPEG with large APP15 '+prefix,()=>accept(prefix,longJpeg));
}
for(const [type,buf] of [['PNG',png],['WEBP',webp]]){
 check(type+' lowercase',()=>accept('data:image/'+type.toLowerCase()+';base64',buf));
 check(type+' uppercase',()=>accept('DATA:IMAGE/'+type+';BASE64',buf));
}
check('invalid JPEG signature rejected',()=>assert.throws(()=>dimensions(uri('data:image/jpeg;base64',png)),/JPEG/));
check('JPEG before SOF rejected',()=>assert.throws(()=>dimensions(uri('data:image/jpeg;base64',jpeg.subarray(0,32)))));
check('invalid base64 rejected',()=>assert.throws(()=>dimensions('data:image/jpeg;base64,AAAA?')));
console.log(JSON.stringify({source,passes,failures}));if(failures)process.exitCode=1;
