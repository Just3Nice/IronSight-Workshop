// Keep this vocabulary separate from project data. Button names and diagnostics
// use the user's launch language, while geometry keys and units stay stable.
function mapWords(lang){
  'use strict';
  const strings=`group|Группа|Group|Groupe|Gruppe|그룹
cut|Разрез|Cut|Découpe|Schnitt|자르기
outlineName|Контур|Outline|Contour|Umriss|윤곽선
proof|Точность|Precision|Précision|Genauigkeit|정밀도
tools|Геометрия|Geometry|Géométrie|Geometrie|형상
cancel|Отмена|Cancel|Annuler|Abbrechen|취소
close|Закрыть|Close|Fermer|Schließen|닫기
apply|Применить|Apply|Appliquer|Anwenden|적용
newObject|Новый контур|New outline|Nouveau contour|Neuer Umriss|새 윤곽선
edit|Изменить контур|Edit outline|Modifier le contour|Umriss bearbeiten|윤곽선 편집
place|Добавить на карту|Add to map|Ajouter à la carte|Zur Karte hinzufügen|맵에 추가
triangle|Треугольник|Triangle|Triangle|Dreieck|삼각형
round|Многоугольник|Regular polygon|Polygone régulier|Regelmäßiges Vieleck|정다각형
n|Стороны|Sides|Côtés|Seiten|변 개수
radiusName|Радиус|Radius|Rayon|Radius|반지름
wall|Поставить стеной|Stand upright|Placer à la verticale|Als Wand aufstellen|벽으로 세우기
colour|Цвет|Colour|Couleur|Farbe|색상
thickness|Толщина|Thickness|Épaisseur|Dicke|두께
corner|Вершина|Corner|Sommet|Eckpunkt|꼭짓점
remove|Удалить вершину|Delete corner|Supprimer le sommet|Eckpunkt löschen|꼭짓점 삭제
clear|Нарисовать заново|Draw from scratch|Redessiner|Neu zeichnen|다시 그리기
choose|Выберите вершину|Select a corner|Sélectionnez un sommet|Eckpunkt wählen|꼭짓점을 선택하세요
zoom|По размеру окна|Fit view|Ajuster la vue|Ansicht einpassen|화면에 맞추기
step|Шаг сетки|Grid step|Pas de la grille|Rasterweite|격자 간격
area|Площадь|Area|Aire|Fläche|면적
planHint|Перетаскивайте точки. Щёлкните по стороне для вставки вершины или по сетке для продолжения контура. Shift отключает привязку.|Drag the dots. Click an edge to insert a corner or the grid to extend the outline. Hold Shift for free movement.|Faites glisser les points. Cliquez sur un côté pour insérer un sommet ou sur la grille pour prolonger le contour. Maintenez Maj pour ignorer la grille.|Punkte ziehen. Auf eine Kante klicken, um eine Ecke einzufügen, oder ins Raster, um den Umriss zu verlängern. Umschalt setzt das Raster aus.|점을 드래그하세요. 변을 클릭하면 꼭짓점이 삽입되고 격자를 클릭하면 윤곽선이 연장됩니다. Shift를 누르면 격자에 맞추지 않습니다.
local|Координаты контура в см. Фигура сохраняется в проект как встроенная модель GLB.|Outline coordinates in cm. The shape is saved as an embedded GLB in the project.|Coordonnées du contour en cm. Le projet conserve la forme dans un modèle GLB intégré.|Umrisskoordinaten in cm. Die Form wird als eingebettetes GLB-Modell im Projekt gespeichert.|윤곽선 좌표는 cm 단위입니다. 도형은 프로젝트에 GLB 모델로 포함됩니다.
centre|Разместить в центре вида|Place at view centre|Placer au centre de la vue|In der Ansichtsmitte platzieren|뷰 중앙에 배치
outline|Нужно от 3 до 128 вершин. Уберите пересечения, совпадающие точки и углы в 180°.|Use 3 to 128 corners. Remove crossings, duplicate points and 180° angles.|Utilisez de 3 à 128 sommets. Évitez les croisements, les doublons et les angles de 180°.|3 bis 128 Ecken verwenden. Überschneidungen, doppelte Punkte und Winkel von 180° entfernen.|꼭짓점 3~128개를 사용하세요. 교차점, 중복된 점, 180° 각도를 제거하세요.
sides|Задайте целое число от 3 до 64.|Enter a whole number from 3 to 64.|Saisissez un entier de 3 à 64.|Eine ganze Zahl von 3 bis 64 eingeben.|3~64 사이의 정수를 입력하세요.
radius|Допустимый радиус от 1 до 25 000 см.|Radius must be 1 to 25,000 cm.|Rayon entre 1 et 25 000 cm.|Radius von 1 bis 25.000 cm eingeben.|반지름은 1~25,000cm여야 합니다.
height|Толщина от 1 до 100 000 см.|Thickness must be 1 to 100,000 cm.|Épaisseur entre 1 et 100 000 cm.|Dicke von 1 bis 100.000 cm eingeben.|두께는 1~100,000cm여야 합니다.
cuboid|Выделите один видимый незаблокированный блок, стену, пол или укрытие.|Select one visible, unlocked block, wall, floor or cover.|Sélectionnez un bloc, mur, sol ou abri visible et déverrouillé.|Einen sichtbaren, nicht gesperrten Block, eine Wand, einen Boden oder eine Deckung wählen.|표시 중이며 잠기지 않은 블록, 벽, 바닥 또는 엄폐물 하나를 선택하세요.
cutRange|Оставьте минимум 1 см с каждой стороны.|Leave at least 1 cm on each side.|Gardez au moins 1 cm de chaque côté.|Auf beiden Seiten mindestens 1 cm lassen.|양쪽에 각각 1cm 이상 남겨 주세요.
axis|Локальная ось|Local axis|Axe local|Lokale Achse|로컬 축
from|Отступ от края|Distance from edge|Distance au bord|Abstand vom Rand|가장자리에서의 거리
cutHint|Перемещайте линию мышью или задайте отступ от отрицательного края. Размеры указаны до применения масштаба объекта.|Drag the line or enter a distance from the negative edge. Dimensions are shown before object scaling.|Déplacez la ligne ou entrez la distance au bord négatif. Les dimensions précèdent la mise à l’échelle de l’objet.|Linie ziehen oder Abstand von der negativen Kante eingeben. Die Maße gelten vor der Objektskalierung.|선을 드래그하거나 음의 방향 가장자리에서의 거리를 입력하세요. 치수는 오브젝트 배율 적용 전 기준입니다.
split|Разделить|Split|Diviser|Teilen|분할
examples|Контрольные сцены|Reference scenes|Scènes de référence|Testszenen|기준 장면
exampleHint|Пример откроется как отдельная карта. Сохраните текущий проект перед переключением.|An example opens as a separate map. Save your current project before switching.|Chaque exemple s’ouvre comme une autre carte. Enregistrez votre projet avant de changer.|Ein Beispiel öffnet eine eigene Karte. Das aktuelle Projekt vorher speichern.|예제는 별도 맵으로 열립니다. 전환하기 전에 현재 프로젝트를 저장하세요.
run|Сверить с GLB|Check against GLB|Comparer au GLB|Mit GLB abgleichen|GLB와 비교
inspectHint|Проверка повторно читает GLB и сверяет видимые объекты с текущей сценой. Скрытые объекты остаются в JSON. Все расчёты выполняются локально.|Reopen the GLB and compare visible objects with the current scene. Hidden objects stay in JSON. Checks run locally.|Le GLB est relu pour comparer les objets visibles à la scène. Les objets masqués restent dans le JSON. Les calculs sont locaux.|Die GLB-Datei wird neu eingelesen und mit den sichtbaren Objekten der Szene verglichen. Verdeckte Objekte bleiben im JSON. Die Prüfung erfolgt lokal.|GLB를 다시 열어 표시된 오브젝트와 현재 장면을 비교합니다. 숨긴 오브젝트는 JSON에 남습니다. 모든 검사는 로컬에서 실행됩니다.
testShape|Отдельная проверка верхней грани|Isolated top face check|Vérifier la face supérieure isolée|Oberseite einzeln prüfen|윗면만 검사
none|Без шаблона|No template|Aucun modèle|Ohne Vorlage|템플릿 없음
cutTest|После разреза|After cutting|Après découpe|Nach dem Schnitt|자른 후
save|Сохранить замеры|Save measurements|Enregistrer les mesures|Messwerte speichern|측정값 저장
working|Идёт проверка…|Checking…|Vérification…|Prüfung läuft…|검사 중…
passed|Геометрия совпадает|Geometry matches|Géométrie identique|Geometrie stimmt überein|형상이 일치합니다
failed|Найдено расхождение|Mismatch detected|Écart détecté|Abweichung erkannt|차이가 발견되었습니다
partial|Проверена часть сцены|Partially verified|Vérification partielle|Teilweise geprüft|일부만 확인했습니다
unchecked|Без сверки геометрии|Geometry not compared|Géométrie non comparée|Geometrie nicht verglichen|형상 비교 제외
checked|Сверено объектов|Objects checked|Objets vérifiés|Geprüfte Objekte|검사한 오브젝트
triangles|Треугольники|Triangles|Triangles|Dreiecke|삼각형 수
hidden|Скрыто|Hidden|Masqués|Ausgeblendet|숨김
locked|Заблокировано|Locked|Verrouillés|Gesperrt|잠김
colours|Проверено цветов|Colours checked|Couleurs vérifiées|Geprüfte Farben|검사한 색상
maxDelta|Макс. отклонение|Max deviation|Écart maximal|Max. Abweichung|최대 편차
tolerance|Допуск|Tolerance|Tolérance|Toleranz|허용 오차
maxArea|Погрешность площади|Area error|Écart de surface|Flächenabweichung|면적 오차
reordered|Изменился порядок объектов. Сверка выполнена по ID.|Object order changed. IDs were used for matching.|Ordre modifié. Objets comparés par identifiant.|Reihenfolge geändert. Zuordnung per ID.|오브젝트 순서가 변경되어 ID로 비교했습니다.
first|Первое отличие|First difference|Premier écart|Erster Unterschied|첫 번째 차이
expected|Ожидалось|Expected|Valeur attendue|Soll|예상값
actual|Получено|Measured|Mesure|Ist|측정값
overlap|Перекрытие|Overlap|Chevauchement|Überlappung|겹침
outside|Вне контура|Outside outline|Hors contour|Außerhalb|윤곽선 바깥
seam|Стык|Seam|Joint|Naht|이음새
top|Верхняя грань|Top face|Face supérieure|Oberseite|윗면
world|Положение или размер|Position or size|Position ou taille|Position oder Größe|위치 또는 크기
surfaceOrGroup|Поверхность или группа|Surface or group|Surface ou groupe|Oberfläche oder Gruppe|표면 또는 그룹
identity|Тип или ресурс|Type or asset|Type ou ressource|Typ oder Ressource|유형 또는 리소스
flags|Блокировка или столкновения|Lock or collision|Verrouillage ou collision|Sperre oder Kollision|잠금 또는 충돌
duplicate|Повторяется ID|Duplicate ID|Identifiant en double|Doppelte ID|중복 ID
missing|Нет узла в GLB|Missing GLB node|Nœud GLB manquant|GLB-Knoten fehlt|GLB 노드 없음
unidentified|У геометрии нет ID|Geometry has no ID|Géométrie sans identifiant|Geometrie ohne ID|형상 ID 없음
unknown|Неизвестный ID|Unknown ID|Identifiant inconnu|Unbekannte ID|알 수 없는 ID
material|Материал|Material|Matériau|Material|재질
geometry|Ошибка геометрии|Geometry error|Géométrie incorrecte|Geometriefehler|형상 오류
topology|Число вершин|Vertex count|Nombre de sommets|Punktanzahl|꼭짓점 수
empty|Нет треугольников|No triangles|Aucun triangle|Keine Dreiecke|삼각형 없음
position|Координаты|Coordinates|Coordonnées|Koordinaten|좌표
indices|Индексы вершин|Vertex indices|Indices des sommets|Punktindizes|꼭짓점 인덱스
nonfinite|Некорректное число|Invalid number|Nombre incorrect|Ungültige Zahl|잘못된 숫자
budget|Превышен объём проверки|Check limit exceeded|Limite de vérification dépassée|Prüflimit überschritten|검사 한도 초과
noTop|Используйте изолированную фигуру в исходном положении.|Use one isolated shape at its original location.|Utilisez une seule forme à sa position initiale.|Eine einzelne Form an der ursprünglichen Stelle verwenden.|도형 하나만 원래 위치에 두세요.`;
  const words=new Map(strings.split('\n').map(row=>{const [key,...values]=row.split('|');return [key,values[lang]];}));
  return k=>words.get(k)||k;
}

