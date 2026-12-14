'use strict';
const {segmentHeightPreview}=require('./part-height-segmentation.cjs');
function suite(html){
 const MS=8,n=MS*MS,channels=['Roughness','Metallic','AO','Normal','Height'];
 const start=html.indexOf('function composeMat(s){'),end=html.indexOf('function refreshMat()',start);
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m),bad=(f,m)=>{let e;try{f()}catch(x){e=x}ok(e&&e.message.includes(m),'expected rejection '+m)};
 ok(start>=0&&end>start,'production compositor located');
 const compose=new Function('MS','channels','ImageData','sampleMap',html.slice(start,end)+';return composeMat')(MS,channels,class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}},c=>c);
 const rgba=f=>Uint8Array.from({length:n*4},(_,i)=>f(i>>2,i%4));
 const target={parts:[{id:'a'},{id:'b'},{id:'c'}]},owner=Int32Array.from({length:n},(_,i)=>i%8<3?0:i%8<6?1:2),geo={coverage:new Uint8Array(n).fill(1),status:new Uint8Array(n).fill(1),correspondence:{part:owner}};
 const layer={visible:true,opacity:77,canvas:rgba((i,c)=>c===3?i%7===0?0:100+i:30+c*40),mask:rgba((i,c)=>c===3?(i*19)%256:0),mat:{enabled:true,clip:true,levels:[70,30,90,55,50],maps:{Roughness:rgba((i,c)=>c===3?255:64),Normal:rgba((i,c)=>[160,144,230,255][c]),Height:rgba((i,c)=>c===3?255:80+i)}}};
 const bottom={...layer,opacity:100,mask:null,canvas:rgba((i,c)=>255),mat:{...layer.mat,levels:[90,20,70,20,15]}};
 const top={...layer,opacity:36,inverted:true,mat:{...layer.mat,levels:[20,90,50,80,30]}};
 const before=JSON.stringify(layer),overrides=[{part:'a',strength:25},{part:'b',strength:13}];
 const split=segmentHeightPreview(layer,target,geo,MS,MS,overrides);
 ok(split.previewOnly&&split.segments.length===3,'three strength groups');
 eq(split.segments.map(s=>s.strength).sort((a,b)=>a-b),[13,25,50],'unselected part retains original');
 ok(split.allocatedBytes===n*4*3,'bounded allocation');
 ok(split.segments.every(s=>s.layer.mask===layer.mask&&s.layer.mat.maps.Normal===layer.mat.maps.Normal&&s.layer.mat.maps.Height===layer.mat.maps.Height),'borrowed maps and mask');
 for(let i=0;i<n;i++){const covered=split.segments.filter(s=>s.layer.canvas[i*4+3]>0);ok(covered.length===(layer.canvas[i*4+3]>0?1:0),'disjoint alpha');if(covered.length)eq(Array.from(covered[0].layer.canvas.slice(i*4,i*4+4)),Array.from(layer.canvas.slice(i*4,i*4+4)),'active RGBA preserved')}
 const pixel=(atlas,i,side)=>{const j=(Math.floor(i/MS)*MS*2+i%MS+side*MS)*4;return Array.from(atlas.data.slice(j,j+4))};
 for(const mode of [{},{inverted:true},{bypass:true}]){
  const l={...layer,...mode},s=segmentHeightPreview(l,target,geo,MS,MS,overrides),base=compose({layers:[bottom,l,top]}),out=compose({layers:[bottom,...s.segments.map(x=>x.layer),top]});
  const expected=[25,13,50].map(H=>compose({layers:[bottom,{...l,mat:{...l.mat,levels:[...l.mat.levels.slice(0,4),H]}},top]}));
  for(let i=0;i<n;i++){eq(pixel(base,i,0),pixel(out,i,0),'scalar channels and alpha unchanged');eq(pixel(base,i,1).slice(0,3),pixel(out,i,1).slice(0,3),'Normal unchanged');eq(pixel(out,i,1),pixel(expected[owner[i]],i,1),'Height equals independent original compositor oracle')}
 }
 const same=segmentHeightPreview(layer,target,geo,MS,MS,[]);eq(compose({layers:[bottom,layer,top]}).data,compose({layers:[bottom,...same.segments.map(x=>x.layer),top]}).data,'no override exact parity');
 const merged=segmentHeightPreview(layer,target,geo,MS,MS,[{part:'a',strength:25},{part:'b',strength:25}]);ok(merged.segments.length===2,'same strength merged');
 eq(JSON.stringify(layer),before,'original material unchanged');
 bad(()=>segmentHeightPreview({...layer,mat:{...layer.mat,clip:false}},target,geo,MS,MS,overrides),'clipped material');
 bad(()=>segmentHeightPreview(layer,target,geo,MS,MS,[{part:'a',strength:101}]),'invalid override');
 bad(()=>segmentHeightPreview(layer,target,geo,MS,MS,[{part:'a',strength:25},{part:'a',strength:13}]),'invalid override');
 bad(()=>segmentHeightPreview(layer,target,geo,MS,MS,[{part:'unknown',strength:25}]),'invalid override');
 const broken={...geo,status:geo.status.slice()};broken.status[1]=7;bad(()=>segmentHeightPreview(layer,target,broken,MS,MS,overrides),'unowned active texel');
 const gap={...geo,coverage:geo.coverage.slice()};gap.coverage[1]=0;bad(()=>segmentHeightPreview(layer,target,gap,MS,MS,overrides),'unowned active texel');
 bad(()=>segmentHeightPreview(layer,target,geo,MS,MS,[{part:'a',strength:25.5}]),'invalid override');
 return {assertions,groups:split.segments.map(s=>({strength:s.strength,texels:s.texels,parts:s.parts})),allocatedBytes:split.allocatedBytes};
}
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log('PASS '+JSON.stringify(suite(fs.readFileSync(path.join(__dirname,'../Workshop_104.html'),'utf8'))))}
module.exports=suite;
