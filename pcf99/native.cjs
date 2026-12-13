const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
vm.runInThisContext(['zip98','sheet','parser','material','assets'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n'));
global.ImageData=class{constructor(data,w,h){assert.equal(w*h*4,data.length)}};
global.mk=(width,height)=>({width,height,getContext(){return{putImageData(){},drawImage(src,x,y,w,h){assert(x+w<=width&&y+h<=height)}}},toDataURL(){return 'placeholder'}});
(async()=>{let files=await readZip98(await fs.openAsBlob('particles.zip')),count=0;
for(let f of files.filter(x=>/comball(_d)?\.vtf|animated_lightning\d.vtf|festive_lights\d.vtf|flopping_fish.vtf|staticbg.vtf|crosshair1.vtf|water_dudv.vtf|tfwater001_normal.vtf/.test(x.name))){
 const n=new DataView(await f.arrayBuffer()).getUint16(24,true);if(n<=1)continue;
 let l=await texture98(f);assert(l.sheets98[0].frames.length===n);assert.notDeepEqual(frame98(l,0,0,0),frame98(l,.1,.1,0));count++
}console.log('Native frame indexing',count);assert.equal(count,12)})()
