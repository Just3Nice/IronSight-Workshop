'use strict';
function suite(T){let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},bad=(fn,msg)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(msg),'guard '+msg)};
const allowed=['source-over','multiply','screen','overlay','soft-light','difference'];for(const blend of allowed)ok(T.layerProperties({blend}).blend===blend,'native blend '+blend);
ok(T.layerProperties({}).blend==='source-over','legacy default');ok(Object.keys(T.layerProperties({}).tone).length===0,'legacy tone');
for(const blend of ['normal','color-dodge','url(x)',{},42])bad(()=>T.layerProperties({blend}),'blend mode');
const ranges={h:[-180,180],s:[0,250],b:[0,200],c:[0,200]};for(const [key,[min,max]] of Object.entries(ranges)){for(const v of [min,max])ok(T.layerProperties({tone:{[key]:v}}).tone[key]===v,'native bound');for(const v of [min-1,max+1,0.5,NaN,Infinity,'10'])bad(()=>T.layerProperties({tone:{[key]:v}}),'tone parameter')}
for(const tone of [{hue:1},{__proto__:null,constructor:0},[],42,'x'])bad(()=>T.layerProperties({tone}),'tone');
const layer={canvas:{width:4096,height:4096},name:'Color',visible:true,opacity:67,blend:'overlay',tone:{h:-45,s:135,b:110,c:90}},m=T.stackSources({layers:[layer],selected:0},true)[0].meta;ok(m.blend==='overlay'&&m.tone.h===-45&&m.opacity===67,'capture properties');layer.tone.h=0;ok(m.tone.h===-45,'detached capture');
const data=Uint8Array.from([120,80,40,255]),coverage=Uint8Array.from([1]),p={id:'base',kind:'baseColor',targetId:'x',width:1,height:1,data,coverage};const out=T.batchPayload([p],[m],{model:{id:'x'},meta:{uvColumns:1}})[0];ok(out.pixels.join(',')==='120,80,40,255','raw color unchanged');ok(out.meta.blend==='overlay'&&out.meta.tone.s===135,'staged props');m.tone.s=1;ok(out.meta.tone.s===135,'detached staged properties');bad(()=>T.batchPayload([p],[{...m,tone:{b:300}}],{model:{id:'x'},meta:{uvColumns:1}}),'tone parameter');return n}
console.log('PASS '+suite(require('./transfer-snapshot.cjs'))+' layer property assertions');
