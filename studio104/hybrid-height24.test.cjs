'use strict';
const {auditQuantization}=require('./height-quantization-audit.cjs'),{packHybridHeight}=require('./hybrid-height24.cjs'),{createSegmentMaterialCollector}=require('./segmented-chart-pbr.cjs');
function suite(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const w=7,h=3,n=w*h,owners=new Int32Array(n).fill(-1),initial=new Float64Array(n),gx=new Float64Array(n),gy=new Float64Array(n),validX=new Uint8Array(n),validY=new Uint8Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(x===3)continue;const i=y*w+x;owners[i]=x<3?0:1;initial[i]=x<3?.4+.001*x+.002*y:.5+1e-6*(x-4)+2e-6*y}
 for(let i=0;i<n;i++)if(owners[i]>=0){if(i%w<w-1&&owners[i+1]===owners[i]){validX[i]=1;gx[i]=initial[i+1]-initial[i]}if(i+w<n&&owners[i+w]===owners[i]){validY[i]=1;gy[i]=initial[i+w]-initial[i]}}
 const field={width:w,height:h,owners,initial,gx,gy,validX,validY},solved={reason:null,floatPreview:initial,coverage:Uint8Array.from(owners,v=>v>=0?1:0)},phase=auditQuantization(field,solved,'height16-phase'),r=packHybridHeight(field,solved,phase);
 ok(!phase.high16.allPassed&&phase.componentChecks[0].high.passes&&!phase.componentChecks[1].high.passes,'one failing weak component');
 ok(r.reason===null&&r.report.upgradedComponents===1&&r.report.upgradedPixels===9&&r.report.retainedPixels===9,'promote whole component only');
 ok(r.packed.data.every((v,i)=>owners[i>>2]>=0||v===0),'gap stays empty');
 ok(owners.every((o,i)=>o!==0||r.packed.data[4*i+3]===255&&r.packed.data[4*i]*256+r.packed.data[4*i+1]===phase.codes[i]),'passing 16-bit codes exact');
 const hi=auditQuantization(field,solved,'height24-only');
 ok(owners.every((o,i)=>o!==1||r.packed.data[4*i+3]===128&&r.packed.data[4*i]*65536+r.packed.data[4*i+1]*256+r.packed.data[4*i+2]===hi.codes[i]),'24-bit codes exact');
 const bounds={x:0,y:0,width:w,height:h},collector=createSegmentMaterialCollector({bounds,coreSize:64});
 const maps=['baseColor','height','workshopNormal','roughness','metallic','ao'].map(kind=>({kind,width:w,height:h,coverage:solved.coverage.slice(),data:Uint8Array.from({length:n*4},(_,i)=>i%4===3?255:128)}));
 collector.capture({crop:bounds},maps);
 const mask=new Uint8Array(n);mask[w+1]=mask[w+5]=1;const p=collector.compose(r.packed,mask);
 ok(p.reason===null&&p.pbr.pixels===2&&p.report.high24Centers===1&&p.report.high24Support===5,'both precision stencils admitted');
 ok(p.pbr.encoding===r.packed.encoding&&p.pbr.sidecar[4*(w+5)+3]===129&&p.pbr.sidecar[4*(w+4)+3]===128,'24-bit center/neighbor alpha tags');
 ok(p.pbr.sidecar[4*(w+5)+2]===r.packed.data[4*(w+5)+2],'24-bit low byte not overwritten');
 ok(p.support.every((v,i)=>v||p.pbr.sidecar.subarray(i*4,i*4+4).every(x=>x===0)),'zero outside support');
 const mixed={...r.packed,data:r.packed.data.slice()};mixed.data[4*(w+4)+3]=255;
 const c2=createSegmentMaterialCollector({bounds,coreSize:64});c2.capture({crop:bounds},maps);ok(c2.compose(mixed,mask).reason==='hybrid stencil crosses precision component','mixed stencil refused');
 const tiny={...field,initial:Float64Array.from(initial,(v,i)=>owners[i]===1?.5+1e-10*(i%w-4):v),gx:gx.slice(),gy:gy.slice()};for(let i=0;i<n;i++)if(owners[i]===1){if(validX[i])tiny.gx[i]=tiny.initial[i+1]-tiny.initial[i];if(validY[i])tiny.gy[i]=tiny.initial[i+w]-tiny.initial[i]}
 const weak={...solved,floatPreview:tiny.initial},bad=packHybridHeight(tiny,weak,auditQuantization(tiny,weak,'height16-phase'));
 ok(bad.reason==='24-bit gradient tolerance not met'&&!bad.packed,'unrepresentable 24-bit still refused');
 return {assertions,hybrid:r.report,pbr:p.report,phase:phase.high16,high24:hi.highPrecision};
}
if(require.main===module)console.log('PASS '+JSON.stringify(suite()));
module.exports=suite;
