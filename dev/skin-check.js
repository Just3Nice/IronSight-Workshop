// These are field-name observations, not an assumed schema for a new launcher.
// Never infer a zone assignment, appearance or motion speed from an image.
const zoneNames=['Main','Accent','Detail','Extra'];
const skinGroups=['parts','fill','placement','finish','tone','motion','target','images','optic'];
const fieldsByGroup={
  parts:'parts partids partindices members meshes meshids assignment assignments zoneparts partzones partmap zonemap',
  fill:'pattern patterna patternb patternid tile tileid camo camoa camob fill filltype patternmode mode plain color colour basecolor basecolour solid solidcolor solidcolour',
  placement:'placement mapping uvscale size scale scalex scaley rotation rotate angle turn offset offsetx offsety offsetu offsetv shiftx shifty repeat repeats repetitions repeatx repeaty repeatsx repeatsy tiling tiles tilesx tilesy tilerepeat tilerepeats tilewidth tileheight tilesize',
  finish:'finish surface preset finishpreset matte gloss glossiness rough roughness metal metallic metalness wear scratches scratch tint tintcolor tintcolour tintamount tintstrength nstr normalstrength',
  tone:'brightness contrast saturation exposure hue gamma',
  motion:'anim animation animated motion moving move speed scroll scrollspeed direction movespeed movespeedx movespeedy phase',
  target:'where showson target zone zoneid zoneids zonemask targetzone targetzones mask lmask lmaskon opacity visible blend',
  images:'img image texture textures canvas',
  optic:'scope scopeid sights sight sightid optic opticid mount mountpoint attachments attachment attachmentid socket sockets'
};
const keyGroups=new Map();
for(const g of skinGroups)for(const name of fieldsByGroup[g].split(' '))keyGroups.set(name,g);
const semanticKey=k=>typeof k==='string'&&k.length<72?k.toLowerCase().replace(/[_ .-]/g,''):'';
const zoneOf=key=>zoneNames.find(v=>v.toLowerCase()===semanticKey(key));
function skinSignals(doc){
  const rows=new Map(),seen=new Map(),parts=new Map(),groups={};
  let truncated=false,unread=0,definitions=0,duplicateEntries=0,overlappingEntries=0;
  const put=(p,g,z,v,type=kind(v))=>{
    if(rows.size>=40000||p.length>1200){truncated=true;return;}
    const key=[g,z||'',p].join(':');
    if(rows.has(key)){truncated=true;return;}
    rows.set(key,{g,z,v,type,p});
    groups[g]=(groups[g]||0)+1;
  };
  function zoneRow(value,zone,p,members){
    seen.set(zone,(seen.get(zone)||0)+1);
    const candidates=object(value)?Object.keys(value).filter(k=>['parts','partids','members','partindices'].includes(semanticKey(k))&&Array.isArray(value[k])):[];
    if(candidates.length>1||Array.isArray(value))unread++;
    if(candidates.length===1){
      const list=value[candidates[0]],n=list.length;
      // Only compare explicitly enumerated, scalar IDs in the same zone set.
      if(n<=40000&&list.every(id=>Number.isSafeInteger(id)||typeof id==='string'&&id.length<256&&id.trim())){
        const unique=new Set(list);
        duplicateEntries+=n-unique.size;
        for(const id of unique){
          if(members.has(id))overlappingEntries++;
          members.add(id);
        }
      }
      if(!parts.has(zone))parts.set(zone,[]);
      parts.get(zone).push(n);
    }
    walk(value,p,zone,object(value)||Array.isArray(value)?null:'fill',true);
  }
  function zones(obj,p){
    const mapped=new Map(),ambiguous=new Set(),members=new Set();
    if(!obj||typeof obj!=='object'){unread++;return;}
    let n=0;
    for(const k of Object.keys(obj)){
      if(++n>4096){truncated=true;break;}
      const v=obj[k];
      const key=Array.isArray(obj)?null:zoneOf(k);
      const ids=new Set([key,...(object(v)?[v.id,v.zone,v.key,v.name].map(zoneOf):[])].filter(Boolean));
      if(ids.size!==1){unread++;continue;}
      const [id]=ids;
      if(mapped.has(id)){ambiguous.add(id);unread++;continue;}
      mapped.set(id,v);
    }
    if(!n)unread++;
    for(const [id,v] of mapped)if(!ambiguous.has(id)){
      if(v==null){unread++;continue;}
      definitions++;
      zoneRow(v,id,path(p,id),members);
    }
  }
  function walk(obj,p,z,group=null,inZone=false){
    if(truncated||!obj||typeof obj!=='object'){
      if(group&&!truncated)put(p,group,z,obj);
      return;
    }
    const list=Array.isArray(obj),keys=Object.keys(obj);
    if(!keys.length&&group)put(p,group,z,null,kind(obj));
    for(const key of keys){
      if(truncated)break;
      const child=obj[key],k=semanticKey(key),q=path(p,key);
      if(!p&&['saved','imgs'].includes(k))continue;
      if(!p&&k==='geo')continue;
      if(p==='/model'&&['id','glb','kind','name'].includes(k))continue;
      if(k==='zones'&&/\/layers\/\d+$/.test(p)&&Array.isArray(child)&&child.every(v=>v===null||typeof v!=='object')){
        walk(child,q,z,'target',false);
        continue;
      }
      if(['zones','zonestyles','zonesettings'].includes(k)){zones(child,q);continue;}
      let g=group;
      if(!list){
        const local=keyGroups.get(k);
        // Nested keys such as finish.tint.color and anim.offsetX belong to
        // the owning property. Keep layer transforms separate from motion.
        if(!['motion','parts','tone','images','optic'].includes(group)){
          if(group==='finish')g=local==='tone'?'tone':'finish';
          else if(local)g=local;
          else if(inZone&&['x','y','u','v','rot','rotationdeg'].includes(k))g='placement';
          else if(!group&&/\/layers\/\d+$/.test(p)&&['x','y','u','v','rot'].includes(k))g='placement';
        }
        if(k==='img'&&(typeof child==='string'||typeof child==='number')&&object(doc.imgs)&&own(doc.imgs,child)&&typeof doc.imgs[child]?.src==='string'){
          put(q,'images',z,doc.imgs[child].src);
          continue;
        }
      }
      if(child&&typeof child==='object')walk(child,q,z,g,inZone);
      else if(g)put(q,g,z,child);
    }
  }
  walk(doc,'',null);
  const zonesSummary={};
  for(const z of zoneNames){
    const count=seen.get(z)||0,explicit=parts.get(z)||[];
    zonesSummary[z]={definitions:count,parts:count===1&&explicit.length===1?explicit[0]:null};
  }
  return {rows,summary:{groups,zones:zonesSummary,definitions,unread,duplicateEntries,overlappingEntries,truncated}};
}
function compareSkinSignals(a,b,onChange=null,reference=null){
  const groups={},zones={};
  const x=reference||skinSignals(a),y=skinSignals(b);
  const changed=(bucket,name,state)=>{
    const row=bucket[name]??={same:0,removed:0,added:0,changed:0};
    row[state]++;
  };
  const delta=(row,mode)=>{
    changed(groups,row.g,mode);
    if(row.z){
      const part=zones[row.z]??={};
      changed(part,row.g,mode);
    }
  };
  for(const [key,row] of x.rows){
    const other=y.rows.get(key);
    const state=!other?'removed':row.type===other.type&&Object.is(row.v,other.v)?'same':'changed';
    delta(row,state);
    if(onChange&&state!=='same')onChange(row,other);
  }
  for(const [key,row] of y.rows)if(!x.rows.has(key)){
    delta(row,'added');
    if(onChange)onChange(null,row);
  }
  const modelId=doc=>doc.model?.kind==='game'&&
    (typeof doc.model.id==='number'||typeof doc.model.id==='string'&&doc.model.id.trim())?doc.model.id:null;
  const am=modelId(a),bm=modelId(b);
  const model=am==null||bm==null?'unknown':Object.is(am,bm)?'same':'different';
  return {model,groups,zones,left:x.summary,right:y.summary,truncated:x.summary.truncated||y.summary.truncated};
}
function displaySkinSummary(host,signals){
  const data=signals.summary;
  const area=add(host,'section','','signals');
  add(area,'h3',t('zoneData'));
  if(data.definitions){
    const grid=add(area,'div','','zoneGrid');
    for(const z of zoneNames){
      const v=data.zones[z],box=add(grid,'div','','zoneCard');
      add(box,'strong',z);
      add(box,'div',!v.definitions?'—':v.parts==null?t('foundZone'):t('partNumber')+' '+v.parts);
    }
  }else add(area,'p',t('undetected'));
  const observed=skinGroups.filter(k=>data.groups[k]).map(k=>t('group_'+k)+' × '+data.groups[k]);
  if(observed.length)add(area,'p',t('fieldsFound')+' · '+observed.join('  ·  '),'observed');
  const preview=new Map();
  for(const row of signals.rows.values()){
    if(['images','parts'].includes(row.g))continue;
    const label=row.z||'';
    if(!preview.has(label))preview.set(label,[]);
    const group=preview.get(label);
    if(group.length<32)group.push(row);
  }
  if(preview.size){
    const view=add(area,'details','','values');
    add(view,'summary',t('localSettings'));
    for(const zone of [...zoneNames,''])if(preview.has(zone)){
      add(view,'h4',zone||t('unscoped'));
      for(const row of preview.get(zone)){
        const line=add(view,'div','','diff');
        add(line,'strong',t('group_'+row.g)+' · '+row.p);
        line.append(signalText(row));
      }
    }
  }
  if(data.duplicateEntries)add(area,'div',t('duplicateParts')+' · '+data.duplicateEntries,'warn');
  if(data.overlappingEntries)add(area,'div',t('overlapParts')+' · '+data.overlappingEntries,'warn');
  if(data.unread||data.truncated)add(area,'p',t('partialSignals'),'warn');
}
// Captured paths and values remain local. Only aggregated counters enter reports.
const signalText=r=>!r?'∅':r.type==='array'?'[]':r.type==='object'?'{}':show(r.v);
function showSkinChanges(host,a,b){
  const samples=new Map();
  const comparison=compareSkinSignals(a,b,(x,y)=>{
    const {g,p}=x||y;
    if(!samples.has(g))samples.set(g,[]);
    const rows=samples.get(g);
    if(rows.length<12)rows.push([p,signalText(x),signalText(y)]);
  });
  displaySkinDiff(host,comparison,samples);
  return comparison;
}
function displaySkinDiff(host,summary,samples=new Map()){
  const area=add(host,'section','','signals');
  add(area,'h3',t('skinDiff'));
  add(area,'p',t('model_'+summary.model),summary.model==='different'?'warn':'');
  add(area,'p',t('fieldHint'));
  if(summary.truncated||summary.left.unread||summary.right.unread)add(area,'p',t('partialSignals'),'warn');
  const table=(e,rows)=>{
    const list=skinGroups.filter(k=>rows[k]);
    if(!list.length){add(e,'p',t('noFields'));return;}
    const outer=add(e,'div','','matrix');
    const table=add(outer,'table',''),tr=add(add(table,'thead',''),'tr','');
    for(const head of ['parameter','removedField','changedField','addedField','sameField']){
      add(tr,'th',t(head)).scope='col';
    }
    const body=add(table,'tbody','');
    for(const key of list){
      const row=add(body,'tr',''),info=rows[key];
      add(row,'th',t('group_'+key)).scope='row';
      for(const m of ['removed','changed','added','same'])add(row,'td',String(info[m]),info[m]&&m!=='same'?'warn':'');
    }
  };
  table(area,summary.groups);
  if(samples.size){
    const local=add(area,'details','','values');
    add(local,'summary',t('examples'));
    for(const k of skinGroups)if(samples.has(k)){
      add(local,'h4',t('group_'+k));
      for(const [p,x,y] of samples.get(k)){
        const line=add(local,'div','','diff');
        add(line,'strong',p);line.append(x+'  →  '+y);
      }
    }
  }
  for(const z of zoneNames){
    const before=summary.left.zones[z],after=summary.right.zones[z];
    if(!before.definitions&&!after.definitions)continue;
    const d=add(area,'details','');
    const amount=v=>!v.definitions?'—':v.parts==null?'?':String(v.parts);
    add(d,'summary',z+' · '+t('partNumber')+' '+amount(before)+' → '+amount(after));
    table(d,summary.zones[z]||{});
  }
}
