// One reference, many candidate saves. A selected candidate is reopened in B.
// Only File handles, entry names and small numeric summaries survive the loop.
function readProject(bytes,type){
  const doc=parseText(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return {doc,summary:analyze(doc,type)};
}
function projectError(e,inZip){
  const known=['type','size','limit','duplicate','mismatch','noProject','broken','locked','split','zip64','codec','crc','unsafe'];
  return known.includes(e?.message)?e.message:inZip?'broken':'invalid';
}
async function projectArchive(f,preferred=null){
  const items=[],models=[],names=new Set();
  await Archive.zip(f,item=>{
    if(/(^|\/)__macosx\/|(^|\/)\._/i.test(item.name))return;
    const isModel=/\.glb$/i.test(item.name);
    if(!isModel&&!/\.(map|skin)\.json$/i.test(item.name))return;
    const key=item.name.toLowerCase().normalize('NFC');
    if(!Archive.safe(item.name)||names.has(key))throw Error('unsafe');
    const dest=isModel?models:items;
    if(dest.length>=128)throw Error('limit');
    names.add(key);dest.push(item);
  });
  if(!items.length)throw Error('noProject');
  const found=preferred==null?-1:items.findIndex(item=>item.name===preferred);
  if(preferred!=null&&found<0)throw Error('noProject');
  return {file:f,items,models,glb:models.length,choice:found>=0?found:items.length===1?0:null};
}
function seriesComparison(base,doc,summary,signals){
  const byId=!!(base.summary.map?.unique&&summary.map?.unique);
  const structural=compare(base.doc,doc,base.summary.known&&summary.known,byId);
  const out={total:structural.count,excludeRootSaved:structural.ignore,byId,
    reordered:structural.reordered,known:summary.known,warnings:summary.count};
  if(summary.type==='skin'){
    const details=compareSkinSignals(base.doc,doc,null,signals);
    out.skin={model:details.model,groups:details.groups,observed:details.right,
      incomplete:!!(details.truncated||details.left.unread||details.right.unread)};
  }
  if(summary.map)out.map=summary.map.totals;
  return out;
}
function seriesReport(s){
  const reference={known:s.base.summary.known,warnings:s.base.summary.count};
  if(s.reference)reference.observed=s.reference;
  if(s.base.summary.map)reference.map=s.base.summary.map.totals;
  return {tool:'ProjectSeries/1',type:s.base.summary.type,reference,
    candidates:s.rows.map((r,i)=>({number:i+1,...r.result}))};
}
const seriesMax=128, seriesBytes=512*1048576;
let series=null;
async function inspectSeriesItem(job,base,signals){
  if(job.error)return {error:job.error};
  let inZip=!!job.item;
  try{
    const type=(job.item?.name||job.file.name).match(/\.(map|skin)\.json$/i)?.[1].toLowerCase();
    if(!type)throw Error('type');
    if(type!==base.summary.type)throw Error('mismatch');
    if(job.size>64*1048576)throw Error('size');
    const bytes=job.item?await Archive.readZip(job.file,job.item,64*1048576):new Uint8Array(await job.file.arrayBuffer());
    inZip=false;
    const {doc,summary}=readProject(bytes,type);
    return seriesComparison(base,doc,summary,signals);
  }catch(e){return {error:projectError(e,inZip)};}
}
async function runSeries(files){
  const base=state[0];
  if(!files.length||!base?.summary)return;
  const s=series={base,rows:[],busy:true,total:0,error:null};
  drawSeries();
  const jobs=[];
  let sum=0;
  const live=()=>series===s&&base===state[0];
  function enqueue(file,item=null,error=null){
    const size=error?0:item?item.size:file.size;
    if(size<=64*1048576)sum+=size;
    if(sum>seriesBytes||jobs.length>=seriesMax)throw Error('seriesLimit');
    jobs.push({file,item:item?{...item,raw:item.raw.slice()}:null,error,size});
  }
  try{
    if(files.length>seriesMax)throw Error('seriesLimit');
    for(const f of files){
      if(!live())return;
      if(!/\.zip$/i.test(f.name)){enqueue(f);continue;}
      let bundle;
      try{bundle=await projectArchive(f);}
      catch(e){enqueue(f,null,projectError(e,true));continue;}
      if(!live())return;
      for(const item of bundle.items)enqueue(f,item);
    }
    s.total=jobs.length;
    const signals=base.summary.type==='skin'?skinSignals(base.doc):null;
    if(signals)s.reference=signals.summary;
    for(const job of jobs){
      if(!live())return;
      const result=await inspectSeriesItem(job,base,signals);
      if(!live())return;
      s.rows.push({file:job.file,name:job.item?.name||null,result});
      drawSeriesProgress(s);
    }
  }catch(e){
    if(live())s.error=e.message==='seriesLimit'?'seriesLimit':'invalid';
  }finally{
    if(live()){s.busy=false;drawSeries();}
  }
}
function drawSeriesProgress(s){
  const bar=$('#seriesProgress');
  bar.hidden=!s.busy;
  bar.max=s.total||1;bar.value=s.rows.length;
  const finished=s.rows.length,failed=s.rows.filter(r=>r.result.error).length;
  $('#seriesStatus').textContent=s.error?t(s.error):
    (s.busy?t('loading'):t('seriesDone'))+' '+finished+' / '+s.total+(failed?' · '+t('seriesErrors')+' '+failed:'');
}
function drawSeries(){
  if(series&&series.base!==state[0])series=null;
  const s=series,available=!!state[0]?.summary;
  for(const k of ['seriesTitle','seriesPick','seriesSave','seriesPreview'])$('#'+k).textContent=t(k);
  $('#seriesHint').textContent=t(available?'seriesInfo':'seriesNeedA');
  $('#seriesStatus').textContent='';
  $('#seriesPick').disabled=!available||!!s?.busy;
  $('#seriesClear').hidden=!s;
  $('#seriesClear').textContent=t(s?.busy?'seriesCancel':'clear');
  const ready=!!(s&&!s.busy&&!s.error&&s.rows.length);
  $('#seriesSave').hidden=!ready;
  $('#seriesReport').hidden=!ready;
  $('#seriesData').textContent=ready?JSON.stringify(seriesReport(s),null,2):'';
  $('#seriesProgress').hidden=true;
  const container=$('#seriesRows');
  container.replaceChildren();
  if(!s)return;
  drawSeriesProgress(s);
  if(!ready)return;
  for(const [i,{file,name,result:r}] of s.rows.entries()){
    const row=add(container,'div','','seriesRow');
    const caption='#'+(i+1)+' · '+file.name+(name?' / '+name:'');
    add(row,'b',caption);
    const detail=add(row,'div','');
    if(r.error){add(detail,'span',t(r.error),'warn');continue;}
    add(detail,'div',r.total?t('changes')+' · '+r.total:t('same'),r.total?'':'stats');
    if(!r.known)add(detail,'small',t('generic'));
    if(r.reordered)add(detail,'div',t('reordered'));
    if(r.warnings)add(detail,'div',t('bad')+' · '+r.warnings,'warn');
    if(r.skin){
      const keys=skinGroups.filter(k=>{
        const g=r.skin.groups[k];return g&&(g.removed||g.changed||g.added);
      });
      add(detail,'small',t('seriesModel_'+r.skin.model),r.skin.model==='different'?'warn':'');
      if(keys.length)add(detail,'div',keys.map(k=>t('group_'+k)).join(' · '));
      if(s.reference?.definitions&&!r.skin.observed.definitions)add(detail,'div',t('undetected'),'warn');
      if(r.skin.incomplete)add(detail,'div',t('seriesPartial'),'warn');
    }
    const button=add(row,'button',t('seriesOpen'));
    button.setAttribute('aria-label',t('seriesOpen')+' · '+caption);
    button.onclick=async()=>{
      const expected=ticket[1]+1;
      await load(1,file,null,name);
      if(series!==s||ticket[1]!==expected)return;
      $('#seriesPanel').open=false;
      $('main').focus();
    };
  }
}
function bindSeries(){
  const chooser=$('#seriesInput');
  $('#seriesPick').onclick=()=>chooser.click();
  chooser.onchange=()=>{
    const files=Array.from(chooser.files);
    chooser.value='';$('#seriesReport').open=false;
    return runSeries(files);
  };
  $('#seriesClear').onclick=()=>{series=null;$('#seriesReport').open=false;drawSeries();};
  $('#seriesSave').onclick=()=>{
    if(!series||series.busy||series.error||!series.rows.length)return;
    download('project-series.json',new Blob([JSON.stringify(seriesReport(series),null,2)],{type:'application/json'}));
  };
}
