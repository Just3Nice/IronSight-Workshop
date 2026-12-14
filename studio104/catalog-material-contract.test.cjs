'use strict';
const {rendererEvidence,catalogContract,derivedDiffuseNormal,irc2TransferPreflight}=require('./catalog-material-contract.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const inventory=[{key:'d',present:true},{key:'nm',present:false},{key:'m',present:true},{key:'edge',present:true}],c=catalogContract(inventory);
 ok(c.normalSource==='diffuse-derived renderer fallback'&&c.fallbackBump===.45,'missing original normal explicitly disclosed');
 ok(c.maps.find(x=>x.key==='edge').uv==='(vUv.x*0.5,vUv.y)'&&!c.maps.find(x=>x.key==='edge').admittedAs,'edge wear and half-U domain');
 ok(!c.maps.find(x=>x.key==='m').admittedAs&&!c.originalHeightAvailable,'unknown map not inferred as PBR');
 ok(catalogContract(inventory.map(x=>x.key==='nm'?{...x,present:true}:x)).normalSource==='catalog-nm','original normal presence distinct');
 const w=512,n=w*w,d=Uint8Array.from({length:n*4},(_,i)=>i%4===3?255:100),flat=derivedDiffuseNormal(d,w,w);
 ok(flat.data.every((v,i)=>v===[128,128,255,255][i%4]),'flat diffuse produces flat fallback');
 ok(flat.provenance==='derived-diffuse-not-original'&&flat.bump===.45&&!flat.automaticApplication,'fallback provenance and strength');
 const ramp=d.slice();for(let y=0;y<w;y++)for(let x=0;x<w;x++)ramp.set([x%256,x%256,x%256,255],(y*w+x)*4);
 const result=derivedDiffuseNormal(ramp,w,w),i=(100*w+100)*4;
 ok(result.data[i]<128&&result.data[i+1]===128&&result.data[i+2]>=254,'horizontal luminance slope direction');
 ok(result.data[0]>128&&ramp[0]===0,'periodic boundary and source immutable');
 let rejected=false;try{derivedDiffuseNormal(new Uint8Array(16),2,2)}catch(e){rejected=e.message.includes('renderer-sized')}ok(rejected,'no silently invented resize');
 const clean={rasterColor:false,paintMaterial:false,height24:false,pictureSticker:false,recipeOnly:true};
 ok(irc2TransferPreflight(clean).candidate&&!irc2TransferPreflight(clean).irc2Encoded,'recipe candidate not encoded');
 const dirty=irc2TransferPreflight({...clean,rasterColor:true,paintMaterial:true,height24:true,pictureSticker:true,recipeOnly:false});
 ok(!dirty.candidate&&dirty.blockers.length===5&&dirty.alternative.includes('.workshop'),'raster transfer cannot claim IRC2 compatibility');
 ok(!rendererEvidence('unrelated source').allPassed,'unverified renderer refused');
 return {assertions,contract:c,irc2:dirty};
}
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),report=suite(),evidence=rendererEvidence(fs.readFileSync(process.argv[2]||path.join(__dirname,'..','Workshop_104.html'),'utf8'));if(!evidence.allPassed)throw Error('renderer contract changed: '+JSON.stringify(evidence));console.log('PASS '+JSON.stringify({...report,evidence}));}
module.exports=suite;
