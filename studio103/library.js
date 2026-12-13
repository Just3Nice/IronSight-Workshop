 const words103={
  zip:['Open ZIP','Открыть ZIP','Ouvrir un ZIP','ZIP öffnen','ZIP 열기'],
  fav:['Favourites','Избранное','Favoris','Favoriten','즐겨찾기'],
  all:['All files','Все файлы','Tous les fichiers','Alle Dateien','전체 파일'],
  loaded:['Available','Доступные','Disponibles','Verfügbar','사용 가능'],
  absent:['Missing','Недостающие','Manquants','Fehlend','누락'],
  err:['Errors','Ошибки','Erreurs','Fehler','오류'],
  set:['Same model','Та же модель','Même modèle','Gleiches Modell','같은 모델'],
  reset:['Reset filters','Сбросить фильтры','Réinitialiser les filtres','Filter zurücksetzen','필터 초기화'],
  light:['Studio light','Студийный свет','Éclairage de studio','Studiolicht','스튜디오 조명'],
  raw:['Base colour','Базовый цвет','Couleur de base','Basisfarbe','기본 색상'],
  normal:['Normal map','Карта нормалей','Carte de normales','Normalen-Map','노멀 맵'],
  derived:['Derived relief','Расчётный рельеф','Relief calculé','Berechnetes Relief','자동 생성된 요철'],
  report:['File report','Отчёт по файлам','Rapport des fichiers','Dateibericht','파일 보고서'],
  invalid:['Check the ZIP and file versions','Проверьте ZIP и версии файлов','Vérifiez le ZIP et les versions','ZIP und Dateiversionen prüfen','ZIP과 파일 버전을 확인하세요'],
  resetView:['Reset view','Сбросить вид','Réinitialiser la vue','Ansicht zurücksetzen','보기 초기화'],
  retry:['Retry','Повторить','Réessayer','Erneut versuchen','다시 시도'],
  recent:['Recent','Недавние','Récents','Zuletzt geöffnet','최근 항목']
 };
 const tx=k=>words103[k][lang60],byId=new Map(rows94.map(r=>[r.id,r])),family=r=>r.base_id||r.id;
 const category=r=>groups95.find(x=>x[0]===r.cat)?.[lang60]||r.cat;
 const readList=k=>{try{return JSON.parse(localStorage.getItem('catalog103.'+k)).filter(id=>byId.has(id))}catch{return []}};
 const saveList=(k,a)=>{try{localStorage.setItem('catalog103.'+k,JSON.stringify([...a]))}catch{}};
 const stars=new Set(readList('fav')),fail=new Map(),bad=new Map(),passed=new Set();
 let recent=readList('recent'),related='',raw=false,lastId='',signature='';
 q('#folder94').after(folder);
 folder.insertAdjacentHTML('afterend','<button id="zip103" data-l103="zip"></button><input hidden type=file accept=".zip" id="archive103">');
 q('nav').insertAdjacentHTML('afterend','<div id="filters103"><select></select><button data-l103="fav"></button><button data-l103="recent"></button><button data-l103="reset"></button><button data-l103="report"></button></div>');
 const [scope,fav,rec,resetFilters,reportBtn]=q('#filters103').children;
 const stage=q('canvas');stage.before(Object.assign(document.createElement('div'),{id:'meta103'}));
 stage.insertAdjacentHTML('afterend','<div id="controls103"><button data-l103="light"></button><button data-l103="raw"></button><button data-l103="resetView"></button><button data-l103="retry" hidden></button></div><div id="facts103"></div><div id="links103"><button></button><button data-l103="set"></button></div>');
 const [lit,base,home,retry]=q('#controls103').children,[star,rel]=q('#links103').children;
 const active=(b,v)=>b.setAttribute('aria-pressed',String(!!v)),pressed=b=>b.getAttribute('aria-pressed')==='true';
 function mode103(v){raw=v;active(lit,!v);active(base,v);renderer?.mode(v)}
 function refresh103(){
  const has=!!chosen;star.disabled=rel.disabled=!has;
  const yes=has&&stars.has(chosen.id);active(star,yes);star.textContent=(yes?'★ ':'☆ ')+tx('fav');
  active(rel,related);rel.textContent=tx('set')+(related?' ×':'');
  q('#meta103').textContent=has?[category(chosen),byId.get(chosen.base_id)?.name,chosen.id].filter(Boolean).join(' · '):'';
  retry.hidden=!has||!fail.has(chosen.id)
 }
 function start103(){
  for(const el of box.querySelectorAll('[data-l103]'))el.textContent=tx(el.dataset.l103);
  const old=scope.value;scope.replaceChildren(...['all','loaded','absent','err'].map(k=>new Option(tx(k),k)));scope.value=old||'all';scope.ariaLabel=tx('all');
  const sig=[stage101.lightAngle,stage101.exposure,stage101.warmth,state.detail].join('/');
  if(signature!==sig){thumbnails.clear();signature=sig}
  mode103(raw);refresh103()
 }
 lit.onclick=()=>mode103(false);base.onclick=()=>mode103(true);home.onclick=()=>stage.ondblclick?.();
 star.onclick=()=>{
  if(!chosen)return;const id=chosen.id;if(stars.has(id))stars.delete(id);else stars.add(id);
  saveList('fav',stars);refresh103();
  const b=list.querySelector('.active');if(b)b.classList.toggle('star103',stars.has(id));
  if(pressed(fav))draw()
 };
 const clear103=()=>{search.value='';scope.value='all';related='';kind.selectedIndex=group.selectedIndex=0;active(fav,false);active(rec,false)};
 rel.onclick=()=>{if(!chosen)return;const next=related?'':family(chosen);clear103();related=next;draw()};
 for(const b of [fav,rec])b.onclick=()=>{active(b,!pressed(b));draw()};
 resetFilters.onclick=()=>{clear103();draw()};scope.onchange=draw;
 retry.onclick=()=>{if(chosen){thumbnails.delete(chosen.id);fail.delete(chosen.id);draw()}};
 reportBtn.onclick=()=>saveWorkshopFile('catalog-103.json',JSON.stringify(rows94.map(r=>({
  id:r.id,name:r.name,category:category(r),base:r.base_id||null,file:r.file,
  available:!!ready(r),importError:bad.get(r.id)||null,previewError:fail.get(r.id)||null,
  preview:fail.has(r.id)?'error':passed.has(r.id)?'ok':'untested'
 })),null,2));
 const archive=q('#archive103'),zip=q('#zip103');
 zip.onclick=()=>archive.click();
 archive.onchange=async()=>{
  const f=archive.files[0];archive.value='';if(!f)return;
  zip.disabled=q('#folder94').disabled=true;status.textContent='ZIP …';
  try{await importFolder100(await guns103(f),false)}
  catch{status.textContent=tx('invalid')}
  finally{zip.disabled=q('#folder94').disabled=false}
 };
 function remember103(id){recent=[id,...recent.filter(x=>x!==id)].slice(0,24);saveList('recent',recent)}
 function matches103(r,term){
  if(related&&family(r)!==related||pressed(fav)&&!stars.has(r.id)||pressed(rec)&&!recent.includes(r.id))return false;
  if(scope.value==='loaded'&&!ready(r)||scope.value==='absent'&&ready(r)||scope.value==='err'&&!bad.has(r.id)&&!fail.has(r.id))return false;
  if(group.value&&r.cat!==group.value||kind.selectedIndex>0&&kind.selectedIndex!==(r.base_id?2:1))return false;
  const words=[r.name,r.id,r.variant,category(r),byId.get(r.base_id)?.name].join(' ').toLowerCase();
  return term.split(/\s+/).every(w=>words.includes(w))
 }
