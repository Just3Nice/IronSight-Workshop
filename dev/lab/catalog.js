// Shared catalogue inspector for the two locally generated pages.
// Runs on demand, yields to the browser, never adds objects to the scene.
function catalogueView(spec){
  const {t,kind,source,connect,adapter,save}=spec;
  const byId=id=>document.getElementById(id);
  const el=(parent,tag,text='',cls='')=>{
    const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;
  };
  function button(parent,title,id,action){
    const b=el(parent,'button',title);b.id=id;b.type='button';b.onclick=action;return b;
  }
  const css=document.createElement('style');
  css.textContent=[
    '#lab-library{max-width:min(580px,94vw);width:580px;color:#deebf5;background:#162334;border:1px solid #3c5069;border-radius:12px;padding:0;max-height:90vh;overflow:auto}',
    '#lab-library::backdrop{background:rgba(2,8,15,.75)}',
    '#lab-library .lib-body{display:grid;gap:14px;padding:22px;text-align:left}',
    '#lab-library h2{font:650 20px/1.35 system-ui;color:#f1f7fc;margin:0}',
    '#lab-library p{font:14px/1.5 system-ui;margin:0;color:#bdcee1;white-space:normal;overflow-wrap:anywhere}',
    '#lab-library .lab-count{font:600 14px/1.6 system-ui;color:#8be7d2}',
    '#lab-library .lab-err{max-height:140px;overflow:auto;display:grid;gap:8px;color:#ffcc82;overflow-wrap:anywhere}',
    '#lab-library .lab-err:empty,#lab-library [hidden]{display:none!important}',
    '#lab-library .lab-actions{display:flex;gap:7px;align-items:center;flex-wrap:wrap}',
    '#lab-library button{padding:8px 12px;white-space:normal;height:auto;line-height:1.4;font-size:13px}',
    '#lab-library #lab-scan{background:#86e1cc;color:#0e2425;border-color:#86e1cc}',
    '#lab-library progress{width:100%;accent-color:#80d7c3;height:9px}',
    '#lab-library #lab-exit{margin-left:auto}'
  ].join('\n');
  document.head.append(css);
  const dlg=el(document.body,'dialog');dlg.id='lab-library';dlg.setAttribute('aria-labelledby','lab-library-title');
  const body=el(dlg,'div','','lib-body');
  el(body,'h2',t('library')).id='lab-library-title';
  const explanation=el(body,'p'),status=el(body,'div','','lab-count'),bar=el(body,'progress');
  const details=el(body,'div','','lab-err'),row=el(body,'div','','lab-actions');
  status.id='lab-results';status.setAttribute('role','status');
  let running=false,stop=false,result=null,notice='';
  const call=button(byId('tSave').parentElement,t('assets'),'lab-assets',()=>{
    if(!dlg.open){draw();dlg.showModal();}
  });
  call.title=t('library');byId('tSave').before(call);
  const add=button(row,t('folder'),'lab-add',connect);
  const legacy=spec.legacyButton(row,'lab-legacy');
  const scan=button(row,t('scan'),'lab-scan',start);
  const cancel=button(row,t('stop'),'lab-stop',()=>{stop=true;cancel.disabled=true;});
  const report=button(row,t('report'),'lab-report',async()=>{
    const filename=kind==='skin'?'Workshop-check.json':'MapMaker-check.json';
    await save(filename,JSON.stringify(result,null,2),message=>{notice=message;draw();});
  });
  const exit=button(row,t('exit'),'lab-exit',()=>dlg.close());
  dlg.addEventListener('cancel',e=>{if(running){e.preventDefault();stop=true;}});
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  function draw(){
    const n=adapter.count();
    explanation.textContent=n?t(kind==='skin'?'inspectSkin':'inspectMap'):t('catalog')+' · '+source.indicator;
    add.hidden=running||source.connected();if(legacy)legacy.hidden=add.hidden;
    exit.hidden=cancel.hidden=false;cancel.hidden=!running;cancel.disabled=stop;
    scan.hidden=running||!n;report.hidden=running||!result;
    exit.hidden=running;
    bar.hidden=!result;
    let text=n?t('entries')+' · '+n:'';
    if(result){
      bar.max=result.entries||1;bar.value=result.checked;
      text=(running?t('scan'):result.complete?t('done'):t('stopped'))+' · '+result.checked+' / '+result.entries+
        '   ·   '+t('issues')+' '+result.failed.length;
      if(result.complete)text+='   ·   '+t('triangles')+' '+result.triangles.toLocaleString();
    }
    status.textContent=notice||text;
  }
  async function start(){
    if(running||!adapter.count())return;
    notice='';running=true;stop=false;details.replaceChildren();
    const list=adapter.list();
    result={schema:1,tool:kind==='skin'?'Workshop':'MapMaker',entries:list.length,checked:0,triangles:0,failed:[],complete:false,groups:{}};
    try{
      draw();let last=performance.now();
      const ids=new Set();
      for(const [i,item] of list.entries()){
        if(stop)break;
        const key=item.group;
        const group=result.groups[key]??={checked:0,passed:0};
        try{
          if(!item.id||ids.has(item.id))throw Error(t('repeated'));
          ids.add(item.id);
          const count=await adapter.check(item);
          if(!Number.isSafeInteger(count)||count<1)throw Error(t('asset'));
          result.triangles+=count;group.passed++;
        }catch(e){
          // Only the local UI displays a name. The report carries ordinal numbers.
          result.failed.push(item.index+1);
          if(result.failed.length<=20)el(details,'div','#'+(item.index+1)+' · '+String(item.label||i+1).slice(0,90)+' — '+String(e?.message||t('bad')).slice(0,130));
        }
        group.checked++;result.checked++;
        if(performance.now()-last>50||i===0){
          draw();await new Promise(resolve=>setTimeout(resolve,0));last=performance.now();
        }
      }
      result.complete=result.checked===list.length;
    }finally{
      running=false;adapter.end?.();draw();
    }
  }
  return {update(message=''){notice=message;draw();}};
}
