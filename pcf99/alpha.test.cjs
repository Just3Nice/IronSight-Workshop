// node alpha.test.cjs (no game archive or dependencies required)
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['material.js','assets.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n');
vm.runInThisContext(code);
function pixel(rgba,light=true,tint=[1,1,1],cut=0){
 const p=new Uint8ClampedArray(rgba);shade99(p,tint,light,cut);return [...p]
}
assert.deepEqual(pixel([0,0,0,255]),[0,0,0,0]);
assert.deepEqual(pixel([3,4,2,255]),[0,0,0,0]);
assert.deepEqual(pixel([255,255,255,0]),[0,0,0,0]);
assert.deepEqual(pixel([255,255,255,255],true,[0,0,0]),[0,0,0,0]);
assert.deepEqual(pixel([255,255,255,255],true,[.5,.25,0]),[255,128,0,128]);
assert.deepEqual(pixel([0,0,0,126],false),[0,0,0,126]);
assert.deepEqual(pixel([0,0,0,255],false),[0,0,0,255]);
assert.deepEqual(pixel([40,25,65,94],false),[40,25,65,94]);
assert.deepEqual(pixel([60,20,80,60],false,[1,1,1],.5),[0,0,0,0]);
for(const alpha of [1,12,64,123,190,255])for(const v of [13,32,80,128,238,255]){
 const p=pixel([v,0,v,alpha]);assert(Math.abs(p[0]*p[3]/255-v*alpha/255)<=.51);
}
assert(vmt97('Sprite { "$spriteRenderMode" "5" }').add);
assert(!vmt97('Sprite { "$spriterendermode" "4" }').add);
assert(vmt97('SpriteCard { $additive 1 }').add);
assert(!vmt97('SpriteCard { // $additive 1\n $translucent 1 }').add);
assert.equal(vmt97('SpriteCard { $alphatest 1 $alphatestreference .37 }').cut,.37);
assert.equal(vmt97('Refract { $normalmap "mask" }').skip,true);
assert(!hidden99({vmt97:true,material:'particle/white_square.vmt'}));
assert(hidden99({vmt97:true,material:'effects/workshop/nothing2.vmt'}));
assert.equal(match97(new Map([['a/b',null],['b','wrong']]),'a/b.vtf'),null);
const mat=new Uint8ClampedArray(64);
for(let a=3;a<64;a+=4)mat[a]=255;
mat[20]=255;assert(hasMatte99(mat,4,4));mat[3]=1;assert(!hasMatte99(mat,4,4));
console.log('PASS additive radiance, dark smoke, cutout, VMT modes, legacy mattes and path collisions');
