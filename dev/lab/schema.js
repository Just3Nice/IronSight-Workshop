// Map Maker v1 uses positions in cm, Euler angles in degrees (YXZ),
// brush dimensions in m, and one scale factor per object.
function mapProfile(doc,problem) {
  const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const key=v=>typeof v==='string'&&v.trim().length>0&&v.length<=512&&!['constructor','__proto__','prototype'].includes(v);
  const triple=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
  const dims=v=>triple(v)&&v.every(s=>s>0);
  const brushes=new Set(['box','wall','floor','ramp','stairs','cyl','door','cover']);
  const entities=new Set(['spawn_naf','spawn_eden','site_a','site_b','flag_naf','flag_eden','point','supply','light','oob']);
  const groups=record(doc.groups)?doc.groups:{}, imports=record(doc.imports)?doc.imports:{};
  const pieces=Array.isArray(doc.pieces)?doc.pieces:[];
  const totals={brush:0,entity:0,model:0,import:0,hidden:0,locked:0,groups:Object.keys(groups).length,pieces:pieces.length,assets:Object.keys(imports).length,naf:0,eden:0};
  const idSet=new Set(),pieceSet=new Set();
  let unique=true;
  const path=(p,k)=>p+'/'+String(k).replaceAll('~','~0').replaceAll('/','~1');
  if(doc.format!=='ironsight-map'||doc.version!==1)problem('/format','mapFormat');
  if(!Array.isArray(doc.objects))problem('/objects','bad');
  if(doc.groups!=null&&!record(doc.groups))problem('/groups','bad');
  if(doc.imports!=null&&!record(doc.imports))problem('/imports','bad');
  if(doc.pieces!=null&&!Array.isArray(doc.pieces))problem('/pieces','bad');
  for(const [id,name] of Object.entries(groups)){
    if(!key(id)||typeof name!=='string')problem(path('/groups',id),'bad');
  }
  for(const [id,im] of Object.entries(imports)){
    const p=path('/imports',id);
    if(!key(id)||!record(im)||typeof im.glb!=='string'||!im.glb.length)problem(p+'/glb','glb');
  }
  function visit(o,p,inside){
    if(!record(o)){problem(p,'bad');if(!inside)unique=false;return;}
    if(!inside){
      if(!key(o.id)||idSet.has(o.id)){problem(p+'/id','mapId');unique=false;}
      idSet.add(o.id);
      if(o.hidden)totals.hidden++;
      if(o.locked)totals.locked++;
      if(o.group!=null&&o.group!==''&&(!key(o.group)||!own(groups,o.group)))problem(p+'/group','mapGroup');
    }
    if(!triple(o.pos))problem(p+'/pos','mapVec');
    if(o.rot!==undefined&&!triple(o.rot))problem(p+'/rot','mapVec');
    if(o.scale!==undefined&&(!Number.isFinite(o.scale)||o.scale<=0))problem(p+'/scale','mapSize');
    if(!['brush','entity','model','import'].includes(o.type)){problem(p+'/type','mapRef');return;}
    if(!inside)totals[o.type]++;
    if(!key(o.ref)||(o.type==='brush'&&!brushes.has(o.ref))||(o.type==='entity'&&!entities.has(o.ref)))problem(p+'/ref','mapRef');
    if(o.type==='brush'&&o.size!==undefined&&!dims(o.size))problem(p+'/size','mapSize');
    if(o.type==='import'&&(!key(o.ref)||!own(imports,o.ref)))problem(p+'/ref','mapImport');
    if(!inside&&!o.hidden&&o.type==='entity'){
      if(o.ref==='spawn_naf')totals.naf++;
      if(o.ref==='spawn_eden')totals.eden++;
    }
  }
  for(const [i,o] of (Array.isArray(doc.objects)?doc.objects:[]).entries())visit(o,'/objects/'+i,false);
  pieces.forEach((pc,i)=>{
    const p='/pieces/'+i;
    if(!record(pc)||!Array.isArray(pc.objs)){problem(p,'bad');return;}
    if(!key(pc.id)||pieceSet.has(pc.id))problem(p+'/id','mapId');
    pieceSet.add(pc.id);
    pc.objs.forEach((o,j)=>visit(o,p+'/objs/'+j,true));
  });
  return {totals,unique:unique&&Array.isArray(doc.objects)};
}
