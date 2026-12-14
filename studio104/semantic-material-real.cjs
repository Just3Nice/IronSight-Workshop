'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),R=require('./surface-reprojection.cjs'),S=require('./semantic-transfer.cjs'),M=require('./material-transfer.cjs');
const b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),start=performance.now(),rank=S.rank(b.source,b.target),rankMs=performance.now()-start;
assert.equal(rank.results.length,b.target.parts.length);assert(rank.results.every(x=>x.candidates.length<=5));assert(rank.results.every(x=>!Object.hasOwn(x,'confirmed')));
const summary={};for(const x of rank.results)summary[x.status]=(summary[x.status]||0)+1;
// For the numeric channel diagnostic only, use the whole-model correspondence under the
// same independent bounds normalization as PR44. This is NOT a semantic approval.
function flatten(m){const out={id:'whole',role:'unknown',pos:[],nrm:[],uv:[],idx:[]};for(const p of m.parts){const n=out.pos.length/3;for(const i of p.idx)out.idx.push(i+n);out.pos.push(...p.pos);out.nrm.push(...p.nrm);out.uv.push(...p.uv)}return {id:m.id,parts:[out]}}
const source=flatten(b.source),target=flatten(b.target),settings={...R.defaults(),maxDistance:.06,minNormalDot:.55,ambiguityDistance:.002};
const plan={format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs:[{sourcePart:'whole',targetPart:'whole',confirmed:true,crossRoleConfirmed:true,evidence:'numeric diagnostic only, not artist mapping',settings}],exclusions:[]};
const decode=c=>{const {base64,...rest}=c;return {...rest,data:new Uint8Array(Buffer.from(base64,'base64'))}};
const channels=[decode({...b.texture,id:'base',kind:'baseColor'}),...b.channels.map(decode)];
const nm=channels.find(c=>c.id==='nm');if(nm)channels.push({...nm,id:'normal-assumed-opengl',kind:'normal',sourceConvention:'opengl',targetConvention:'opengl'});
const t=performance.now(),out=M.bake(source,target,plan,channels,96,96);
assert(out.geometry.occupiedTexels>0);assert(out.outputs.every(c=>c.report.acceptedTexels<=out.geometry.acceptedTexels));
const result={kind:'real ICE to QBZ95 experimental diagnostics',sha:process.env.GITHUB_SHA||null,rankMs,bakeMs:performance.now()-t,sourceParts:b.source.parts.length,targetParts:b.target.parts.length,rankingSummary:summary,ranking:rank.results,inventory:b.inventory,material:out.report,limits:['ranked candidates not verified semantic matches','whole-mesh diagnostic does not use suggestions as confirmed mappings','normal convention assumed only for numeric experiment, not established for game','m and edge kept auxiliary, not called roughness or metallic','no source/output texture bytes emitted']};
fs.writeFileSync(__dirname+'/semantic-material-real.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,ranking:undefined}));
