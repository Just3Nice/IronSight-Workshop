// This transformer is intentionally version-specific. Never try a partial
// match or use offsets against another page. Inputs stay in this browser.
const origins={
  skin:{title:'Weapon Workshop 0.13.1',file:'Workshop.local.html',bytes:274661,hash:'090cc74fb40398573ea0998ea4793b05d7392f262c114288da246fe85c10ad97',begin:468,end:2719,markup:456},
  map:{title:'Map Maker',file:'MapMaker.local.html',bytes:152250,hash:'70357f52c882510736279f8e6260be678ca83f5e0567af74aabfbe64e57dc613',begin:378,end:1702,markup:369}
};
async function digest(bytes){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
const saveCode="const LAUNCHER=null;const launcherCall=async()=>{throw Error(Local.t('failed'));};function download(n,b){return Local.save(n,b,toast);}";
function transform(kind,source){
  const meta=origins[kind],lines=source.split('\n'),patches=[];
  const get=(a,b=a)=>lines.slice(a-1,b).join('\n');
  const one=(line,text)=>patches.push([line,line,text]);
  const range=(a,b,text)=>patches.push([a,b,text]);
  const change=(line,from,to)=>{
    const s=get(line);if(!s.includes(from))throw Error('Anchor '+line);
    one(line,s.replace(from,()=>to));
  };
  if(kind==='map'){
    one(564,get(564)+'\n'+mapProfile.toString()+'\n'+mapMeasure.toString()+'\n'+planShape.toString()+'\n'+mapDrawing.toString()+'\n'+mapTools.toString()+'\nconst LabMap=mapTools();let Drawing=null;');
    one(673,get(673)+' bmp.close?.();');
    one(1701,get(1701)+'\nLocal.setup(LabMap.catalog());Drawing=mapDrawing();mapPanel(Drawing,Local);');
    one(758,"  if(CAT.failed)t.append(el('p','warn',Local.word('openLib')));");
    change(919,'null, legend','null, Local.printed(legend)');
    one(928,"    const e=el('div','emptydet');e.append(el('p',null,Local.word('emptySelection')));");
    change(1321,'null, title','null, Local.printed(title)');
    change(1323,'createTextNode(it.name)','createTextNode(Local.word(it.key))');
    change(1328,'"Game models"',"Local.word('models')");
    one(1329,"  p.append(el('p','small',Local.word('mapInstruction')));");
    change(1330,'"Search the library"',"Local.word('searchlib')");
    change(1331,'"My pieces"',"Local.word('pieces')");
    one(622,'function nodeFor(d,assets=S.imports) {');
    change(630,'S.imports.get','assets.get');
    one(633,'    LabMap.fillNode(g,d,ph,assets);');
    one(746,"    d.style.backgroundImage='url('+Local.asset('models/thumbs/'+m.thumb[0])+')';d.style.backgroundSize='1000% auto';");
    change(840,'scene.remove(h);','scene.remove(h);h.geometry.dispose();h.material.dispose();');
    one(843,'  LabMap.attach();');
    change(940,'gacts); return;', 'gacts); LabMap.rotationBar(det); return;');
    one(926,'LabMap.clearGuide();'+get(926));
    one(954,get(954).split('(k, v) =>')[0]+'(k,v)=>LabMap.resizeBrush(d,k,v))); LabMap.anchorBar(det,d);');
    // Save only this project's pieces. The global browser list stays available
    // for placement, but is never implicitly attached to someone else's map.
    change(968,'groups: S.groups','groups: S.groups,pieces:LabMap.documentPieces()');
    change(1244,'S.pieces.push(','LabMap.addPiece(');
    change(1334,'of S.pieces','of LabMap.allPieces()');
    change(1338,'S.pieces = S.pieces.filter(z => z !== pc);','LabMap.dropPiece(pc);');
    change(1423,'pieces: S.pieces','pieces: LabMap.documentPieces()');
    range(975,983,[
      'function restore(json,keep){return LabMap.restoreMap(json,keep);}',
      'function undo(){LabMap.history(true);}',
      'function redo(){LabMap.history(false);}'
    ].join('\n'));
    one(985,'function save(){LabMap.autosave();}');
    range(997,1007,"tc.addEventListener('dragging-changed',e=>LabMap.startDrag(e.value));\ntc.addEventListener('objectChange',LabMap.changed);");
    one(1135,'  LabMap.rotate(deg);');
    change(1253,'S.hist.push(last);','LabMap.startNew();');
    range(1380,1420,saveCode);
    one(1425,'const fileName=()=>Local.safeName(S.name);');
    range(1427,1454,"$('#openFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';LabMap.open(f);});\nfunction exportGlb(){return LabMap.exportLevel();}");
    range(1458,1476,"function testInGame(){showHelp('howgame');}");
    one(1499,'let labIncoming=0;'+get(1499)+' const revision=++labIncoming;$("#impAdd").disabled=true;');
    range(1502,1507,[
      "    Local.need(f.size>0&&f.size<=100*1048576,'large');",
      "    const {scene:obj}=await Local.mesh.decode(await f.arrayBuffer(),ext);",
      "    if(revision!==labIncoming)return;",
      "    $('#impUnits').value=ext==='fbx'?'0.01':'1';"
    ].join('\n'));
    one(1509,get(1509).replace('catch (err) {','catch (err) { if(revision!==labIncoming)return;'));
    range(1537,1545,[
      "$('#impAdd').addEventListener('click',async()=>{",
      "  if(!imp.obj||!LabMap.idle())return;",
      "  const source=imp.obj,key=labIncoming,token=LabMap.location(),cache=new Map();$('#impAdd').disabled=true;",
      "  try{",
      get(1540),
      "    const glb=await Local.glbOf(source);",
      "    await addImport(id,name,glb,$('#impCat').value,$('#impCol').value,cache);",
      "    Local.need(key===labIncoming&&source===imp.obj&&LabMap.same(token)&&$('#dImp').open,'change');",
      "    S.imports.set(id,cache.get(id));impStep(3);",
      get(1542,1543),
      "  }catch(e){if(key===labIncoming){$('#impAdd').disabled=false;$('#impNotes').replaceChildren(el('p','err',e.message||Local.t('bad')));}}",
      "});"
    ].join('\n'));
    one(1548,'async function addImport(id,name,glb,cat,col,pool=S.imports){');
    one(1549,"  const gl=await Local.mesh.decode(glb,'glb');");
    change(1551,'S.imports.set','pool.set');
    one(1553,get(1553).replace('async function','function').replace('importMeshes(id)','importMeshes(id,pool=S.imports)').replace('S.imports.get','pool.get'));
    for(const i of [669,732])change(i,'fetch(','Local.read(');
  }else{
    // Reuse the user's own slot constructor and geometry loaders in a detached
    // lexical scope. No game source, asset or user path is stored in this kit.
    const scope=[
      'function workshopDraft(S,holder){',
      'const M={addSlot:null},slot=()=>S.slots[S.cur];',
      'function meshes(){const ms=[];holder.traverse(m=>{if(m.isMesh&&!m.userData.overlay)ms.push(m);});return ms;}',
      'function syncUvTris(){}',
      get(684,695).replace('o.mask || null, edge: o.edge || null','LabSkin.coverage(o.mask),edge:LabSkin.coverage(o.edge)'),
      get(885),get(886).replace('if (!meta) return;',"Local.need(meta,'asset');"),
      get(889).replace('fetch(','Local.read('),
      "LabSkin.checkGame(g,S.res);",
      "if(g.v===3){Local.need(Array.isArray(g.tex)&&g.tex.length>0&&g.tex.length*S.res*S.res*8<=536870912,'large');return buildV3(g,meta,id,keepLayers);}",
      get(891).replaceAll('.catch(() => null)',''),get(893,909),'}',
      get(927,930).replaceAll('.catch(() => null)',''),get(932,946),'}',
      get(964),get(966).split(';')[0]+';',
      "    const {scene:obj,glb}=await Local.mesh.decode(glbBuf||await f.arrayBuffer(),ext,S.res),gltf=true;",
      get(974,976),get(978,998),get(1000),'}',
      get(2676,2686),
      'return {loadGun,importModel,applyGeoDoc,added:()=>M.addSlot};}'
    ].join('\n');
    one(638,get(638)+'\n'+scope+'\n'+skinTools.toString()+'\n'+skinGestures.toString()+'\nlet Fitting=null,Transfer=null;const LabInput=skinGestures(),LabSkin=skinTools();\n'+nativeFitting.toString()+'\n'+layerTransfer.toString());
    change(1234,'null, d.name','null, Local.printed(d.name)');
    one(1281,"  if(!s){box.append(el('p','empty',Local.word('pickFirst')));return;}");
    one(1297,"  if(!S.slots.length){b.append(el('p','empty',Local.word('pickFirst')));return;}");
    change(1303,'null, label','null, Local.printed(label)');
    one(1319,"  if(!s){p.append(el('p','empty',Local.word('layerProps')));return;}");
    change(1321,'KINDS[L.type].name + " layer"','Local.printed(KINDS[L.type]?.name||L.type)');
    change(1356,'"Animation"',"Local.word('animation')");
    change(1391,'"Finish · "',"Local.word('finish')+' · '");
    change(1393,'null, t','null, Local.printed(t)');
    change(1402,'"In-game effects"',"Local.word('effects')");
    one(1446,"  $('#libq').placeholder=Local.word('libq');");
    one(1452,"  if(!src.length){box.append(el('p','empty',Local.word('openLib')));return;}");
    one(1472,"  if(!GUNS.length){box.append(el('p','empty',Local.word('openLib')));return;}");
    // All makeCanvas callers here hold 2D rasters. Mixing GPU and software
    // scaling of the same alpha mask can change the colours after reopening.
    change(683,'return c;', 'c.getContext("2d",{willReadFrequently:true});return c;');
    change(691,'o.mask || null, edge: o.edge || null','LabSkin.coverage(o.mask),edge:LabSkin.coverage(o.edge)');
    one(657,'function loadImg(src){return LabSkin.picture(src);}');
    range(1433,1443,'async function modelDoc(meta){return LabSkin.packed(meta);}');
    change(1943,'"Loading the library…"',"Local.t('noLib')");
    for(const n of [673,829])change(n,'fetch(','Local.read(');
    // Keep temporary texture composition on one Canvas backend across resizes.
    change(789,'S.slots.some(s => s.layers.some(animOf))','(S.slots.some(s=>s.layers.some(animOf))||Fitting?.backgroundMotion())');
    one(794,'  Fitting?.backgroundMotion(true);'+get(794));
    one(807,"const cloneLayers=s=>s.layers.map(l=>l.anim?{...l,anim:{...l.anim}}:{...l});");
    one(808,'function pushHist(e){LabInput.record(e);}');
    change(809,'kind: "props"','fx:S.fx,kind:"props"');
    one(812,get(812)+"\n if(e.kind==='tiles')return LabInput.undoTiles(e,s); if(e.kind==='resolution')return LabInput.restoreSize(e);");
    change(813,'kind: "props"','fx:S.fx,kind:"props"');
    one(814,"    if('fx' in e)S.fx=e.fx;"+get(814));
    range(820,821,'function undo(){LabSkin.track(true);}\nfunction redo(){LabSkin.track(false);}');
    range(885,914,"async function loadGun(id,keep){return LabSkin.attempt('game',id,keep);}");
    range(927,951,'');
    range(964,1008,"async function importModel(file,buf){if(S.dirty&&!confirm(Local.t('current')))return;return LabSkin.attempt('import',{file,buf});}");
    change(1047,'return {slot:',"const trace=LabSkin.hitInfo(m,h.faceIndex,s);if(!trace&&['paint','erase','fill'].includes(S.tool))return null;return {...trace,slot:");
    one(1077,get(1077)+' LabInput.keep(c,X,Y,r);');
    one(1083,'function strokeStart(target,s){LabInput.start(target,s);}');
    range(1095,1097,'function strokeCancel(){return LabInput.cancel();}\nfunction strokeEnd(){LabInput.finish();}');
    for(const n of [1119,1155,1214])change(n,'paintTarget(','LabInput.target(');
    change(1130,'pushHist({','pushHist(T.created||{');
    change(1086,'last = stroke[key]',"last = stroke[key]?.island===hit.island?stroke[key]:null");
    change(1092,'{x: hit.x, y: hit.y}', '{x:hit.x,y:hit.y,island:hit.island}');
    range(1099,1112,'function islandsOf(s){return LabSkin.islands(s);}');
    change(1113,'{ const d =','{ if(!(Math.abs(LabSkin.area(q))>1e-12))return false;const d =');
    one(1116,'function fillPiece(x,y,only,face){');
    change(1118,'hit = I.tris.findIndex','hit = Number.isInteger(face)?face:I.tris.findIndex');
    change(1144,'fillPiece(h.x, h.y, e.shiftKey)','fillPiece(h.x,h.y,e.shiftKey,h.triangle)');
    change(1330,'S.imgs.get(c.img).src','Local.asset(S.imgs.get(c.img)?.src)');
    range(1412,1417,'function setRes(r){LabInput.setSize(r);}\nfunction resizeTargets(r){S.res=r;\n'+get(1414,1415)+'\n}');
    range(1853,1857,'function autosave(){LabInput.autosave();}');
    one(2706,get(2706)+'\nLabInput.bind();Local.setup(LabSkin.catalog());Fitting=nativeFitting();Transfer=layerTransfer();');
    one(1986,get(1986)+" if(Fitting?.active())return toast(Fitting.word('returnFirst'));");
    one(1036,get(1036)+" Fitting?.toolChanged(t);");
    change(1300,'uvFit();','uvFit(); Fitting?.highlight(i); Fitting?.sync();');
    one(1485,'function hasWork(){return Boolean(S.model&&(S.dirty||S.model.edited||S.slots.some(s=>s.layers.length>1)));}');
    range(1492,1494,'  copyskin: LabSkin.copy,pasteskin: LabSkin.paste,');
    range(1553,1562,'function studioShot(){return LabSkin.pictureOfScene(true);}');
    range(1574,1582,'function renderView(){LabSkin.compare();}');
    range(1645,1685,saveCode);
    one(1686,'const fileName=()=>Local.safeName(S.model?.name);');
    range(1696,1697,'function saveProject(){return LabSkin.saveNow();}');
    range(1700,1741,[
      "$('#openFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';",
      " if(f&&(!S.dirty||confirm(Local.t('current'))))await LabSkin.attempt('file',f);});",
      "function checkDoc(d){return LabSkin.check(d);}",
      "function openDoc(d){return LabSkin.replace('project',d);}"
    ].join('\n'));
    range(1743,1761,'function exportAll(){return LabSkin.exportCurrent(true);}');
    one(1769,"  const r=c.toDataURL('image/jpeg',.2);Local.need(r.startsWith('data:image/jpeg;')&&r.length*.75<=maxBytes,'large');return r;");
    one(1771,"function sendIn(){return LabSkin.flatExport(sendInLocal,'.irskin');} async function sendInLocal(){");
    range(1774,1779,"  const {tex,view}=LabSkin.votingPicture();");
    one(1815,"function testInGame(){return LabSkin.flatExport(testLocal,'.irtest');} async function testLocal(){");
    range(1846,1850,'function screenshot(){return LabSkin.pictureOfScene(false);}');
    range(2017,2024,'function syncUvTris(){LabSkin.rebuildUV();}');
    change(2325,'S.hist.pop(); modelApply(e); historyUI();','modelApply(e); LabSkin.cancelModel(e);');
    change(2326,'S.hist.pop(); historyUI();','LabSkin.cancelModel(e);');
    one(2666,'function geoDoc(full){return geoDoc0(full);}');
    change(2671,'pos: f(g.attributes.position.array)','pos:f(LabSkin.positions(m))');
    range(2687,2691,'function exportObj(){return LabSkin.exportCurrent(false);}');
  }
  let start=meta.begin;
  const program=[];
  for(const [a,b,replacement] of patches.sort((x,y)=>x[0]-y[0])){
    if(start>a||b>meta.end)throw Error('Overlapping edit '+a);
    if(start<a)program.push(get(start,a-1));
    program.push(replacement);start=b+1;
  }
  if(start<=meta.end)program.push(get(start,meta.end));
  const ui=get(1,meta.markup).split('\n').filter((_,i)=>i!==3).join('\n');
  const js=program.join('\n').replaceAll('rvmm_','rvLab03_map_').replaceAll('rvww_','rvLab03_skin_');
  if(/\bfetch\s*\(|window\.claude|<script[^>]*src=/i.test(js+'\n'+ui))throw Error('Unexpected external resource');
  return {ui,js};
}
async function makePage(kind,source,language,library,reader){
  if(await digest(source)!==origins[kind].hash)throw Error('Unexpected source');
  const {ui,js}=transform(kind,new TextDecoder('utf-8',{fatal:true}).decode(source));
  const tag=code=>'<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</'+'script>';
  const meta='<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src blob: data:; connect-src blob: data:; worker-src blob:; form-action \'none\'; base-uri \'none\'; object-src \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1">';
  const app='function labLaunch(Local){\n'+js+'\n}\n'+catalogueView.toString()+'\n'+editorLabels.toString()+'\n'+projectShelf.toString()+'\n'+legacyPacks.toString()+'\n'+legacyModels.toString()+'\n'+localMeshIO.toString()+'\n'+offlineShell.toString()+'\nofflineShell('+JSON.stringify(kind)+','+language+',labLaunch);';
  const cover=document.getElementById('localCover').innerHTML.replace('@@NAME@@',origins[kind].title);
  return '<!doctype html>\n<html lang="en" data-tool="revival-local">\n'+meta+'\n'+ui.replace(/<title>/,'<title>[Local] ')+'\n'+cover+'\n'+tag(library)+tag(reader)+tag(document.getElementById('attachments').textContent)+(kind==='skin'?tag(assemblyArchive.toString()+'\n'+workshopSamples.toString()+'\n'+fittingLanguage.toString()+'\n'+fittingPanel.toString()+'\n'+transferWords.toString()+'\n'+transferPanel.toString()):tag(geometryResults.toString()+'\n'+geometryStyle.toString()+'\n'+mapWords.toString()+'\n'+mapPanel.toString()))+tag(app)+'\n</body></html>';
}
