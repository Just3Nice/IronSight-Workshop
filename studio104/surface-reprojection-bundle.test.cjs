'use strict';
const A=require('./surface-reprojection.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),m=b.meta;
const p={format:'workshop-reprojection',version:1,sourceId:b.source.id,targetId:b.target.id,pairs:[],exclusions:[]};
const texture={width:b.texture.width,height:b.texture.height,data:new Uint8Array(Buffer.from(b.texture.base64,'base64'))};
const out=A.bake(b.source,b.target,p,texture,64,64);
assert.equal(out.report.acceptedTexels,0);assert(out.report.occupiedTexels>0);assert.equal(out.report.counts.unmatched,out.report.occupiedTexels);
for(const [model,meta] of [[b.source,m.source],[b.target,m.target]]){assert.equal(model.parts.length,meta.parts);assert.equal(model.parts.reduce((n,p)=>n+p.idx.length/3,0),meta.triangles);assert(model.parts.every(x=>x.role==='unknown'));assert.equal(new Set(model.parts.map(x=>x.id)).size,model.parts.length)}
console.log(JSON.stringify({kind:'local piece bundle validated; no automatic mapping or texture transfer',meta:m,occupiedTexels:out.report.occupiedTexels,unmatchedTexels:out.report.counts.unmatched}));
