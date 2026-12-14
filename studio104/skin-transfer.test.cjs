'use strict';
function suite(A){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m),bad=(f,m)=>{let yes=false;try{f()}catch{yes=true}ok(yes,m)};
 const p={id:'part',role:'main',pos:[0,0,0,1,0,0,0,1,0],nrm:[0,0,1,0,0,1,0,0,1],uv:[0,0,1,0,0,1],idx:[0,1,2],pid:[0,0,0]},s={id:'source',parts:[p]},t={id:'target',parts:[{...p}]},m=[{sourceId:'part',targetId:'part',targetToSource:[0,1,2],confirmed:true,evidence:'fixture vertex correspondence'}];
 const tex={width:2,height:2,data:new Uint8Array([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255])};
 ok(A.direct(s,t).compatible,'exact direct');
 for(const k of ['pos','nrm','uv','idx','pid']){const v=p[k].slice();if(k==='idx')[v[0],v[1]]=[v[1],v[0]];else v[0]=k==='uv'?.1:1;ok(!A.direct(s,{...t,parts:[{...p,[k]:v}]}).compatible,k+' difference')}
 ok(!A.direct(s,{...t,parts:[{...p,id:'other'}]}).compatible,'missing ID');
 const skin={format:'transfer-skin-v1',assetId:s.id,layers:[{partId:'part',textureId:'map',settings:{opacity:1}}]},out=A.transferDirect(s,t,skin);eq(out.skin.assetId,'target','new owner');out.skin.layers[0].settings.opacity=.5;eq(skin.layers[0].settings.opacity,1,'source immutable');bad(()=>A.transferDirect(s,{...t,parts:[{...p,uv:[0,0,.5,0,0,1]}]},skin),'direct refuses UV mismatch');
 eq(A.suggest(s,t)[0].status,'review-required','no auto confirm');eq(A.suggest({...s,parts:[p,{...p,id:'another'}]},t)[0].status,'ambiguous','ambiguous role');eq(A.suggest(s,{...t,parts:[{...p,role:'extra'}]})[0].status,'unmatched','unmatched role');
 bad(()=>A.mapping(s,t,[{...m[0],confirmed:false}]),'manual confirmation');bad(()=>A.mapping(s,t,[{...m[0],targetToSource:[0,0,2]}]),'not bijective');bad(()=>A.mapping(s,t,[{...m[0],targetToSource:[0,2,1]}]),'winding');bad(()=>A.mapping(s,t,[...m,...m]),'duplicate mapping');bad(()=>A.mapping(s,{...t,parts:[{...p,role:'extra'}]},m),'role mismatch');
 const identity=A.bake(s,t,m,tex,2,2);eq(identity.report.filledTexels,3,'three sampled triangle texels');eq(Array.from(identity.pixels.slice(0,4)),[255,0,0,255],'identity red');eq(Array.from(identity.pixels.slice(4,8)),[0,255,0,255],'identity green');eq(Array.from(identity.pixels.slice(8,12)),[0,0,255,255],'identity blue');eq(identity.report.quality[0].minUVAreaRatio,1,'area ratio');
 const shifted={...t,parts:[{...p,uv:[1,0,0,0,1,1]}]},rev=A.bake(s,shifted,m,tex,2,2);eq(Array.from(rev.pixels.slice(4,8)),[255,0,0,255],'mirrored texture remap');eq(rev.report.quality[0].mirrored,1,'mirror warning');eq(rev.report.filledTexels,3,'mirror coverage');
 const scaled={...t,parts:[{...p,uv:[0,0,.5,0,0,.5]}]},small=A.bake(s,scaled,m,tex,4,4);eq(small.report.quality[0].minUVAreaRatio,.25,'scaled UV area');eq(small.report.quality[0].texelDensityRatio,1,'density ratio');
 const unmatched=A.bake(s,{...t,parts:[p,{...p,id:'unmatched'}]},m,tex,2,2);eq(unmatched.report.unmatchedTarget,['unmatched'],'unmatched report');
 const deg=A.bake(s,{...t,parts:[{...p,uv:[0,0,.5,0,1,0]}]},m,tex,2,2);eq(deg.report.degenerateTriangles,1,'degenerate count');eq(deg.report.filledTexels,0,'degenerate no invented pixels');
 const both={...s,parts:[p,{...p,id:'second',uv:[1,0,0,0,1,1]}]},bothT={...t,parts:[p,{...p,id:'second'}]},overlap=A.bake(both,bothT,[...m,{...m[0],sourceId:'second',targetId:'second'}],tex,2,2);ok(overlap.report.conflictingTexels>0,'conflict detected');ok(overlap.conflicts.every((v,i)=>!v||overlap.pixels[i*4+3]===0),'conflict cleared');
 bad(()=>A.bake(s,t,m,tex,1025,2),'budget');bad(()=>A.direct({...s,parts:[{...p,idx:[0,1,3]}]},t),'invalid index');bad(()=>A.direct({...s,parts:[{...p,uv:[0,0,2,0,0,1]}]},t),'unsupported wrap UV');return n
}
console.log('PASS '+suite(require('./skin-transfer.cjs'))+' transfer assertions');
