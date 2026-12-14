'use strict';
const assert=require('node:assert/strict');
const {irc2Audit104,irc2EncodeChecked104}=require('./irc2-export-guard.cjs');
async function suite(){
 let n=0;const ok=(v,m)=>{assert.ok(v,m);n++};
 const layer=recipe=>({recipe,op:100,bm:'normal',vis:true,mask:{kind:'none',inv:false},tune:{h:0,s:100,b:0,c:0},tint:{s:0,c:'#ffffff'},edits:[]});
 const fixture=()=>{
  const stacks=[{layers:[layer({sol:'#123456'})]},{layers:[layer({v:'carbon'})]}],design={zones:Array.from({length:4},()=>({f:'a',c:'#abcdef',s:100,r:0,x:50,y:50,gl:20,me:30,tc:'#ffffff',ts:0,w:0,sc:0})),over:{},stickers:[],blend:{o:100,m:'normal'}};
  const decode=l=>JSON.parse(JSON.stringify({op:l.op,bm:l.bm,vis:l.vis,mask:l.mask,t:l.tune,ti:l.tint,e:l.edits}));
  return {stacks,design,surfaces:new Map(),bank:new Map(),model:{},canZip:true,points:0,pointLimit:3000,layerLimit:10,recipeObject:()=>({v:3,a:[{sol:'123456'}],b:[{v:'carbon'}]}),parseDesign:()=>({ver:3,over:{},stickers:[],a:stacks[0].layers.map(decode),b:stacks[1].layers.map(decode),blend:{...design.blend},zones:design.zones.map(z=>({...z}))}),finish:false};
 };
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
 for(const [key,change] of [
 ['compositing',p=>p.a[0].bm='multiply'],
 ['compositing',p=>p.a[0].op=99],
 ['compositing',p=>p.a[0].vis=false],
 ['active mask',p=>p.a[0].mask={kind:'paint',inv:false,strokes:[[2]]}],
 ['tone',p=>p.a[0].t.h=12],
 ['active tint',p=>p.a[0].ti={s:10,c:'#123456'}],
 ['edits',p=>p.a[0].e.push({x:0,y:0,m:0,c:'#123456',t:50})],
 ['Pattern blend',p=>p.blend.o=99],
 ['Zone material',p=>p.zones[2].me=0],
 ['layer count',p=>p.b=[]]
 ]){const f=fixture(),parse=f.parseDesign;f.parseDesign=()=>{const p=parse();change(p);return p};const x=irc2Audit104(f);ok(!x.candidate&&x.blockers.some(s=>s.includes(key)),key);}
 const duplicate=fixture();duplicate.stacks[0].layers[0].mask={kind:'color',inv:false,cols:['#abcdef','#ABCDEF'],tol:25,soft:0};const dparse=duplicate.parseDesign;duplicate.parseDesign=()=>{const p=dparse();p.a[0].mask.cols=['#abcdef'];return p};ok(!irc2Audit104(duplicate).candidate,'duplicate mask colors cannot silently collapse');
 const neutral=fixture(),nparse=neutral.parseDesign;neutral.parseDesign=()=>{const p=nparse();p.a[0].mask.inv=true;p.a[0].ti.c='#000000';p.zones[0].c='#ABCDEF';return p};ok(irc2Audit104(neutral).candidate,'inactive settings and hex case are not active material loss');
 return n;
}
if(require.main===module)suite().then(n=>console.log('PASS IRC2 guard '+n+' assertions')).catch(e=>{console.error(e);process.exitCode=1});
module.exports=suite;
