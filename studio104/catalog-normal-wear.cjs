'use strict';
// Diagnostic transport only. These channels are deliberately not native Paint
// Normal or layer Mask outputs and cannot enter the existing staging adapters.
const {derivedDiffuseNormal}=require('./catalog-material-contract.cjs');
const check=(v,m)=>{if(!v)throw Error(m)};
function catalogNormalChannel(diffuse){
 const r=derivedDiffuseNormal(diffuse.data,diffuse.width,diffuse.height),data=new Uint8Array(r.data.length);
 for(let i=0;i<data.length;i+=4){
  for(let k=0;k<2;k++)data[i+k]=Math.round(128+127*.45*(r.data[i+k]/127.5-1));
  data[i+2]=Math.max(153,r.data[i+2]);data[i+3]=255;
 }
 return {id:'catalog-derived-normal',kind:'workshopNormal',width:r.width,height:r.height,data,convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,catalogDiagnostic:'derivedNormal'};
}
function catalogWearChannel(edge){
 const {width:w,height:h,data:raw}=edge;
 check(Number.isInteger(w)&&w>=2&&w<=1024&&w%2===0&&Number.isInteger(h)&&h>0&&h<=512&&raw instanceof Uint8Array&&raw.length===4*w*h,'original wear buffer');
 const width=w/2,data=new Uint8Array(width*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<width;x++){const a=(y*w+x)*4,b=(y*width+x)*4;data.set([raw[a],raw[a],raw[a],255],b)}
 return {id:'catalog-wear-priority',kind:'mask',component:'r',width,height:h,data,catalogDiagnostic:'wearPriority'};
}
function diagnosticDomain(channel,u,v,filter){
 // Edge uses clamp-to-edge and half-U; don't synthesize a clamp at the
 // internal half-atlas boundary. Normal uses repeat; don't substitute a
 // clamp for bilinear footprints crossing the atlas perimeter.
 if(channel.catalogDiagnostic==='wearPriority')return filter==='bilinear'?u<=1-.5/channel.width:u<1;
 if(channel.catalogDiagnostic==='derivedNormal')return filter==='bilinear'?u>=.5/channel.width&&u<=1-.5/channel.width&&v>=.5/channel.height&&v<=1-.5/channel.height:u<1&&v<1;
 return true;
}
function diagnosticMetadata(channel){
 if(channel.catalogDiagnostic==='derivedNormal')return {kind:'catalogDerivedNormal',metadata:{provenance:'derived-diffuse-not-original',bump:.45,convention:'workshop-cotangent-v1',nativeStaging:false,automaticApplication:false}};
 if(channel.catalogDiagnostic==='wearPriority')return {kind:'catalogWearPriority',metadata:{provenance:'original-edge-red-half-u',nativeStaging:false,automaticApplication:false}};
 throw Error('unknown catalog diagnostic');
}
function projectEvidence(html){
 check(typeof html==='string'&&html.length<64*1048576,'project source budget');
 const tests={version6:/format:'Workshop',version:6/.test(html),surfaces:/surfaces:captureSurfaces\(\)/.test(html),layers:/pixels:projectPNG\(layer.canvas\)/.test(html)&&/mask:projectPNG\(layer.mask\)/.test(html)&&/mat:packMat\(layer.mat\)/.test(html),restoreLayers:/mat:await readMat\(layer.mat\)/.test(html)&&/canvas:await projectCanvas\(layer.pixels,GT\)/.test(html),prepare:/async function prepareProject\(data\)/.test(html),restore:/surfaces = full;/.test(html),download:/id \+ '\.workshop', JSON\.stringify\(project\)/.test(html)||(/const payload=JSON\.stringify\(project\);[\s\S]{0,4000}validateProjectLimits104\(project\);\s*saveWorkshopFile\(WS\.guns\[state\.gun\]\.id\+'\.workshop',payload,'application\/octet-stream'\)/.test(html)&&/new Blob\(\[payload\]\)\.size>PROJECT_LIMITS104\.maxFileBytes/.test(html))};
 return {tests,allPassed:Object.values(tests).every(Boolean),projectEncoded:false,roundTripVerified:false,automaticApplication:false};
}
module.exports={catalogNormalChannel,catalogWearChannel,diagnosticDomain,diagnosticMetadata,projectEvidence};
