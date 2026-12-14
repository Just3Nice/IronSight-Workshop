'use strict';
const {catalogNormalChannel,catalogWearChannel,diagnosticDomain,diagnosticMetadata,projectEvidence}=require('./catalog-normal-wear.cjs'),{derivedDiffuseNormal}=require('./catalog-material-contract.cjs'),M=require('./material-transfer.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const w=512,diffuse={width:w,height:w,data:Uint8Array.from({length:w*w*4},(_,i)=>i%4===3?255:Math.floor((i>>2)%w/2))},n=catalogNormalChannel(diffuse),raw=derivedDiffuseNormal(diffuse.data,w,w),i=(100*w+100)*4;
 ok(n.data[i]===Math.round(128+127*.45*(raw.data[i]/127.5-1))&&n.data[i+2]===Math.max(153,raw.data[i+2]),'renderer bump and native coefficient conversion');
 ok(n.catalogDiagnostic==='derivedNormal'&&n.kind==='workshopNormal'&&n.data.every((v,i)=>i%4!==3||v===255),'normal input contract');
 const normalMeta=diagnosticMetadata(n);ok(normalMeta.kind==='catalogDerivedNormal'&&normalMeta.metadata.nativeStaging===false&&normalMeta.metadata.provenance==='derived-diffuse-not-original','derived normal cannot become native staging output');
 const edge={width:4,height:2,data:Uint8Array.from([10,200,201,50,20,202,203,60,100,0,0,255,200,0,0,255,30,210,211,70,40,212,213,80,110,0,0,255,220,0,0,255])},e=catalogWearChannel(edge);
 ok(e.width===2&&e.height===2&&Array.from(e.data).join(',')==='10,10,10,255,20,20,20,255,30,30,30,255,40,40,40,255','half-U red channel, full original resolution');
 ok(diagnosticDomain(e,.75,.5,'bilinear')&&!diagnosticDomain(e,.751,.5,'bilinear')&&!diagnosticDomain(e,1,.5,'nearest'),'half-atlas seam conservatively excluded');
 ok(!diagnosticDomain(n,0,.5,'bilinear')&&!diagnosticDomain(n,.5,1,'bilinear')&&diagnosticDomain(n,.5,.5,'bilinear'),'repeat boundary not falsely clamped');
 ok(diagnosticDomain({kind:'baseColor'},1,1,'bilinear'),'ordinary sample unchanged');
 ok(diagnosticMetadata(e).kind==='catalogWearPriority'&&!diagnosticMetadata(e).metadata.nativeStaging,'wear not native mask');
 let refused=false;try{catalogWearChannel({...edge,width:3})}catch(err){refused=true}ok(refused,'odd atlas rejected');
 ok(!projectEvidence('unrelated').allPassed,'unknown project format refused');
 for(const c of [n,e]){let refused=false;try{M.validate([{...c,...diagnosticMetadata(c)}])}catch(err){refused=true}ok(refused,'diagnostic output kind cannot reenter native material transfer')}
 return {assertions,normal:{provenance:normalMeta.metadata.provenance,bump:normalMeta.metadata.bump},wear:{width:e.width,height:e.height}};
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),report=suite(),evidence=projectEvidence(fs.readFileSync(process.argv[2]||path.join(__dirname,'..','Workshop_104.html'),'utf8'));
 if(!evidence.allPassed)throw Error('project contract changed: '+JSON.stringify(evidence));
 console.log('PASS '+JSON.stringify({...report,evidence}));
}
module.exports=suite;