// Shared by the Map Maker panel and the read-only ZIP comparator.
function geometryResults(host,t,report,name=()=>'',top=null){
  host.replaceChildren();
  const add=(el,tag,c,text)=>{
    const node=document.createElement(tag);node.className=c;node.textContent=text;el.append(node);return node;
  };
  const status=top&&!top.ok?'failed':report.status;
  const root=add(host,'section','mm-summary','');root.dataset.status=status;
  add(root,'strong','mm-status',t(status));
  const val=n=>Number.isFinite(n)?String(+n.toPrecision(5)):'—';
  const first=report.errors[0];
  if(first){
    const row=first.row?'#'+first.row+' · '+name(first.row):'';
    const error=[t('first'),row,t(first.kind)].filter(Boolean);
    if(first.expected!==undefined)error.push(t('expected')+' '+first.expected,t('actual')+' '+first.actual);
    if(first.delta!==undefined)error.push('Δ '+val(first.delta)+' m',t('tolerance')+' '+val(first.tolerance)+' m');
    add(root,'div','mm-problem',error.join(' · '));
  }
  if(report.reordered)add(root,'p','mm-hint',t('reordered'));
  const cards=add(root,'dl','mm-values','');
  const item=(key,value)=>{
    const c=add(cards,'div','','');add(c,'dt','',t(key));add(c,'dd','',value);
  };
  item('checked',report.checked+' / '+report.visible);
  item('maxDelta',val(report.maxVertexError*1000)+' mm');
  item('tolerance',val(report.tolerance*1000)+' mm');
  item('colours',report.colourChecks);
  item('triangles',report.triangles);
  if(report.reference!==false)item('maxArea',val(report.maxAreaError)+' m²');
  item('hidden',report.hidden);item('locked',report.locked);
  if(report.unchecked)item('unchecked',report.unchecked);
  if(top){
    item('top',val(top.total)+' m²');
    item('expected',top.expected.join(' + ')+' m²');
    item('actual',top.areas.map(val).join(' + ')+' m²');
    item('overlap',val(top.overlap)+' m²');
    item('outside',val(top.outside)+' m²');
    if(top.seam!==null)item('seam',top.seam?'✓':'✕');
    if(!top.ok)add(root,'p','mm-problem',t('noTop'));
  }
}
function geometryStyle(){
  return '.mm-summary{color:#dae8ef;font-size:14px;line-height:1.45;overflow-wrap:anywhere}.mm-status{color:#69e1c2;font-size:17px}.mm-summary[data-status="failed"] .mm-status,.mm-problem{color:#ffad95}.mm-summary[data-status="partial"] .mm-status{color:#f5cf85}.mm-values{margin:10px 0 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:5px}.mm-values>div{background:#141e29;border-radius:6px;padding:9px 12px}.mm-values dt,.mm-hint{color:#b2c3d3;font-size:13px}.mm-values dd{margin:1px 0 0;font:600 15px/1.4 system-ui;font-variant-numeric:tabular-nums}';
}
function mapPanel(actions,Local){
  'use strict';
  const {t,geometry:G}=actions;
  const D=document;
  const E=(host,tag,c='',text='',id='')=>{
    const el=D.createElement(tag);el.className=c;el.textContent=text;if(id)el.id='mm-'+id;
    host.append(el);return el;
  };
  const div=(host,c='',text='',id='')=>E(host,'div',c,text,id);
  const hint=(host,key)=>E(host,'p','mm-hint',t(key));
  const button=(host,key,action,id='',c='')=>{
    const b=E(host,'button',c,t(key),id);b.type='button';b.onclick=action;return b;
  };
  const input=(host,label,id,value,type='number')=>{
    const block=E(host,'label','mm-label',label);
    const el=E(block,'input','','',id);el.type=type;el.value=value;
    if(type==='number')el.step='any';
    return el;
  };
  const options=(host,label,id,rows)=>{
    const wrap=E(host,'label','mm-label',label);
    const el=E(wrap,'select','','',id);
    for(const [val,text] of rows)el.add(new Option(text,val));return el;
  };
  const svg=(host,tag,attrs={},text='')=>{
    const el=D.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    el.textContent=text;host.append(el);return el;
  };
  const canvas=(host,label)=>svg(host,'svg',{class:'mm-plan',viewBox:'0 0 560 388','aria-label':label});
  const pointer=(s,e)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(s.getScreenCTM().inverse());
  const fmt=v=>+v.toFixed(4);
  const style=E(D.head,'style');
  style.textContent=geometryStyle()+'\n'+[
    '#placing[hidden],#tipbar[hidden],#toast[hidden]{display:none!important}',
    '#tool .mm-bar{display:flex;gap:.24rem;flex-wrap:wrap;border-right:none;padding-right:0}',
    '.mm-bar button{background:#192e36;border-color:#345361;color:#c5f6ed;font-size:.96rem;padding:.3rem .58rem}.mm-bar kbd{font:11px ui-monospace,monospace;color:#93c8d1}',
    '.mm-bar svg{width:16px;height:16px;flex:none}',
    '#mm-modal{width:min(950px,96vw);max-width:none;max-height:94dvh;overflow:auto;background:#18212c;border:1px solid #3c5063;color:#e9f2fa;border-radius:13px;padding:0;font:14px/1.45 system-ui,sans-serif}',
    '#mm-modal::backdrop{background:#030912b8;backdrop-filter:blur(3px)}',
    '#mm-modal [hidden]{display:none!important}#mm-modal button{font-size:13px;line-height:1.3;justify-content:center;min-height:34px;border-radius:6px;white-space:normal;background:#293846;border-color:#40546a}',
    '#mm-modal button:hover:enabled{background:#36576c;border-color:#5992ae}#mm-modal button.mm-main{background:#6ce0bf;color:#092b2d;border-color:#6ce0bf;font-weight:650}#mm-modal button.mm-main:hover:enabled{background:#a2f3d6}',
    '#mm-modal h2,#mm-modal h3,#mm-modal p{margin:0}#mm-modal h2{font-size:18px}#mm-modal h3{font-size:14px;color:#b6cde2}#mm-modal .mm-hint{line-height:1.45}',
    '.mm-head,.mm-foot,.mm-row,.mm-spread{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.mm-head,.mm-foot{position:sticky;z-index:1;padding:12px 19px;background:#18212c}.mm-head,.mm-spread{justify-content:space-between}.mm-head{top:0;border-bottom:1px solid #344452}.mm-foot{bottom:0;border-top:1px solid #344452;justify-content:flex-end}.mm-foot .mm-problem{flex:1 1 12rem}',
    '.mm-body,.mm-stack,.mm-aside{display:grid;gap:13px;align-content:start}.mm-body{padding:17px 19px}.mm-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(246px,32%);align-items:start;gap:16px}.mm-aside{padding:14px;background:#202c39;border-radius:9px}',
    '.mm-label{display:grid;gap:4px;font-size:13px;color:#c5d8e6;flex:1 1 65px}.mm-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mm-label input,.mm-label select{padding:6px 7px;width:100%;border:1px solid #3d536a;border-radius:6px;color:#ecf2fa;background:#111c29;font-size:14px;font-variant-numeric:tabular-nums;height:35px}.mm-label input[type=color]{padding:2px 4px;cursor:pointer}',
    '.mm-check{display:flex;gap:7px;align-items:center}.mm-check input{width:16px;height:16px;accent-color:#63dab9}.mm-plan{width:100%;display:block;background:#0e1824;border:1px solid #33485b;border-radius:10px;touch-action:none;cursor:crosshair;user-select:none}.mm-plan text{pointer-events:none;font:600 13px system-ui;fill:#dcebf7;paint-order:stroke;stroke:#0e1824;stroke-width:4px;stroke-linejoin:round}.mm-plan [data-point]{cursor:grab}.mm-plan [data-point]:hover{stroke:#ffd985;stroke-width:4px}.mm-plan [data-edge]{cursor:copy}.mm-plan [data-edge]:hover{stroke:#c6fff37d}',
    '.mm-size{font-size:17px;font-variant-numeric:tabular-nums;color:#8deace}.mm-rule{border-top:1px solid #364b5e;padding-top:13px}.mm-stretch{flex:1}.mm-axes{font:12px ui-monospace,monospace;color:#95b5c6}',
    '@media(max-width:760px){.mm-split{grid-template-columns:1fr}.mm-body{padding:12px}.mm-head,.mm-foot{position:static;padding:9px 12px}}'
  ].join('\n');
  const bar=div(D.getElementById('tool'),'grp mm-bar');bar.setAttribute('role','group');bar.setAttribute('aria-label',t('tools'));
  const checks=D.getElementById('tChecks');checks.parentElement.before(bar);
  const dialog=E(D.body,'dialog','','','modal');dialog.setAttribute('aria-labelledby','mm-title');
  let working=false,shortcut=null;
  const close=()=>{if(!working)dialog.close();};
  dialog.oncancel=e=>{if(working)e.preventDefault();};
  function open(key,render){
    if(dialog.open)return;
    if(!actions.ready())return actions.notice(Local.t('busy'));
    shortcut=null;dialog.replaceChildren();dialog.dataset.view=key;
    const head=div(dialog,'mm-head'),body=div(dialog,'mm-body'),foot=div(dialog,'mm-foot');
    const title=E(head,'h2','',t(key),'title');
    const cross=button(head,'×',close,'x');cross.setAttribute('aria-label',t('close'));
    const msg=div(foot,'mm-problem','','message');msg.setAttribute('role','status');
    const warn=e=>{msg.textContent=typeof e==='string'?e:e.plan?t(e.plan):e.metric?t(e.metric):e.message||Local.t('failed');};
    async function run(job){
      if(working)return;
      working=true;body.inert=true;foot.inert=true;cross.disabled=true;warn(t('working'));
      try{const ok=await job();warn('');if(ok===true)dialog.close();}
      catch(e){warn(e);}
      finally{working=false;body.inert=foot.inert=cross.disabled=false;}
    }
    render({body,foot,warn,run,title});
    dialog.showModal();dialog.scrollTop=0;
  }
  function proof({body,foot,warn,run}){
    const list=div(body,'mm-stack');
    E(list,'h3','',t('examples'));
    const samples=div(list,'mm-row');
    for(const [key,label] of [['group',t('group')+' · XYZ'],['L','L · 7 m²'],['cut',t('cut')+' · 4 × 2 m']]){
      button(samples,label,()=>{
        if(actions.count()&&!confirm(Local.t('replaceMap')))return;
        run(async()=>{dialog.close();return actions.openFixture(key);});
      },'demo-'+key);
    }
    hint(list,'exampleHint');
    const tools=div(body,'mm-stack mm-rule');hint(tools,'inspectHint');
    const row=div(tools,'mm-row');row.style.alignItems='end';
    const kind=options(row,t('testShape'),'template',[['',t('none')],['L','L · 7 m²'],['cut',t('cutTest')+' · 2 + 6 m²']]);
    const panel=div(body,'','','summary');panel.setAttribute('aria-live','polite');
    let exportData=null;
    const reset=()=>{panel.replaceChildren();download.hidden=true;exportData=null;};
    kind.onchange=reset;
    const inspect=button(row,'run',()=>run(async()=>{
      reset();
      if(!actions.ready())throw Error(Local.t('busy'));
      const p=await actions.inspect();
      let top=null;
      if(kind.value){
        const root=await actions.metrics.load(p.glb);
        try{top=actions.metrics.top(root,kind.value);}finally{actions.metrics.dispose(root);}
      }
      if(!actions.unchanged(p.token))throw Error(Local.t('change'));
      geometryResults(panel,t,p.audit,i=>actions.name(i),top);
      exportData=JSON.stringify({...p.audit,...(top?{top,status:top.ok?p.audit.status:'failed'}:{})},null,2);
      download.hidden=false;
    }),'check','mm-main');
    inspect.disabled=!actions.count();
    const download=button(foot,'save',()=>{if(exportData)Local.save('geometry-check.json',exportData,warn);},'save-check');
    download.hidden=true;button(foot,'close',close,'cancel');
  }
  function halves({body,foot,warn,run}){
    const d=actions.selected(),size=actions.size(d);
    button(foot,'cancel',close,'cancel');
    if(!d||d.type!=='brush'||d.hidden||d.locked||!['box','wall','floor','cover'].includes(d.ref)){
      hint(body,'cuboid');return;
    }
    const [w,h]=[size[0]*100,size[2]*100],k=Math.min(455/w,296/h),x=(560-w*k)/2,y=(388-h*k)/2;
    const layout=div(body,'mm-split'),left=div(layout,'mm-stack'),right=div(layout,'mm-aside');
    const s=canvas(left,t('cut'));hint(left,'cutHint');
    E(right,'h3','',d.name||d.ref);div(right,'mm-axes',fmt(w)+' × '+fmt(h)+' cm  ·  ×'+(d.scale??1));
    const axis=options(right,t('axis'),'axis',[[0,'X'],[2,'Z']]);
    const offset=input(right,t('from')+' · cm','offset',Math.min(100,w/2));
    const sizeLabel=div(right,'mm-size','','halves');
    const apply=button(foot,'split',()=>run(()=>{actions.cut(d,+axis.value,offset.valueAsNumber);return true;}),'split','mm-main');
    const length=()=>+axis.value===0?w:h;
    function redraw(){
      const cm=offset.valueAsNumber,along=+axis.value===0;
      const valid=Number.isFinite(cm)&&cm>=1&&cm<=length()-1;
      apply.disabled=!valid;warn(valid?'':t('cutRange'));
      const v=valid?cm:length()/2;offset.min=1;offset.max=length()-1;
      s.replaceChildren();
      svg(s,'rect',{x,y,width:w*k,height:h*k,fill:'#b67b53'});
      svg(s,'rect',{x,y,width:(along?v:w)*k,height:(along?h:v)*k,fill:'#237a73'});
      const line=along?{x1:x+k*v,y1:y-10,x2:x+k*v,y2:y+h*k+10}:{x1:x-10,y1:y+k*v,x2:x+w*k+10,y2:y+k*v};
      svg(s,'line',{...line,stroke:'#ffe28e','stroke-width':3});
      svg(s,'circle',{cx:(line.x1+line.x2)/2,cy:(line.y1+line.y2)/2,r:9,fill:'#fff3be',stroke:'#122531','stroke-width':2});
      const b=along?[x,y-15,x+w*k,y-15]:[x-16,y,x-16,y+h*k];
      for(const i of [0,1])svg(s,'text',{x:b[2*i],y:b[2*i+1],'text-anchor':'middle'},(i?'+':'−')+(along?'X':'Z'));
      const areas=[v,length()-v].map(n=>fmt(n*(along?h:w)/10000));
      sizeLabel.textContent=valid?areas.join(' + ')+' = '+fmt(w*h/10000)+' m²':'—';
      if(valid)for(const i of [0,1]){
        const mid=i?(length()+v)/2:v/2;
        if(k*(i?length()-v:v)>67)svg(s,'text',{x:x+(along?mid:w/2)*k,y:y+(along?h/2:mid)*k+5,'text-anchor':'middle'},areas[i]+' m²');
      }
    }
    axis.onchange=()=>{offset.value=Math.min(100,length()/2);redraw();};offset.oninput=redraw;
    function move(e){
      const p=pointer(s,e);offset.value=Math.round(Math.min(length()-1,Math.max(1,(+axis.value===0?p.x-x:p.y-y)/k)));redraw();
    }
    s.onpointerdown=e=>{if(e.button!==0)return;s.setPointerCapture(e.pointerId);move(e);};
    s.onpointermove=e=>{if(s.hasPointerCapture(e.pointerId))move(e);};
    shortcut=e=>{if(e.code==='KeyX'&&!apply.disabled)apply.click();};redraw();
  }
  function outline({body,foot,warn,run,title}){
    let edit=actions.selected();
    const former=actions.shapeOf(edit);
    if(!former||edit.locked||edit.hidden)edit=null;
    let state={profile:edit?former:G.preset('L'),index:0,wall:false,centre:false};
    let view=null,drag=null;
    const undo=[],redo=[];
    const layout=div(body,'mm-split'),left=div(layout,'mm-stack'),right=div(layout,'mm-aside');
    const bar=div(left,'mm-row');
    const back=button(bar,'↶',()=>history(undo,redo),'undo'),next=button(bar,'↷',()=>history(redo,undo),'redo');
    back.title=Local.word('undo')+' · Ctrl Z';next.title=Local.word('redo')+' · Ctrl Y';
    back.setAttribute('aria-label',back.title);next.setAttribute('aria-label',next.title);
    button(bar,'clear',()=>change(()=>{state.profile.points=[];state.index=-1;},false),'clear');
    button(bar,'zoom',()=>{view=null;redraw();},'zoom');
    const diagram=canvas(left,t('outlineName'));
    const status=div(left,'mm-spread'),area=div(status,'mm-size','','area');
    const step=options(status,t('step'),'grid',[[1,'1 cm'],[5,'5 cm'],[10,'10 cm'],[25,'25 cm'],[50,'50 cm'],[100,'1 m']]);
    step.parentElement.style.flex='0 1 115px';step.value='10';step.onchange=()=>redraw();
    hint(left,'planHint');
    const templates=div(right,'mm-row');
    const reset=p=>change(()=>{state.profile=p;state.index=0;});
    button(templates,'L',()=>reset(G.preset('L')),'L');
    button(templates,'triangle',()=>reset(G.preset('triangle')),'triangle');
    const polygon=div(right,'mm-pair');
    const sides=input(polygon,t('n'),'sides',8),radius=input(polygon,t('radiusName')+' · cm','radius',150);
    sides.min=3;sides.max=64;sides.step=1;radius.min=1;radius.max=25000;
    button(right,'round',()=>{
      try{reset(G.preset('round',sides.valueAsNumber,radius.valueAsNumber));}
      catch(e){warn(e);}
    },'round');
    const selected=div(right,'mm-stack mm-rule'),pick=options(selected,t('corner'),'point',[]);
    const fields=div(selected,'mm-pair'),x=input(fields,'X · cm','x',0),z=input(fields,'Z · cm','z',0);
    const remove=button(selected,'remove',()=>change(()=>{
      const p=state.profile.points;p.splice(state.index,1);state.index=Math.min(p.length-1,state.index);
    }),'remove');
    const look=div(right,'mm-pair mm-rule');
    const height=input(look,t('thickness')+' · cm','height',20),color=input(look,t('colour'),'colour','#36ad9d','color');
    height.min=1;height.max=100000;
    const check=key=>{
      const label=E(right,'label','mm-check');
      const cb=E(label,'input','','',key);cb.type='checkbox';label.append(t(key));return cb;
    };
    const wall=check('wall'),centre=check('centre');
    const fresh=button(right,'newObject',()=>{
      edit=null;undo.length=redo.length=0;redraw();
    },'new');
    hint(right,'local');
    button(foot,'cancel',close,'cancel');
    const submit=button(foot,'place',()=>run(async()=>{
      const origin=state.centre&&!edit?actions.viewPivot():null;
      await actions.draw(state.profile,{edit,wall:state.wall&&!edit,origin});return true;
    }),'place','mm-main');
    const push=(stack,obj)=>{stack.push(obj);if(stack.length>100)stack.shift();};
    function history(from,to){
      if(!from.length||drag)return;
      push(to,state);state=from.pop();view=null;redraw();
    }
    function change(op,fit=true){
      if(drag)return;
      const before=structuredClone(state);op();
      if(JSON.stringify(before)!==JSON.stringify(state)){push(undo,before);redo.length=0;}
      if(fit)view=null;redraw();
    }
    const at=p=>[280+(p[0]-view.x)*view.k,194+(p[1]-view.z)*view.k];
    const local=e=>{
      const p=pointer(diagram,e),n=e.shiftKey ? 0.1 : +step.value;
      return [(p.x-280)/view.k+view.x,(p.y-194)/view.k+view.z].map(u=>fmt(Math.max(-100000,Math.min(100000,Math.round(u/n)*n))));
    };
    function redraw(){
      const {points}=state.profile,num=points.length,v=points[state.index];
      back.disabled=!undo.length;next.disabled=!redo.length;
      let valid=true;
      try{G.check(state.profile);warn('');}catch(e){valid=false;warn(e);}
      submit.disabled=!valid;submit.textContent=t(edit?'apply':'place');title.textContent=t(edit?'edit':'outlineName');
      centre.parentElement.hidden=wall.parentElement.hidden=!!edit;fresh.hidden=!edit;
      wall.checked=state.wall;centre.checked=state.centre;
      if(!drag&&pick.options.length!==num){
        pick.replaceChildren();
        for(let i=0;i<num;i++)pick.add(new Option((i+1)+' / '+num,i));
      }
      pick.selectedIndex=state.index;
      pick.disabled=x.disabled=z.disabled=remove.disabled=!v;
      x.value=v?.[0]??'';z.value=v?.[1]??'';height.value=state.profile.height;color.value=state.profile.color;
      area.textContent=t('area')+'   '+(valid?fmt(G.area(points))+' m²':'—');
      if(!view){
        const base=num>=2?points:G.preset('L').points;
        const [x,z]=G.centre(base),span=i=>Math.max(...base.map(p=>p[i]))-Math.min(...base.map(p=>p[i]));
        view={x,z,k:Math.min(458/Math.max(span(0),1),292/Math.max(span(1),1))};
      }
      diagram.replaceChildren();
      const [ox,oz]=at([0,0]);
      let gap=view.k*(+step.value);
      while(gap<10)gap*=2;
      for(const i of [0,1]){
        const zero=i?oz:ox;
        for(let u=((zero%gap)+gap)%gap;u<=(i?388:560);u+=gap){
          const axis=Math.abs(zero-u)<.01;
          svg(diagram,'line',{x1:i?0:u,y1:i?u:0,x2:i?560:u,y2:i?u:388,stroke:axis?'#50748b':'#1e3243','stroke-width':axis?1.5:1});
        }
      }
      svg(diagram,'text',{x:513,y:24},'X →');svg(diagram,'text',{x:14,y:373},'Z ↓');
      const coords=points.map(at),fill=valid?state.profile.color:'#e17a6b';
      if(num>=2)svg(diagram,'polygon',{points:coords.map(p=>p.join(',')).join(' '),fill,'fill-opacity':.38,stroke:fill,'stroke-width':2.6,'stroke-linejoin':'round'});
      if(num>=2)coords.forEach(([x,y],i)=>{
        const [u,v]=coords[(i+1)%num],length=Math.hypot(u-x,v-y);
        svg(diagram,'line',{x1:x,x2:u,y1:y,y2:v,stroke:'transparent','stroke-width':13,'data-edge':i});
        if(length>78&&num<=16)svg(diagram,'text',{x:(x+u)/2+(Math.abs(x-u)<30?10:0),y:(y+v)/2-8,'text-anchor':'middle'},fmt(length/view.k)+' cm');
      });
      coords.forEach(([x,y],i)=>{
        const current=i===state.index;
        svg(diagram,'circle',{cx:x,cy:y,r:current?8:num>32?4:6,'data-point':i,fill:current?'#ffd787':'#e3f4ff',stroke:'#123246','stroke-width':2});
        if(num<15||current)svg(diagram,'text',{x:x+10,y:y+17},String(i+1));
      });
    }
    pick.onchange=()=>{state.index=pick.selectedIndex;redraw();};
    for(const [i,field] of [x,z].entries())field.onchange=()=>{
      if(!Number.isFinite(field.valueAsNumber)||Math.abs(field.valueAsNumber)>100000){redraw();warn(t('outline'));return;}
      change(()=>{state.profile.points[state.index][i]=field.valueAsNumber;});
    };
    height.onchange=()=>change(()=>{state.profile.height=height.valueAsNumber;},false);
    color.onchange=()=>change(()=>{state.profile.color=color.value;},false);
    wall.onchange=()=>change(()=>{state.wall=wall.checked;},false);
    centre.onchange=()=>change(()=>{state.centre=centre.checked;},false);
    diagram.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      e.preventDefault();
      const {point,edge}=e.target.dataset,points=state.profile.points;
      if(point===undefined&&points.length>=128)return warn(t('outline'));
      diagram.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,was:structuredClone(state),moved:false};
      if(point!==undefined)state.index=+point;
      else{
        state.index=edge===undefined?points.length:+edge+1;
        points.splice(state.index,0,local(e));drag.moved=true;
      }
      redraw();
    };
    diagram.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      state.profile.points[state.index]=local(e);drag.moved=true;redraw();
    };
    function endDrag(cancel){
      if(!drag)return;
      const prior=drag;drag=null;
      if(diagram.hasPointerCapture(prior.id))diagram.releasePointerCapture(prior.id);
      if(cancel)state=prior.was;
      else if(prior.moved&&JSON.stringify(prior.was.profile)!==JSON.stringify(state.profile)){
        push(undo,prior.was);redo.length=0;
        if(state.profile.points.some(p=>{const [x,y]=at(p);return x<15||y<15||x>545||y>373;}))view=null;
      }
      redraw();
    }
    diagram.onpointerup=e=>{if(e.pointerId===drag?.id)endDrag(false);};
    diagram.onpointercancel=diagram.onlostpointercapture=e=>{if(e.pointerId===drag?.id)endDrag(true);};
    shortcut=e=>{
      if(e.key==='Escape'&&drag){e.preventDefault();endDrag(true);}
      else if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){
        e.preventDefault();(e.code==='KeyY'||e.shiftKey?next:back).click();
      }else if(e.key==='Delete')remove.click();
    };
    redraw();
  }
  const launchers=new Map();
  for(const [key,fn,code,path] of [
    ['outlineName',outline,'O','M4 16V5h14v6H11v6H4Z M4 4h2v2H4z M10 10h2v2h-2z'],
    ['cut',halves,'X','M4 4h14v14H4z M14 1L8 21'],
    ['proof',proof,'','M2 6h18v10H2z M6 6v5 M10 6v3 M14 6v5 M18 6v3']
  ]){
    const b=button(bar,key,()=>open(key,fn),key);
    const icon=svg(b,'svg',{viewBox:'0 0 22 22','aria-hidden':true});
    svg(icon,'path',{d:path,stroke:'currentColor',fill:'none','stroke-width':1.6,'stroke-linejoin':'round'});b.prepend(icon);
    if(code){E(b,'kbd','',code);b.setAttribute('aria-keyshortcuts',code);launchers.set('Key'+code,b);}
  }
  D.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey)return;
    if(e.target.closest('input,select,textarea,[contenteditable],[role=menu]'))return;
    if(dialog.open){if(!working)shortcut?.(e);return;}
    if(e.metaKey||e.ctrlKey||e.shiftKey||D.querySelector('dialog[open]'))return;
    const b=launchers.get(e.code);
    if(b){e.preventDefault();e.stopPropagation();b.click();}
  },true);
}
