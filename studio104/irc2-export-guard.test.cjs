'use strict';
const assert=require('node:assert/strict');
const {irc2Audit104,irc2EncodeChecked104}=require('./irc2-export-guard.cjs');
async function suite(){
 let n=0;const ok=(v,m)=>{assert.ok(v,m);n++};
 const fixture=()=>({stacks:[{layers:[{recipe:{sol:'#123456'}}]},{layers:[{recipe:{v:'carbon'}}]}],design:{zones:[],over:{},stickers:[],blend:{}},surfaces:new Map(),bank:new Map(),model:{},canZip:true,points:0,pointLimit:3000,layerLimit:10,recipeObject:()=>({v:3,a:[{sol:'123456'}],b:[{v:'carbon'}]}),parseDesign:()=>({ver:3,over:{},stickers:[]}),finish:false});
 const a=fixture(),audit=()=>irc2Audit104(a);
 ok(audit().candidate,'recipe candidate');
 ok((await irc2EncodeChecked104(audit,async()=> 'abcd')).code==='IRC2-abcd','native prefix unchanged');
 for(const [key,change] of [
 ['Paint',f=>f.surfaces.set('gun',{layers:[{mat:{}}]})],
 ['bank',f=>f.bank.set('other',{})],['variant',f=>f.model.variantOf='base'],
 ['moduleZones',f=>f.design.moduleZones={other:[1]}],
 ['metadata',f=>f.finish=true],['raster',f=>f.stacks[0].layers[0].recipe=null],
 ['name',f=>f.stacks[0].layers[0].label101='ICE'],['point',f=>f.points=3001],
 ['layer count',f=>f.stacks[0].layers=Array.from({length:11},()=>({recipe:{}}))],
 ['Picture',f=>f.design.stickers.push({t:'picture',u:0,v:0})],
 ['precision',f=>f.design.stickers.push({t:'star',u:.123456,v:0})],
 ['parser',f=>f.parseDesign=()=>null],
 ['overrides',f=>f.recipeObject=()=>({v:3,o:{lazy:[[1,2]]}})],
 ['stickers',f=>f.recipeObject=()=>({v:3,k:[['missing'] ]})],
 ['400000',f=>f.recipeObject=()=>({v:3,x:'é'.repeat(200001)})]
 ]){const f=fixture();change(f);const x=irc2Audit104(f);ok(!x.candidate&&x.blockers.some(s=>s.includes(key)),key);}
 ok(!(await irc2EncodeChecked104(audit,async()=> 'a'.repeat(40001))).code,'compressed size refusal');
 ok(!(await irc2EncodeChecked104(audit,async()=> 'a+b/')).code,'alphabet refusal');
 ok((await irc2EncodeChecked104(audit,async()=> 'a'.repeat(40000))).code.length===40005,'encoded boundary');
 const race=fixture();ok(!(await irc2EncodeChecked104(()=>irc2Audit104(race),async()=>{race.surfaces.set('new',{});return 'abcd'})).code,'new raster during compression');
 const edit=fixture();ok(!(await irc2EncodeChecked104(()=>irc2Audit104(edit),async()=>{edit.recipeObject=()=>({v:3,a:[{sol:'ffffff'}]});return 'abcd'})).code,'recipe changed during compression');
 return n;
}
if(require.main===module)suite().then(n=>console.log('PASS IRC2 guard '+n+' assertions')).catch(e=>{console.error(e);process.exitCode=1});
module.exports=suite;
