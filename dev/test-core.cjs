// Standalone offline tests. Only our own local tool sources are parsed here.
'use strict';
function runChecks(start,page) {
  let checks=0;
  function ok(value,what){if(!value)throw Error(what);checks++;}
  const eq=(a,b,what)=>ok(JSON.stringify(a)===JSON.stringify(b),what);
  const copy=v=>JSON.parse(JSON.stringify(v));
  const cut=(src,left,right)=>{
    const first=src.indexOf(left),last=src.indexOf(right,first+left.length);
    if(first<0||last<first)throw Error('Missing source marker '+left);
    return src.slice(first,last);
  };
  for(const html of [page,start]){
    for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
    const checker=cut(html,'function projectChecker(root)','function show(x)');
    const lib=new Function(checker.replace('function projectChecker(root){','const root={querySelector(){return {selectedIndex:1}}};')+
      '\nreturn {texts,parseText,analyze,compare,maskPath,mapProfile,skinSignals,compareSkinSignals};')();
    const {texts,parseText,analyze,compare,maskPath}=lib;
    ok(Object.values(texts).every(s=>s.split('|').length===5&&s.split('|').every(Boolean)),'five labels per phrase');
    const a={format:'ironsight-map',version:1,saved:'t0',groups:{g1:'abc'},objects:[
      {id:'a',type:'brush',ref:'box',pos:[-10,11,21],rot:[20,0,0],size:[2,2,1],group:'g1'},
      {id:'b',type:'entity',ref:'spawn_eden',pos:[0,0,0],locked:true},
      {id:'c',type:'entity',ref:'spawn_naf',pos:[0,0,0],hidden:true}]};
    const first=analyze(parseText(JSON.stringify(a)),'map');
    ok(first.known&&first.map.unique&&first.count===0,'v1 map');
    const stats=first.map.totals;
    eq([stats.groups,stats.hidden,stats.locked,stats.naf,stats.eden,stats.brush,stats.entity],[1,1,1,0,1,1,2],'totals');
    const b=copy(a);
    b.saved='t1';b.objects.reverse();
    const diff=()=>compare(a,b,true,true);
    ok(diff().count===0&&diff().reordered,'reorder without phantom edits');
    b.objects[2].pos[0]=30;
    const dd=diff();
    eq([dd.count,dd.changes[0].path,dd.changes[0].right],[1,'/objects/0/pos/0','/objects/2/pos/0'],'changed coordinate and paths');
    b.objects.splice(1,1);
    eq(diff().changes.map(c=>c.op),['~','-'],'one edit and one removal');
    b.objects[1].id='c';
    const badId=analyze(b,'map');
    ok(!badId.map.unique&&badId.warnings.some(x=>x.code==='mapId'),'duplicate id');
    for(const [name,patch] of [
      ['mapVec',{pos:[0,0]}],['mapSize',{size:[2,0,1]}],['mapSize',{scale:-1}],
      ['mapGroup',{group:'missing'}],['mapImport',{type:'import',ref:'missing'}],
      ['mapRef',{ref:'other'}],['mapId',{id:'__proto__'}]
    ]){
      const v=copy(a);Object.assign(v.objects[0],patch);
      ok(analyze(v,'map').warnings.some(w=>w.code===name),name);
    }
    ok(!analyze({...a,version:2},'map').known,'unsupported version');
    for(const k of ['groups','imgs','imports']){
      const path=maskPath('/'+k+'/x/name',{[k]:{x:{name:'secret'}}},new Map());
      ok(!path.includes('/x/')&&path.endsWith('/name'),'alias even a known field used as ID');
    }
    const {skinSignals,compareSkinSignals}=lib;
    const testSkin={
      format:'ironsight-skin',version:1,model:{kind:'game',id:'hidden-weapon'},
      slots:[{layers:[{type:'camo',img:'hidden-id',opacity:0.01,where:'main'}]}],
      imgs:{'hidden-id':{src:'hidden-image'}},saved:'t0',
      zones:{Main:{parts:[4,1,0],fill:'Pattern A',placement:{repeats:[3,3],offset:[1,2]},
                   finish:{wear:0,metallic:0.56},motion:{speed:1.2,enabled:true}},
             Accent:{parts:[2],fill:'Plain',finish:{metal:0,tint:{color:'hidden-black'}}},
             Detail:{parts:[3]},Extra:{parts:[]}},
      modelOptions:{opticId:'hidden-scope'},brightness:0
    };
    const summary=skinSignals(testSkin).summary;
    eq([summary.definitions,summary.zones.Main.parts,summary.zones.Extra.parts],[4,3,0],'explicit zone lists including empty');
    eq([summary.groups.placement,summary.groups.motion,summary.groups.finish,summary.groups.fill,summary.groups.images,summary.groups.target,summary.groups.optic,summary.groups.tone],[4,2,4,2,1,2,1,1],'field counts');
    const after=copy(testSkin);
    after.saved='t1';
    const delta=()=>compareSkinSignals(testSkin,after);
    eq(delta().model,'same','same model');
    ok(Object.values(delta().groups).every(v=>v.same>0&&!v.removed&&!v.changed&&!v.added),'saved time excluded');
    after.model.id='hidden-other-model';
    after.zones.Main.placement.repeats[0]=5;
    after.zones.Main.motion.speed=0.7;
    after.zones.Main.finish.roughness=0;
    delete after.zones.Accent.finish;
    after.slots[0].layers[0].img='hidden-renamed-id';
    after.imgs={'hidden-renamed-id':{src:'hidden-image'}};
    const edited=delta();
    const main=edited.zones.Main;
    eq([edited.model,main.placement.changed,main.motion.changed,main.finish.added,edited.zones.Accent.finish.removed,edited.groups.images.same],
       ['different',1,1,1,2,1],'movement, finish, repeat, model, resolved image');
    after.imgs['hidden-renamed-id'].src='hidden-different';
    eq(delta().groups.images.changed,1,'underlying image changes');
    delete after.zones;
    const dropped=delta();
    eq([dropped.right.definitions,dropped.groups.parts.removed,dropped.groups.fill.removed,dropped.groups.motion.removed],[0,6,2,2],'tile without zones');
    ok(!JSON.stringify(dropped).includes('hidden-'),'no raw identifiers, colours or URLs in the skin summary');
    const list={zones:[{name:'Main',parts:[1,2,2]},{id:'Detail',parts:[1,3]}]};
    const other=copy(list);other.zones.reverse();
    const aligned=compareSkinSignals(list,other);
    eq([aligned.left.duplicateEntries,aligned.left.overlappingEntries,aligned.model],[1,1,'unknown'],'same-set IDs only');
    eq(aligned.groups.parts.changed,0,'explicit zone reorder');
    const scoped=skinSignals({slots:[{zones:{Main:{parts:[0]}}},{zones:{Main:{parts:[0]}}}]}).summary;
    eq([scoped.definitions,scoped.zones.Main.parts,scoped.overlappingEntries],[2,null,0],'multiple slots no invented counts or duplicate IDs');
    for(const zones of [[{id:2,parts:[1]}],[{key:'main'},{name:'MAIN'}],{accent:{name:'extra'}},{unrecognised:{}},[],null]){
      const ref=skinSignals({zones}).summary;
      ok(!ref.definitions&&ref.unread>0,'ambiguous zone mapping');
    }
    const layerTarget=skinSignals({slots:[{layers:[{zones:['Main','Accent']}]}]}).summary;
    eq([layerTarget.definitions,layerTarget.groups.target,layerTarget.unread],[0,2,0],'zone targets on a layer are distinct from definitions');
    const unknown=skinSignals({geo:{parts:[12]},imgs:{zones:{Main:{}}},model:{kind:'import',glb:'zones'},generic:[1]}).summary;
    eq(unknown.groups,{},'no geometry or image keys treated as settings');
    eq(compareSkinSignals({move:[]},{move:'[]'}).groups.motion.changed,1,'container and string are distinct');
    ok(skinSignals({parts:Array(40001).fill(1)}).summary.truncated,'bounded observations');
    let duplicate=false;
    try{parseText('{"name":"a","name":"b"}');}catch{duplicate=true;}
    ok(duplicate,'JSON duplicate keys');
  }
  const safe=cut(start,'  function safe(path)','  function decode(raw');
  const code=safe+'\nconst Archive={safe};const '+cut(start,'privatePath=/(^','const category = k =>');
  const {classify,identify}=new Function(code+'\nreturn {classify,identify};')();
  for(const path of ['AccountLaunch/tools/v1.2-03/workshop/index.html','root/ACCOUNTLAUNCH/toOls/MapMaker/index.html','AccountLaunch/tools/current.json']){
    ok(classify(path,false),'approved file '+path);
  }
  for(const path of ['AccountLaunch/index.html','AccountLaunch/tools/v/mapmaker/private.skin.json','profiles/AccountLaunch/tools/current.json','AccountLaunch/tools/Cache/mapmaker/index.html','AccountLaunch/tools/../mapmaker/index.html','WebView2/cache/ui/index.html','Workshop.local.html','Lab.html']){
    ok(!classify(path,true),'excluded file '+path);
  }
  ok(!identify('<html data-tool="revival-local"><title>Map Maker</title>'),'renamed local build');
  eq(identify('<title>Weapon Workshop</title>\nconst VERSION="0.13.3";').declared,'0.13.3','declared editor version');
  ok(!identify('<title>Camo Workshop</title>'),'legacy title separated');
  const weapon=identify('<title>Weapon Workshop 0.13.1</title>\nconst VERSION="0.14.0";\nOpen a Camo Workshop design | Shows on | Zones main ACCENT Detail extra | Finish per zone');
  eq([weapon.candidate,weapon.titleVersion,weapon.declared],['Workshop','0.13.1','0.14.0'],'independent version strings');
  eq(weapon.labels,['legacyDesign','layerTarget','namedZones','zoneFinish'],'workshop labels');
  eq(identify('<title>Map Maker</title> Draw outline (O) — Cut (X) — Round pieces — Shows on').labels,['drawOutline','cutX','roundPiece'],'map labels');
  eq(identify('<title>Weapon Workshop</title> Where it goes | Main | Detail | Extra | Cut block').labels,[],'no inferred features');
  const messages=new Function(cut(start,'const msg = {','</script>')+'return msg;')();
  ok(Object.values(messages).every(s=>s.split('|').length===5&&s.split('|').every(Boolean)),'five scanner translations per phrase');
  return checks;
}

if(typeof module!=='undefined'&&require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  console.log('PASS',runChecks(read('Start.html'),read('ProjectCheck.html')),'assertions');
}
