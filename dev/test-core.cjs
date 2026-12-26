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
      '\nreturn {texts,parseText,analyze,compare,maskPath,mapProfile};')();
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
  return checks;
}

if(typeof module!=='undefined'&&require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  console.log('PASS',runChecks(read('Start.html'),read('ProjectCheck.html')),'assertions');
}
