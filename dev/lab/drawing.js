// Inserted next to mapTools inside the version-gated Map Maker. A contour is
// stored as an ordinary embedded GLB plus editable points inside GLB extras.
function mapDrawing(){
  'use strict';
  const T=THREE,geometry=planShape(),metrics=LabMap.metrics;
  const t=mapWords(Local.locale());
  const shapeOf=d=>{
    if(d?.type!=='import')return null;
    const item=S.imports.get(d.ref);
    let profile=null;
    item?.scene.traverse(m=>{if(m.isMesh&&m.userData.revivalPlan)profile=m.userData.revivalPlan;});
    try{return geometry.check(profile);}catch{return null;}
  };
  function pack(name,objects,groups={},imports={}){
    return {format:'ironsight-map',version:1,name,objects,groups,imports,pieces:[]};
  }
  const brush=(id,ref,pos,size,color,extra={})=>({id,type:'brush',name:id,ref,pos,size,rot:[0,0,0],scale:1,color,...extra});
  const entity=(id,ref,pos)=>({id,name:id,type:'entity',ref,pos,scale:1,rot:[0,0,0]});
  async function model(profile){
    const mesh=geometry.build(T,profile);
    const root=new T.Group();root.add(mesh);
    try{return await Local.glbOf(root);}
    finally{mesh.geometry.dispose();mesh.material.dispose();}
  }
  async function fixture(key){
    if(key==='cut')return pack(t('cut'),[
      brush('panel','box',[200,0,100],[4,.32,2],'#eb9954',{collision:true})
    ]);
    if(key==='L'){
      const p=geometry.preset('L'),buf=await model(p);
      return pack(t('outlineName'),[
        {id:'outline',type:'import',ref:'plan',name:t('outlineName'),pos:[200,0,150],rot:[0,0,0],scale:1}
      ],{},{plan:{name:t('outlineName'),glb:bufToB64(buf),cat:'Plan'}});
    }
    Local.need(key==='group');
    const pair={group:'g1'};
    const fixture=pack(t('group'),[
      brush('block-A','box',[-314,214,-82],[1.2,1.45,1.8],'#4975c8',{...pair,rot:[5,18,0]}),
      brush('block-B','box',[160,228,-211],[2.4,1.1,1.4],'#f19458',{...pair,rot:[8,-14,-17]}),
      brush('steps','stairs',[-58,195,194],[1.4,1.5,2.5],'#cfc7af',pair),
      brush('slope','ramp',[341,211,77],[1.75,1.25,2.9],'#46b39f',{...pair,rot:[0,12,0]}),
      brush('ground','floor',[0,-25,0],[12,.25,9],'#343f52',{locked:true}),
      brush('hidden','box',[-210,0,378],[.3,1.4,.3],'#ff0000',{hidden:true}),
      entity('A','spawn_naf',[-488,0,334]),entity('B','spawn_eden',[490,0,-320]),
      entity('flag','flag_naf',[-467,0,-298])
    ],{g1:t('group')});
    const own=new T.Group(),g=new T.Group();own.add(g);g.position.set(.1,.15,.2);g.rotation.y=.48;
    const token=new T.Mesh(new T.OctahedronGeometry(.52),new T.MeshStandardMaterial({color:0x71dccc,roughness:.28}));
    token.position.y=.45;g.add(token);
    try{
      fixture.imports.marker={name:'Marker',glb:bufToB64(await Local.glbOf(own)),cat:'Plan'};
    }finally{token.geometry.dispose();token.material.dispose();}
    fixture.objects.push({id:'marker',name:'Marker',type:'import',ref:'marker',pos:[408,0,308],rot:[7,-18,23],scale:1.17});
    return fixture;
  }
  const selected=()=>S.sel.length===1?S.objs.get(S.sel[0])?.d:null;
  function nextId(){
    let n=S.seq;
    while(S.objs.has('o'+n))n++;
    return 'o'+n;
  }
  function cut(d,axis,cm){
    Local.need(d&&S.objs.get(d.id)?.d===d&&LabMap.idle(),'change');
    const parts=geometry.cut(d,axis,cm,nextId(),metrics.position,BR);
    const rows=[...S.objs.values()].flatMap(o=>o.d===d?parts:[o.d]);
    LabMap.publish(rows,S.imports,parts.map(v=>v.id));
    return parts;
  }
  async function draw(profile,{edit=null,wall=false,origin=null}={}){
    const p=geometry.check(profile),centre=geometry.centre(p.points);
    const oldShape=shapeOf(edit);
    Local.need(LabMap.idle()&&(!edit||oldShape&&S.objs.get(edit.id)?.d===edit&&!edit.locked),'busy');
    const token=LabMap.location();
    const assets=new Map(S.imports);
    let ref='plan_'+crypto.randomUUID().replaceAll('-','');
    if(edit&&![...S.objs.values()].some(o=>o.d!==edit&&o.d.type==='import'&&o.d.ref===edit.ref)&&
      !LabMap.documentPieces().some(pc=>pc.objs.some(o=>o.type==='import'&&o.ref===edit.ref)))ref=edit.ref;
    const buf=await model(p);
    await addImport(ref,t('outlineName'),buf,'Plan',undefined,assets);
    Local.need(LabMap.same(token),'change');
    const d=edit?structuredClone(edit):{
      type:'import',id:nextId(),name:t('outlineName'),scale:1,rot:[wall?-90:0,0,0],
      pos:origin?origin.slice():[centre[0],0,wall?0:centre[1]]
    };
    if(edit){
      const old=geometry.centre(oldShape.points);
      const translated=metrics.position(edit,[(centre[0]-old[0])/100,0,(centre[1]-old[1])/100]);
      d.pos=translated.map(x=>+(x*100).toFixed(8));
    }
    if(wall&&!edit&&!origin)d.pos[1]=-Math.min(...p.points.map(q=>q[1]))+centre[1];
    d.ref=ref;
    const rows=[...S.objs.values()].map(o=>o.d===edit?d:o.d);
    if(!edit)rows.push(d);
    LabMap.publish(rows,assets,[d.id]);return S.objs.get(d.id).d;
  }
  async function openFixture(key){
    const token=LabMap.location();
    const doc=await fixture(key);
    Local.need(LabMap.same(token),'change');
    const f=new File([JSON.stringify(doc)],'demo.map.json',{type:'application/json'});
    if(!await LabMap.open(f))return false;
    select(key==='group'?doc.objects.filter(d=>d.group==='g1').map(d=>d.id):[doc.objects[0].id]);
    return true;
  }
  const actions={geometry,metrics,t,selected,shapeOf,cut,draw,fixture,openFixture,
    size:d=>d?.size||BR[d?.ref]?.[2],ready:LabMap.idle,inspect:LabMap.proof,
    viewPivot:()=>viewPivot().toArray().map(n=>Math.round(n*100)),count:()=>S.objs.size,
    unchanged:LabMap.same,name:i=>[...S.objs.values()][i-1]?.d.name||'',notice:toast};
  return actions;
}
