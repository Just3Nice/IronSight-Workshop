'use strict';
function suite(R,M,Q,F){let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},bad=(fn,msg)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(msg),'guard '+msg)},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m),f=F(R),{source,target,plan}=f,base={id:'base',kind:'baseColor',width:1,height:1,data:Uint8Array.from([45,67,89,255])},map={id:'n',kind:'workshopNormal',convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1,width:1,height:1,data:Uint8Array.from([160,144,230,255])};
const mutate=(fn)=>({...target,parts:target.parts.map(p=>({...p,uv:p.uv.flatMap((v,i,a)=>i%2?[]:fn(v,a[i+1]))}))});
const bake=(t=target,c=map,opts={})=>M.bake(source,t,plan,[base,c],16,16,opts),first=o=>Array.from(o.outputs[1].data.slice(0,4)),identity=bake();
eq(first(identity),[160,144,230,255],'identity preserves coefficient amplitude');ok(identity.outputs[1].report.acceptedTexels===256,'identity complete');ok(identity.outputs[1].metadata.experimental===true,'explicit experimental metadata');
const stretched=mutate((u,v)=>[u*.5,v]),s=bake(stretched);eq(first(s),[192,144,230,255],'anisotropic U gradient doubles X');ok(s.outputs[1].report.acceptedTexels===128,'stretched coverage');
const mirrored=bake(mutate((u,v)=>[1-u,v]));eq(first(mirrored),[96,144,230,255],'mirror red');
const rotated=bake(mutate((u,v)=>[v,1-u]));eq(first(rotated),[144,96,230,255],'rotate coefficients');
const c2=bake(target,{...map,targetColumns:2});eq(first(c2),[160,160,230,255],'native UV column scaling');
const shear=mutate((u,v)=>[.5*u+.25*v,v]),sh=bake(shear);const j=sh.outputs[1].coverage.findIndex(v=>v);eq(Array.from(sh.outputs[1].data.slice(j*4,j*4+4)),[192,128,230,255],'nonorthogonal frame inverse');
const band=M.bakeBanded(source,shear,plan,[base,map],16,16,{},()=>{},5);for(let i=0;i<2;i++){ok(band.outputs[i].data.every((v,j)=>v===sh.outputs[i].data[j]),'band data parity');ok(band.outputs[i].coverage.every((v,j)=>v===sh.outputs[i].coverage[j]),'band mask parity')}
const large=bake(stretched,{...map,data:Uint8Array.from([240,128,230,255])});ok(large.outputs[1].report.invalidNormal===128&&large.outputs[0].report.acceptedTexels===128,'range refusal preserves color');
const low=bake(target,{...map,data:Uint8Array.from([128,128,140,255])});ok(low.outputs[1].report.invalidNormal===256,'below shader Z floor refused');
const alpha=bake(target,{...map,data:Uint8Array.from([160,144,230,128])});ok(alpha.outputs[1].report.invalidNormal===256,'nonopaque coefficients refused');
const narrow=bake(mutate((u,v)=>[u*.001,v]));ok(narrow.outputs[1].report.acceptedTexels===0,'near singular frame refused');
bad(()=>bake(target,{...map,convention:'opengl'}),'explicit Workshop');bad(()=>bake(target,{...map,sourceColumns:3}),'explicit Workshop');
bad(()=>M.bake(source,target,plan,[map,{...map,id:'n2',targetColumns:2}],16,16),'column mismatch');bad(()=>M.bake(source,target,plan,[map,{...map,id:'n2',kind:'normal',sourceConvention:'opengl',targetConvention:'opengl'}],16,16),'Cannot mix');
const warped={...plan,pairs:plan.pairs.map(p=>({...p,settings:{...p.settings,uvOffset:[.1,0]}}))};bad(()=>M.bake(source,target,warped,[map],16,16),'unmodified sampling UV');
eq(Array.from(Q.mipPreview(identity.outputs[1],2).data.slice(0,4)),[160,144,230,255],'mip does not renormalize coefficient');
const legacy={...map,kind:'normal',sourceConvention:'opengl',targetConvention:'opengl'},l=M.bake(source,target,plan,[legacy],16,16);ok(l.outputs[0].data[2]!==230,'legacy normalized path distinct');
return n}
console.log('PASS '+suite(require('./surface-reprojection.cjs'),require('./material-transfer.cjs'),require('./texture-quality.cjs'),require('./surface-reprojection-fixture.cjs'))+' Workshop normal frame assertions');
