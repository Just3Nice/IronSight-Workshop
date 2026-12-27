// The painter remains the native Workshop painter. This panel replaces the
// library only during fitting. Its material list, layers and masks stay usable.
function fittingPanel(t,api){
  const $=s=>document.querySelector(s);
  const css=document.createElement('style');
  css.textContent=[
    '@media(min-width:901px){#app.fit-open{grid-template-columns:clamp(255px,20vw,312px) minmax(0,1fr) minmax(253px,21.5rem)}}',
    '#fit-toggle{gap:6px;color:#7ae7d1} #fit-toggle[aria-pressed=true]{color:#c4fff4;background:#21423e;border-color:#42baa1}',
    '#fit-toggle svg{width:16px;height:16px}',
    '#app.fit-open #left>:not(#fit-pane):not(#slots){display:none}#app.fit-open #left{background:#191d22}',
    '#app.fit-open #slots{flex:0 1 24%;min-height:91px;border-top:1px solid #3b464e;background:#20252b}',
    '#app.fit-open #mid .vlabel{flex-wrap:wrap}#app.fit-open #viewwrap{position:relative}',
    '#fit-pane{flex:1;min-height:92px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:13px 10px 14px;line-height:1.38}',
    '#fit-pane [hidden],#fit-pane[hidden],#fit-badge[hidden]{display:none!important}',
    '#fit-pane button,#fit-panel button,#fit-library button{justify-content:center;height:auto;min-width:0;padding:6px 7px;white-space:normal;overflow-wrap:anywhere;line-height:1.22;font-size:.93rem}',
    '#fit-pane button{min-height:30px}#fit-pane .fit-primary{background:#83e4ce;color:#10251f;border-color:#83e4ce;font-weight:650}',
    '#fit-pane .fit-primary:hover{background:#acffea}#fit-pane button[aria-pressed=true]{background:#16423e;color:#b0ffed;border-color:#46beac}',
    '#fit-pane .fit-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:6px}',
    '#fit-pane .fit-stack{display:grid;gap:7px;min-width:0}#fit-pane .fit-title{font-size:1.07rem;font-weight:650;display:flex;align-items:center;gap:6px;margin-bottom:10px}',
    '#fit-pane .fit-title button{margin-left:auto;padding:3px 7px;min-height:26px;font-size:.85rem}',
    '#fit-pane .fit-sub{color:#a9bdc7;letter-spacing:.05em;font-size:.81rem;font-weight:600;text-transform:uppercase;margin-top:5px;padding-top:10px;border-top:1px solid #374049}',
    '#fit-pane .fit-targets{grid-template-columns:repeat(2,minmax(0,1fr))}#fit-pane .fit-targets:has(#fit-optic[hidden]){grid-template-columns:1fr}',
    '#fit-pane summary{cursor:pointer;font-size:.91rem;font-weight:550;padding:4px 0;color:#aed5de}#fit-pane summary:hover{color:#fff}',
    '#fit-pane details[open] summary{margin-bottom:6px}#fit-pane details{border-bottom:1px solid #374049;padding-bottom:4px}',
    '#fit-pane .fit-target{display:grid;justify-content:stretch;text-align:left;gap:1px;justify-items:start;padding:7px 10px}',
    '#fit-pane .fit-target span{font:500 .81rem system-ui;color:#a7b9c7}#fit-pane .fit-target b{font-size:1rem;text-align:left;overflow-wrap:anywhere;max-width:100%}',
    '#fit-pane .fit-target[aria-pressed=true] span{color:#85e6d2}#fit-pane small{font-size:.87rem;color:#abbac5;line-height:1.46;white-space:normal}',
    '#fit-pane .fit-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
    '#fit-pane .fit-nums label{font-size:.83rem;display:grid;gap:4px;font-weight:bold}#fit-pane .fit-nums input{padding:5px;min-width:0;width:100%;background:#11171d;font:500 .91rem monospace;color:#edf6fb}',
    '#fit-pane .fit-nums input::-webkit-inner-spin-button{display:none}',
    '#fit-pane .fit-cbar{display:flex;gap:7px;align-items:center}#fit-pane input[type=color]{width:40px;height:29px;flex-shrink:0;cursor:pointer}',
    '#fit-pane .fit-cbar input[type=range]{min-width:35px;flex:1;width:100%;accent-color:#79dcca}#fit-pane output{font:500 .9rem monospace;min-width:36px;text-align:right}',
    '#fit-pane #fit-warning{margin:6px 0 0;color:#f6c782;font-size:.87rem;overflow-wrap:anywhere}#fit-pane #fit-warning:empty{display:none}',
    '#fit-library{padding:18px;width:min(690px,92vw);max-height:85vh;background:#191f26;color:#ecf7ff;border:1px solid #465969;border-radius:12px}',
    '#fit-library::backdrop{background:#060a0fc9}#fit-library .fit-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}',
    '#fit-library h2{margin:0 auto 0 0;font-size:1.28rem}#fit-library input{width:100%;padding:10px 12px}',
    '#fit-library .fit-grid{margin-top:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;max-height:49vh;overflow:auto}',
    '#fit-library .fit-grid button{text-align:left;display:flex;align-items:center;justify-content:flex-start;gap:8px;overflow-wrap:anywhere}',
    '#fit-library img{width:46px;height:46px;object-fit:contain;flex-shrink:0}#fit-library small{display:block;color:#a9bac6;margin-top:4px;font-size:.85rem}',
    '#fit-library p{color:#ffce8c;line-height:1.45}#fit-badge{position:absolute;left:50%;bottom:13px;transform:translateX(-50%);padding:7px 11px;background:#111b21dd;color:#99e9d7;border:1px solid #427063;border-radius:6px;text-align:center;font-size:.88rem;pointer-events:none;max-width:56%;overflow-wrap:anywhere;z-index:3}',
    '#app.fit-open #tipbar{display:none}#fit-pane .fit-muted{background:transparent;border-style:dashed;color:#bfd0da}',
    '@media(max-width:900px){#app.fit-open #left.show{min-height:31vh} #app.fit-open #slots{max-height:110px}#fit-badge{max-width:45%}}'
  ].join('\n');
  document.head.append(css);
  function add(host,tag,id,label='',cl=''){
    const n=document.createElement(tag);if(id)n.id='fit-'+id;if(cl)n.className=cl;
    n.textContent=label;host.append(n);return n;
  }
  const stack=(host,id)=>add(host,'div',id,'','fit-stack');
  const row=(host,id)=>add(host,'div',id,'','fit-row');
  const label=(host,key)=>add(host,'div','',t(key),'fit-sub');
  let visible=false,reading=false,repairFor=null,repaint=false;
  const shell=$('#app'),left=$('#left'),native=$('#modeGrp');
  const area=add(left,'div','pane');area.hidden=true;
  left.prepend(area);
  const badge=add($('#viewwrap'),'div','badge');badge.hidden=true;
  function message(text){warning.textContent=text;if(text)warning.scrollIntoView({block:'nearest'});}
  async function act(fn){
    if(reading)return;
    message('');reading=true;
    try{await fn();}
    catch(e){message(api.errorText(e));}
    finally{reading=false;sync();}
  }
  function btn(host,id,key,fn,cl=''){
    const n=add(host,'button',id,t(key),cl);n.type='button';
    n.onclick=()=>act(fn);return n;
  }
  function picker(host,id,accept,cb){
    const n=add(host,'input',id);n.type='file';n.hidden=true;n.accept=accept;
    n.onchange=()=>{const f=n.files[0];n.value='';if(f)act(()=>cb(f));};
    return n;
  }
  const open=()=>{
    visible=true;area.hidden=false;shell.classList.add('fit-open');
    if(matchMedia('(max-width:900px)').matches){left.classList.add('show');$('#right').classList.remove('show');}
    area.scrollTop=0;sync();
  };
  const close=()=>{
    visible=false;area.hidden=true;shell.classList.remove('fit-open');
    toggle.setAttribute('aria-pressed','false');badge.hidden=true;repairFor=null;
    area.querySelectorAll('button').forEach(b=>b.disabled=false);
    if(matchMedia('(max-width:900px)').matches)left.classList.remove('show');
  };
  const toggle=btn(native,'toggle','modules',()=>{
    if(!visible||!left.getClientRects().length)open();
    else if(!api.active())close();
    else if(matchMedia('(max-width:900px)').matches)left.classList.remove('show');
    else api.resetCamera();
  });
  toggle.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 0v8m0 8v8M0 12h8m8 0h8"/><circle cx="12" cy="12" r="1"/></svg>');
  const title=add(area,'div','title',t('preview'),'fit-title');
  const leave=btn(title,'leave','back',()=>api.active()?api.close():close());
  const outer=stack(area,'outer');
  const opener=picker(outer,'bundle','.zip',async f=>{
    repairFor=null;
    try{await api.open(f);}
    catch(e){if(e.code==='missingModule')repairFor=f;throw e;}
  });
  const upload=picker(outer,'file','.glb,.skin.json,.json,.zip',f=>api.install({file:f}));
  const repair=picker(outer,'repair-file','.json',async f=>{await api.open(repairFor,f);repairFor=null;});
  const files=row(outer,'actions');
  const save=btn(files,'save','save',()=>api.save(),'fit-primary');
  btn(files,'open','open',()=>opener.click());
  const fix=btn(outer,'repair','repair',()=>repair.click());
  const warning=add(outer,'div','warning');warning.setAttribute('role','status');
  const idle=stack(outer,'idle');
  const current=btn(idle,'current','start',()=>api.start('current'),'fit-primary');
  const intro=add(idle,'small','intro');
  label(idle,'test');
  const demos=row(idle,'bodies');
  btn(demos,'arc','ARC 07',()=>api.start('arc'));
  btn(demos,'nova','NOVA 02',()=>api.start('nova'));
  const edit=stack(outer,'edit');
  const targets=row(edit,'targets');targets.classList.add('fit-targets');targets.setAttribute('aria-label',t('target'));
  const target=(id,key)=>{
    const b=btn(targets,id,'',()=>api.choose(id),'fit-target');
    add(b,'span','',t(key));return {b,name:add(b,'b')};
  };
  const host=target('host','body'),optic=target('optic','optic');
  const switches=row(edit,'switches');
  const hide=btn(switches,'hide','hide',()=>api.toggle());
  const detach=btn(switches,'detach','unmount',()=>api.detach());
  const pickerGroup=add(edit,'details','choices');
  const change=add(pickerGroup,'summary','change',t('choose'));
  const chooser=stack(pickerGroup,'picker');
  let previouslyMounted;
  const sampleRow=row(chooser,'modules');
  btn(sampleRow,'halo','HALO',()=>api.install({sample:'halo'}));
  const pulse=btn(sampleRow,'pulse','PULSE',()=>api.install({sample:'pulse'}));
  const blocked=add(chooser,'small','blocked',t('blocked'));
  const pickButtons=row(chooser,'load');
  const chooseFrom=btn(pickButtons,'pick','pick',()=>libraryOpen());
  btn(pickButtons,'upload','local',()=>upload.click());
  const note=add(edit,'small','note');
  const place=stack(edit,'place');
  const moves=add(place,'div','modes','','fit-nums');
  const tools={};
  for(const k of ['move','rotate','scale'])tools[k]=btn(moves,k,k,()=>api.tool(api.stats().mode===k?'':k));
  const axes=add(place,'div','axes','','fit-nums');
  const values=[];
  for(let i=0;i<3;i++){
    const axis='XYZ'[i],lbl=add(axes,'label','',axis);lbl.style.color=['#ff9a8a','#adeda0','#94bbff'][i];
    const input=add(lbl,'input',axis);input.type='number';input.step='any';
    input.onchange=()=>act(()=>api.edit(api.stats().mode,i,input.valueAsNumber));
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
    values.push(input);
  }
  const placeRow=row(place,'quick');
  const pin=btn(placeRow,'pin','surface',()=>api.tool(api.stats().mode==='pin'?'':'pin'));
  btn(placeRow,'reset','clear',()=>api.reset());
  const tip=add(place,'small','tip');
  const quick=stack(edit,'paint-panel');
  label(quick,'coat');
  const bar=add(quick,'div','palette','','fit-cbar');
  const color=add(bar,'input','color');color.type='color';color.value='#ff633e';color.setAttribute('aria-label',t('coat'));
  const strength=add(bar,'input','opacity');strength.type='range';strength.min=0;strength.max=100;strength.value=100;strength.setAttribute('aria-label',t('opacity'));
  const amount=add(bar,'output','percent','100%');strength.oninput=()=>amount.textContent=strength.value+'%';
  btn(quick,'paint','paint',()=>api.paint(color.value,+strength.value/100),'fit-primary');
  btn(quick,'single','alone',()=>api.single(),'fit-muted').textContent=t('alone')+' · .skin.json';
  const lost=add(quick,'small','loss',t('lost'));
  const library=add(document.body,'dialog','library');
  const top=add(library,'div','head','','fit-head');
  add(top,'h2','',t('pick'));btn(top,'lib-close','back',()=>library.close());
  const search=add(library,'input','search');search.type='search';search.placeholder=t('filter');search.setAttribute('aria-label',t('filter'));
  const grid=add(library,'div','list','','fit-grid');
  add(library,'p','',t('manual'));
  const list=()=>{
    const q=search.value.trim().toLocaleLowerCase();
    grid.replaceChildren();
    for(const a of api.list().filter(v=>[v.name,v.kind,v.group,v.id].join(' ').toLocaleLowerCase().includes(q))){
      const action=btn(grid,'','',()=>{library.close();return api.install({game:a.id});});
      action.dataset.key=String(a.id);
      if(/^data:image\/(webp|png|jpeg);base64,/i.test(a.preview)){
        const img=add(action,'img');img.alt='';img.loading='lazy';img.src=a.preview;
      }
      const name=add(action,'span','',a.name);
      add(name,'small','',a.kind||a.group||'');
    }
    if(!grid.childElementCount)add(grid,'small','',t('nothing'));
  };
  search.oninput=list;
  library.onkeydown=e=>e.stopPropagation();
  function libraryOpen(){search.value='';list();library.showModal();search.focus();}
  function numbers(data){
    const k=api.stats().mode;
    if(!data?.[k])return;
    for(const [i,input] of values.entries()){
      input.value=String(+data[k][i].toFixed(6));
      input.title=t(k)+' · '+'XYZ'[i]+' · '+(k==='rotate'?'°':k==='scale'?'×':t('unit'));
      input.setAttribute('aria-label',input.title);
    }
  }
  function sync(){
    if(!visible||repaint)return;
    repaint=true;
    try{
      const s=api.stats();
      toggle.setAttribute('aria-pressed','true');
      area.querySelectorAll('button').forEach(b=>b.disabled=reading||s.saving);
      leave.textContent=t(s.active?'exit':'back');
      save.hidden=edit.hidden=!s.active;idle.hidden=s.active;
      files.style.gridTemplateColumns=s.active?'':'1fr';
      current.hidden=!s.ready;
      intro.textContent=t(s.ready?'intro':'try');
      fix.hidden=!repairFor;badge.hidden=!s.active;
      if(!s.active){previouslyMounted=null;return;}
      if(previouslyMounted!==s.attached){
        previouslyMounted=s.attached;pickerGroup.open=!s.attached;area.scrollTop=0;
      }
      host.name.textContent=s.name;host.b.setAttribute('aria-pressed',String(s.current==='host'));
      optic.name.textContent=s.module;optic.b.setAttribute('aria-pressed',String(s.current==='optic'));
      optic.b.hidden=switches.hidden=!s.attached;optic.b.disabled=!s.visible||reading;
      hide.textContent=t(s.visible?'hide':'show');
      change.textContent=t(s.attached?'replace':'choose');blocked.hidden=s.hostSample!=='nova';
      pulse.disabled=!blocked.hidden||reading;pulse.title=blocked.hidden?'':t('blocked');
      chooseFrom.disabled=!api.list().length||reading;
      note.textContent=t(s.attached&&!s.manual?'sample':s.hostSample&&!s.attached?'test':'manual');
      note.hidden=!!(s.hostSample&&!s.attached);
      place.hidden=!s.visible;lost.hidden=!s.attached;
      for(const [k,b] of Object.entries(tools))b.setAttribute('aria-pressed',String(k===s.mode));
      pin.setAttribute('aria-pressed',String(s.mode==='pin'));
      axes.hidden=!tools[s.mode];
      if(s.transform)numbers(api.values(s.transform));
      tip.textContent=t(s.mode==='pin'?'pointHint':s.mode?'turnHint':'clickHint');
      badge.textContent=t(s.current==='host'?'body':'optic')+'  /  '+(s.current==='host'?s.name:s.module)+(s.slot?'  ·  '+s.slot:'');
    }finally{repaint=false;}
  }
  return {open,close,sync,message,numbers};
}
