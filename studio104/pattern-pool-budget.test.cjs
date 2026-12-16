// V6 pool aliases must be counted as potential independent decoded rasters.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=process.argv[2]||path.join(__dirname,'import-limits.js');
const {validateProjectLimits104:validate,PROJECT_LIMITS104:L}=vm.runInNewContext(fs.readFileSync(source,'utf8')+'\n;({validateProjectLimits104,PROJECT_LIMITS104})',{atob});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGPkz7vHAANMDEgANwcAQ/sBY3HH/b0AAAAASUVORK5CYII=','base64');
// Header-only synthetic dimensions; do not allocate or decode giant images.
function header(w,h){const b=Buffer.from(png);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);let crc=0xffffffff;for(let i=12;i<29;i++){crc^=b[i];for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}b.writeUInt32BE((crc^0xffffffff)>>>0,29);return 'data:image/png;base64,'+b.toString('base64')}
const enc=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).toString('base64');
function model(id){return {id,name:id,pieces:[{}],parts:[{pos:enc(new Float32Array(9)),nrm:enc(new Int8Array(9)),uv:enc(new Uint16Array(6)),idx:enc(new Uint16Array([0,1,2])),pid:enc(new Uint8Array(3))}]}}
const layer=(pixels=0,image=null)=>({pixels,up:{image}});
const patterns=(left,right)=>[{selected:0,layers:left},{selected:0,layers:right}];
const set=(left,right)=>({patterns:patterns(left,right)});
function project(){return {version:6,active:'a',models:[model('a'),model('b')],patterns:patterns([layer()],[layer()]),patternBank101:{pool:[header(1024,1024),header(8192,8192)],seed:null,entries:[]}}}
const rows=[];function check(name,fn){try{fn();rows.push({name,pass:true});console.log('PASS '+name)}catch(e){rows.push({name,pass:false,error:e.message});console.error('FAIL '+name+': '+e.message)}}
const reject=(p,reason)=>assert.throws(()=>validate(p),reason||/лимит ресурсов проекта/i);
check('ordinary deduplicated pool',()=>assert(validate(project())));
check('two large references within limit',()=>{const p=project();p.patterns=patterns([layer(0,1)],[layer(0,1)]);assert(validate(p))});
check('three large active references exceed pixel budget',()=>{const p=project();p.patterns=patterns([layer(0,1),layer(0,1)],[layer(0,1)]);reject(p,/пиксели повторно используемых/)});
check('seed checked before it can be activated',()=>{const p=project();p.patternBank101.seed=set([layer(0,1),layer(0,1)],[layer(0,1)]);reject(p,/пиксели повторно используемых/)});
check('inactive bank checked before future selection',()=>{const p=project();p.patternBank101.entries=[['b',set([layer(0,1),layer(0,1)],[layer(0,1)])]];reject(p,/пиксели повторно используемых/)});
check('mutually exclusive bank sets not added together',()=>{const p=project();p.patterns=patterns([layer(0,1)],[layer(0,1)]);p.patternBank101.seed=set([layer(0,1)],[layer(0,1)]);p.patternBank101.entries=[['b',set([layer(0,1)],[layer(0,1)])]];assert(validate(p))});
check('shared source and upload aliases counted together',()=>{const p=project();p.patterns=patterns([layer(1,1)],[layer(1)]);reject(p,/пиксели повторно используемых/)});
check('pool index out of range',()=>{const p=project();p.patterns[0].layers[0].pixels=2;reject(p,/ссылка на изображение пула/)});
check('fractional pool index',()=>{const p=project();p.patterns[1].layers[0].up.image=.5;reject(p,/ссылка на изображение пула/)});
check('invalid pool source',()=>{const p=project();p.patternBank101.pool[1]='not an image';reject(p,/изображение пула/)});
check('excess pattern layers rejected before expansion',()=>{const p=project();p.patterns[0].layers=Array.from({length:11},()=>layer());reject(p,/число слоёв/)});
check('exact expanded pixel boundary',()=>{const p=project();p.patternBank101.pool=[header(4096,4096)];p.patterns=patterns(Array.from({length:5},()=>layer()),Array.from({length:5},()=>layer()));assert(validate(p));assert.equal(L.maxTotalImagePixels,10*4096*4096);p.patterns[1].layers.push(layer());reject(p,/пиксели повторно используемых/)});
check('v5 unchanged',()=>{const p=project();p.version=5;delete p.patternBank101;delete p.patterns;assert(validate(p))});
const summary={source,passes:rows.filter(r=>r.pass).length,failures:rows.filter(r=>!r.pass).length,rows};console.log(JSON.stringify(summary));if(summary.failures)process.exitCode=1;
