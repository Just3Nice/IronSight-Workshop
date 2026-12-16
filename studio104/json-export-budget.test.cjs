// Exact UTF-8 sizing without allocating the full JSON payload.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=process.argv[2]||__dirname+'/import-limits.js';
const env={atob};vm.runInNewContext(fs.readFileSync(src,'utf8')+'\nthis.measure104=typeof projectJSONBytes104==="function"?projectJSONBytes104:null',env);
const measure=env.measure104,rows=[];
function test(name,fn){try{fn();rows.push({name,pass:true});console.log('PASS '+name)}catch(e){rows.push({name,pass:false,error:e.message});console.log('FAIL '+name+': '+e.message)}}
function exact(data){const expected=Buffer.byteLength(JSON.stringify(data));assert.equal(measure(data,expected),expected);assert.equal(measure(data,expected-1),expected);assert.equal(measure(data,expected+1),expected)}
test('ASCII and Base64',()=>exact({str:'aZ09+/='.repeat(4096)}));
test('all control characters and escapes',()=>exact({['"\n\\'+String.fromCharCode(...Array.from({length:32},(_,i)=>i))]:'"\\'+String.fromCharCode(...Array.from({length:32},(_,i)=>i))}));
test('UTF8 boundaries',()=>exact({x:String.fromCharCode(127,128,2047,2048,0xd7ff,0xe000,0xffff,0x2028,0x2029)}));
test('surrogate pairs and lone surrogates',()=>exact({x:'😀𝄞\ud800A\udc00\ud800\ud800\udc00\udc00'}));
test('numbers and boolean/null values',()=>exact({n:[-0,1e-7,1e21,1.234567890123,Number.MAX_VALUE,Number.MIN_VALUE,NaN,Infinity,-Infinity,true,false,null]}));
test('omitted properties and sparse arrays',()=>exact({a:[,undefined,()=>{},Symbol('x'),null],b:undefined,c:()=>{},d:Symbol('x'),keep:0}));
test('object inherited values excluded',()=>{const x=Object.assign(Object.create({inherited:'x'}),{own:'y'});exact({x})});
test('shared references counted per occurrence',()=>{const leaf={x:'中'.repeat(1000)};exact({x:[leaf,leaf],y:{leaf}})});
test('nested empty structures',()=>exact({a:[],b:{},c:[{},[],[{}]]}));
test('escaped field names',()=>exact({['\\\r😀\ud800']:1}));
test('randomized strings and nested structures',()=>{let seed=1234567;const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;for(let i=0;i<250;i++){let s='';for(let j=0;j<100;j++)s+=String.fromCharCode(rnd()&65535);exact({[s.slice(0,5)]:[s,{v:rnd()/33},null]})}});
test('early stop before later property access',()=>{const value={oversize:'a'.repeat(10000),get later(){throw Error('late access')}};assert.equal(measure(value,100),101)});
test('aliases exceeding limit without expanding serialization',()=>{const x='a'.repeat(1024*1024),v={many:Array(256).fill(x)};assert.equal(measure(v,64*1024*1024),64*1024*1024+1)});
test('lone surrogate inflation rejected early',()=>assert.equal(measure({str:'\ud800'.repeat(50000)},100000),100001));
test('cyclic object rejected',()=>{const a={};a.self=a;assert.throws(()=>measure(a,1000),/структура сериализации/)});
test('executable toJSON not invoked',()=>{let calls=0;assert.throws(()=>measure({x:{toJSON(){calls++;return 'x'}}},1000),/недопустимый тип/);assert.equal(calls,0)});
test('boxed primitives not silently miscounted',()=>assert.throws(()=>measure({x:new String('x')},1000),/недопустимый тип/));
test('exact byte count compared on large mixed string',()=>exact({padding:'a'.repeat(1024*1024)+'中'.repeat(4096)+'\ud800'}));
const pass=rows.filter(r=>r.pass).length;console.log(JSON.stringify({pass,total:rows.length,rows}));if(pass!==rows.length)process.exitCode=1;
