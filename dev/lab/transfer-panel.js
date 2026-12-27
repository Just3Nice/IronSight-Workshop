function transferWords(locale){
  const rows=[
    'title|Перенос слоёв|Transfer layers|Transférer des calques|Ebenen übertragen|레이어 가져오기',
    'button|Перенести|Transfer|Transférer|Übertragen|가져오기',
    'from|Из материала|Source material|Matériau source|Ausgangsmaterial|원본 재질',
    'to|На материал|Target material|Matériau cible|Zielmaterial|대상 재질',
    'pick|Выберите файл .skin.json или ZIP проекта. Материал назначения выбирается на модели перед переносом.|Choose a .skin.json or project ZIP. Select the target material on the model before transferring.|Choisissez un fichier .skin.json ou le ZIP du projet. Sélectionnez d’abord le matériau cible sur le modèle.|Eine .skin.json oder ein Projekt-ZIP wählen. Das Zielmaterial vorher am Modell auswählen.|.skin.json 파일이나 프로젝트 ZIP을 선택하세요. 가져오기 전에 모델에서 대상 재질을 선택하세요.',
    'choose|Открыть скин|Open skin|Ouvrir un skin|Skin öffnen|스킨 열기',
    'clip|Из буфера слоёв|From copied layers|Calques copiés|Kopierte Ebenen|복사한 레이어',
    'add|Добавить к материалу|Add to material|Ajouter au matériau|Zum Material hinzufügen|재질에 추가',
    'added|Добавлено слоёв|Layers added|Calques ajoutés|Hinzugefügte Ebenen|추가된 레이어',
    'uv|Границы и швы зависят от UV модели. Проверьте рисунок с двух сторон. Базовая текстура и геометрия сохранятся.|Coverage and seams depend on the UV layout. Check both sides. The base texture and mesh stay intact.|Les raccords dépendent du dépliage UV. Vérifiez les deux côtés. La texture de base et le maillage restent intacts.|Die UV-Zuordnung bestimmt Verlauf und Nähte. Beide Seiten prüfen. Grundtextur und Geometrie bleiben erhalten.|UV 배치에 따라 무늬와 이음새가 달라집니다. 양쪽을 확인하세요. 기본 텍스처와 메시가 유지됩니다.',
    'finish|Перенести покрытие материала|Copy material finish|Copier la finition du matériau|Oberfläche übernehmen|재질 마감 가져오기',
    'masked|У цели нет маски камуфляжа. Разрешить нанесение отмеченных слоёв на весь материал|No camo mask on target. Allow the checked layers to cover this entire material|Pas de masque de camouflage sur la cible. Autoriser les calques cochés sur tout le matériau|Die Tarnmaske fehlt. Ausgewählte Ebenen auf dem gesamten Material zulassen|대상에 위장 마스크가 없습니다. 선택한 레이어를 재질 전체에 적용하도록 허용',
    'blocked|Нет UV или карты износа|No UVs or wear map|Coordonnées UV ou carte d’usure absentes|UVs oder Abnutzungskarte fehlen|UV 또는 마모 맵 없음',
    'mask|Нет маски|No mask|Masque absent|Maske fehlt|마스크 없음',
    'scale|Масштаб узоров|Pattern scale|Échelle des motifs|Mustergröße|무늬 크기',
    'show|Проверить обе стороны|Preview both sides|Aperçu des deux côtés|Beide Seiten prüfen|양쪽 미리 보기',
    'range|Итоговый масштаб узора должен быть от 0,1 до 6.|Final pattern scale must be between 0.1 and 6.|L’échelle finale doit être comprise entre 0,1 et 6.|Die endgültige Mustergröße muss zwischen 0,1 und 6 liegen.|최종 무늬 크기는 0.1~6 범위여야 합니다.',
    'zero|Выберите слои или покрытие.|Choose layers or finish.|Choisissez des calques ou une finition.|Ebenen oder Oberfläche auswählen.|레이어나 마감을 선택하세요.',
    'cancel|Отмена|Cancel|Annuler|Abbrechen|취소',
    'side|Сторона|Side|Côté|Seite|측면',
    'motion|Движение|Motion|Animation|Bewegung|애니메이션',
    'still|Начальный кадр. Движение сохранится.|First frame. Motion settings are kept.|Première image. Les réglages d’animation sont conservés.|Startbild. Die Bewegungseinstellungen bleiben erhalten.|첫 프레임입니다. 애니메이션 설정이 유지됩니다.',
    'modified|Проверьте новые настройки перед переносом.|Preview the new settings before transferring.|Vérifiez les nouveaux réglages avant de transférer.|Neue Einstellungen vor dem Übertragen prüfen.|가져오기 전에 변경한 설정을 확인하세요.'
  ];
  const dict=new Map(rows.map(line=>{const [k,...v]=line.split('|');return [k,v[locale]];}));
  return k=>dict.get(k)||k;
}
function transferPanel(api,t,clipboard,slot,S,Local,toast){
  'use strict';
  const add=(p,tag,id,text='')=>{
    const n=document.createElement(tag);
    if(id)n.id='tx-'+id;
    n.textContent=text;p.append(n);return n;
  };
  const css=add(document.head,'style');
  css.textContent=[
    '#tx-open{margin-left:auto;background:#1d3336;border-color:#355a5a;color:#a7ebdf;font-size:.85rem;min-height:24px;padding:3px 7px}',
    '#layersbox .ph #lsub{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}',
    '#tx-dialog{width:min(900px,96vw);max-height:91vh;overflow:auto;padding:18px;background:#1c2127;border:1px solid #475564;color:#ecf0f4;border-radius:12px;line-height:1.46}',
    '#tx-dialog::backdrop{background:#050a10c7}#tx-dialog [hidden]{display:none!important}#tx-dialog *{min-width:0}',
    '#tx-dialog h2{font-size:1.3rem;margin:0 0 6px}#tx-dialog p,#tx-dialog small{color:#b0c0cf;margin:4px 0;font-size:.95rem}',
    '#tx-dialog button,#tx-dialog select{min-height:32px;height:auto;max-width:100%;white-space:normal;padding:6px 9px;overflow-wrap:anywhere;justify-content:center}',
    '#tx-controls,#tx-footer{display:flex;gap:8px;flex-wrap:wrap;margin:11px 0}#tx-footer{justify-content:flex-end;margin-bottom:0;border-top:1px solid #38444c;padding-top:12px}',
    '#tx-dialog button:enabled#tx-apply{background:#83e4ce;color:#10231e;border-color:#83e4ce;font-weight:600}',
    '#tx-grid{display:grid;grid-template-columns:minmax(224px,35%) minmax(0,1fr);gap:20px;margin:15px 0}#tx-dialog label{white-space:normal;display:flex;align-items:center;gap:8px;margin:8px 0;overflow-wrap:anywhere}',
    '#tx-dialog input[type=checkbox]{accent-color:#7fe0ca;flex:0 0 auto}#tx-dialog #tx-source{display:block;width:100%;margin-top:5px}',
    '#tx-dialog #tx-list{margin:10px 0;padding:0 10px;max-height:32vh;overflow-y:auto;background:#11161d;border-radius:6px}',
    '#tx-dialog #tx-list small{color:#89d9ca;font-size:.84rem;margin-left:auto;text-align:right}#tx-list label{padding:5px 0;border-bottom:1px solid #282f36}',
    '#tx-dialog #tx-allow,#tx-dialog #tx-alert{color:#ffce8c}#tx-dialog #tx-to{font-size:1.02rem;color:#92e3d0;overflow-wrap:anywhere}',
    '#tx-dialog #tx-factor{width:75px}#tx-dialog #tx-views{display:grid;gap:10px}#tx-dialog figure{margin:0;position:relative;border:1px solid #37424c;border-radius:7px;overflow:hidden}',
    '#tx-dialog figcaption{position:absolute;top:7px;left:10px;font-size:.86rem;color:#bcc9d4}#tx-dialog canvas{display:block;width:100%;height:auto}',
    '#tx-dialog #tx-alert{white-space:pre-line;margin-right:auto;align-self:center;overflow-wrap:anywhere}',
    '@media(max-width:660px){#tx-grid{display:block}#tx-views{margin-top:16px}}'
  ].join('\n');
  function button(p,id,key,fn){const b=add(p,'button',id,t(key));b.type='button';b.onclick=fn;return b;}
  const head=document.querySelector('#layersbox .ph');
  const entry=button(head,'open','button',()=>open());entry.title=t('title');
  head.insertBefore(entry,head.querySelector('button.info'));
  const dlg=add(document.body,'dialog','dialog');
  const title=add(dlg,'h2','title',t('title'));dlg.setAttribute('aria-labelledby',title.id);
  const dest=add(dlg,'div','to');
  add(dlg,'p','intro',t('pick'));
  const controls=add(dlg,'div','controls');
  const picker=add(dlg,'input','file');picker.type='file';picker.hidden=true;picker.accept='.json,.zip';
  const loadButton=button(controls,'pick','choose',()=>picker.click());
  const copyButton=button(controls,'copy','clip',()=>load(null));
  const grid=add(dlg,'div','grid'),box=add(grid,'div');
  const label=add(box,'label','from',t('from'));label.htmlFor='tx-source';
  const source=add(box,'select','source');
  const list=add(box,'div','list');
  function choice(parent,key,text){
    const lbl=add(parent,'label',key);
    const input=add(lbl,'input',key?key+'-check':null);input.type='checkbox';
    add(lbl,'span',null,text);
    return {lbl,input};
  }
  const finish=choice(box,'finish',t('finish')),allow=choice(box,'allow',t('masked'));
  const factorLabel=add(box,'label','scale',t('scale')+' ×');
  const factor=add(factorLabel,'input','factor');factor.type='number';factor.min=.05;factor.max=16;factor.step='any';
  const note=add(box,'small','still',t('still'));
  const right=add(grid,'div'),views=add(right,'div','views');add(right,'p','uv',t('uv'));
  const footer=add(dlg,'div','footer'),alert=add(footer,'div','alert');alert.setAttribute('role','status');
  button(footer,'cancel','cancel',()=>dlg.close());
  const previewButton=button(footer,'preview','show',()=>update());
  const apply=button(footer,'apply','add',()=>{
    if(!plan||pending)return;
    try{api.apply(plan);dlg.close();}
    catch(e){alert.textContent=e.message||Local.t('bad');}
  });
  let marker,doc,proposal,selection=[],pending=false,plan=null,version=0;
  function clear(){
    version++;plan=null;apply.disabled=true;views.replaceChildren();
    if(proposal)alert.textContent=t('modified');
  }
  function reset(){
    clear();doc=proposal=marker=null;list.replaceChildren();source.replaceChildren();selection=[];
    apply.hidden=grid.hidden=previewButton.hidden=true;alert.textContent='';busy(false);
  }
  function busy(value){
    pending=value;
    for(const b of [source,loadButton,previewButton])b.disabled=value;
    copyButton.disabled=value||!clipboard();apply.disabled=value||!plan;
  }
  function readSelection(){
    return selection.filter(c=>c.input.checked&&!c.input.disabled).map(c=>c.i);
  }
  function changed(){
    clear();
    const chosen=readSelection();
    allow.lbl.hidden=!chosen.some(k=>selection[k].missing);
    factorLabel.hidden=!chosen.some(k=>proposal.layers[k].type==='camo');
    note.hidden=!chosen.some(k=>selection[k].moving);
    if(!chosen.length&&!finish.input.checked)alert.textContent=t('zero');
  }
  function refresh(){
    proposal=doc?api.giveFile(doc,source.selectedIndex):clipboard();
    label.textContent=t('from')+' · '+(proposal.model||'');
    factor.value='1';finish.input.checked=allow.input.checked=false;
    list.replaceChildren();
    selection=api.describe(proposal,slot()).map(row=>{
      const x=choice(list,null,row.name);
      x.input.checked=!row.unavailable&&!row.missing;
      x.input.disabled=!!row.unavailable;
      const hints=[row.unavailable?t('blocked'):row.missing?t('mask'):'',row.uv?'UV':'',row.moving?t('motion'):''].filter(Boolean);
      if(hints.length)add(x.lbl,'small',null,hints.join(' · '));
      return {...x,...row};
    });
    if(!selection.length)finish.input.checked=true;
    apply.hidden=grid.hidden=previewButton.hidden=false;changed();
  }
  async function load(f){
    if(pending)return;
    clear();const own=version;busy(true);
    grid.hidden=apply.hidden=previewButton.hidden=true;
    try{
      const input=f?await Local.project(f,'skin'):null;
      if(version!==own)return;
      const groups=f?api.sourceFile(input):[{name:clipboard().slot,count:clipboard().layers.length}];
      api.live(marker);doc=input;source.replaceChildren();
      for(const g of groups)add(source,'option',null,g.name+' · '+g.count);
      source.selectedIndex=Math.max(0,groups.findIndex(g=>g.count>0));
      refresh();
    }catch(e){if(own===version)alert.textContent=e.message||Local.t('bad');}
    finally{if(dlg.open)busy(false);}
  }
  async function update(){
    if(pending||!proposal)return;
    const selected=readSelection();
    if(!selected.length&&!finish.input.checked){alert.textContent=t('zero');return;}
    const k=factorLabel.hidden?1:factor.valueAsNumber;
    if(!Number.isFinite(k)||k<.05||k>16||k!==1&&selected.some(i=>{
      const l=proposal.layers[i];return l.type==='camo'&&!(l.scale*k>=.1&&l.scale*k<=6);
    })){alert.textContent=t('range');return;}
    clear();const own=version;busy(true);alert.textContent='…';
    try{
      const next=await api.prepare(proposal,{selected,withFinish:finish.input.checked,unmask:allow.input.checked,factor:k},marker);
      if(version!==own)return;
      const pictures=api.preview(next);
      pictures.forEach((p,i)=>{const frame=add(views,'figure');add(frame,'figcaption',null,t('side')+' '+(i+1));frame.append(p);});
      plan=next;alert.textContent='';
    }catch(e){if(own===version)alert.textContent=e.message||Local.t('bad');}
    finally{if(dlg.open)busy(false);}
  }
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  dlg.addEventListener('close',reset);
  box.oninput=e=>{if(e.target!==source)changed();};source.onchange=refresh;
  picker.onchange=()=>{const f=picker.files[0];picker.value='';if(f)load(f);};
  function open(){
    if(!slot()){toast(Local.word('pickFirst'));return;}
    reset();
    try{marker=api.token();}catch{toast(Local.t('busy'));return;}
    dest.textContent=t('to')+' · '+S.model.name+'  /  '+slot().name;
    dlg.showModal();
  }
  const paste=()=>{open();if(dlg.open&&clipboard())return load(null);};
  return {open,paste};
}
