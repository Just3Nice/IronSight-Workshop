// Geometry value regression: actual shared import/export validator, no assets required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=process.argv[2]||path.join(__dirname,'import-limits.js');
let windows=[],calls=0;
const {validateProjectLimits104:validate,PROJECT_LIMITS104:L}=vm.runInNewContext(fs.readFileSync(source,'utf8')+'\n;({validateProjectLimits104,PROJECT_LIMITS104})',{atob:s=>{calls++;windows.push(s.length);return atob(s)}});
const b64=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).toString('base64');
function model(count=3){
 const coords=new Float32Array(count*3);coords[0]=1;coords[4]=2;coords[8]=-3;
 return {id:'fixture',name:'Fixture',pieces:[{},{}],parts:[{pos:b64(coords),nrm:b64(new Int8Array(count*3)),uv:b64(new Uint16Array(count*2)),idx:b64(new Uint16Array([0,1,2])),pid:b64(new Uint8Array(count)),camo:true}]};
}
const data=(...models)=>({models});
const rows=[];function check(name,fn){try{fn();rows.push({name,pass:true});console.log('PASS '+name)}catch(e){rows.push({name,pass:false,error:e.message});console.error('FAIL '+name+': '+e.message)}}
const mutate=(key,fn,count=3)=>{const m=model(count);const b=Buffer.from(m.parts[0][key],'base64');fn(b);m.parts[0][key]=b.toString('base64');return m};
const bad=m=>assert.throws(()=>validate(data(m)),/лимит ресурсов проекта/i);
check('valid geometry',()=>assert.equal(validate(data(model())),true));
check('unpadded Base64',()=>{const m=model();for(const k of ['pos','idx','pid','nrm','uv'])m.parts[0][k]=m.parts[0][k].replace(/=+$/,'');assert(validate(data(m)))});
check('non-camo part without pid',()=>{const m=model();m.parts[0].camo=false;delete m.parts[0].pid;assert(validate(data(m)))});
check('last valid vertex and piece IDs',()=>{const m=model();m.parts[0].idx=b64(new Uint16Array([2,2,2]));m.parts[0].pid=b64(new Uint8Array([1,1,1]));assert(validate(data(m)))});
check('NaN',()=>bad(mutate('pos',b=>b.writeFloatLE(NaN,0))));
check('positive infinity',()=>bad(mutate('pos',b=>b.writeFloatLE(Infinity,4))));
check('negative infinity',()=>bad(mutate('pos',b=>b.writeFloatLE(-Infinity,8))));
check('index equal to vertex count',()=>bad(mutate('idx',b=>b.writeUInt16LE(3,4))));
check('index 65535',()=>bad(mutate('idx',b=>b.writeUInt16LE(65535,0))));
check('piece ID equal to piece count',()=>bad(mutate('pid',b=>b[1]=2)));
check('piece ID 255',()=>bad(mutate('pid',b=>b[2]=255)));
check('NaN across block boundary',()=>bad(mutate('pos',b=>b.writeFloatLE(NaN,9216),1000)));
check('last coordinate beyond multiple blocks',()=>bad(mutate('pos',b=>b.writeFloatLE(Infinity,b.length-4),2000)));
check('non-active second model is checked',()=>assert.throws(()=>validate(data(model(),mutate('idx',b=>b.writeUInt16LE(3,2)))),/лимит ресурсов проекта/i));
check('valid large arrays bounded decoding windows',()=>{windows=[];calls=0;assert(validate(data(model(20000))));assert(calls>2);assert(Math.max(...windows)<=12288)});
check('existing array length guard',()=>{const m=model();m.parts[0].uv='AAAA';bad(m)});
const summary={source,passes:rows.filter(r=>r.pass).length,failures:rows.filter(r=>!r.pass).length,rows};console.log(JSON.stringify(summary));if(summary.failures)process.exitCode=1;
