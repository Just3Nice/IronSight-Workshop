'use strict';
const ui={
 scan:'Поиск и проверка|Find and check files|Recherche et vérification|Dateien prüfen|검색 및 확인',
 title:'Тестовые копии редакторов|Local editor builds|Copies locales des éditeurs|Lokale Editorkopien|편집기 테스트 사본',
 intro:'Выберите Editors.zip с исходными страницами. Сборка выполняется здесь, в браузере. Установка игры и файлы лаунчера останутся без изменений.|Select Editors.zip containing the original pages. Builds run in this browser. Your game and launcher files stay unchanged.|Sélectionnez Editors.zip avec les pages d’origine. Les copies sont créées dans le navigateur. Les fichiers du jeu et du lanceur sont préservés.|Editors.zip mit den Originalseiten auswählen. Die Kopien entstehen im Browser. Spiel und Launcher bleiben unverändert.|원본 페이지가 들어 있는 Editors.zip을 선택하세요. 브라우저에서 사본을 만들며 게임과 런처 파일은 그대로 유지됩니다.',
 add:'Выбрать Editors.zip|Choose Editors.zip|Choisir Editors.zip|Editors.zip wählen|Editors.zip 선택',
 clear:'Очистить|Clear|Effacer|Leeren|초기화',
 drop:'Можно перетащить ZIP или отдельные HTML. Подойдут только страницы с указанными контрольными суммами.|Drop a ZIP or individual HTML files. Only the listed source hashes are accepted.|Déposez un ZIP ou des fichiers HTML. Seules les empreintes indiquées sont acceptées.|ZIP oder einzelne HTML-Dateien ablegen. Nur die angegebenen Prüfsummen werden akzeptiert.|ZIP 또는 개별 HTML을 놓으세요. 지정된 체크섬과 일치하는 원본만 사용할 수 있습니다.',
 both:'Скачать обе копии в ZIP|Download both as ZIP|Télécharger les deux en ZIP|Beide als ZIP laden|두 사본을 ZIP으로 다운로드',
 use:'Распакуйте ZIP и откройте нужный HTML в Chrome или Edge. Для игровых моделей выберите папку workshop или mapmaker. Можно начать без каталога. Для смены папки сохраните проект и обновите страницу.|Extract the ZIP and open an HTML file in Chrome or Edge. For game models choose workshop or mapmaker. You can start without a catalogue. Save and reload to change folders.|Extrayez le ZIP et ouvrez le HTML dans Chrome ou Edge. Sélectionnez workshop ou mapmaker pour les modèles du jeu, ou démarrez sans catalogue. Enregistrez puis rechargez pour changer de dossier.|ZIP entpacken und HTML in Chrome oder Edge öffnen. Für Spielmodelle workshop oder mapmaker wählen. Start ohne Katalog ist möglich. Zum Wechseln speichern und neu laden.|ZIP을 풀고 Chrome 또는 Edge에서 HTML을 여세요. 게임 모델에는 workshop 또는 mapmaker 폴더를 선택하세요. 카탈로그 없이 시작할 수도 있습니다. 폴더를 바꾸려면 저장 후 새로고침하세요.',
 privacy:'Копии работают локально и содержат исходный код ваших страниц. Не публикуйте их без разрешения. Отправка и тест в игре остаются в официальном лаунчере. Основной интерфейс редакторов сохранён на английском.|Local copies include your original editor code. Do not publish them without permission. Use the official launcher for submission and in-game tests. Editor controls remain in English.|Les copies locales contiennent le code de vos pages. Ne les publiez pas sans autorisation. Utilisez le lanceur officiel pour les envois et tests en jeu. Les éditeurs restent en anglais.|Die Kopien enthalten den Code Ihrer Seiten. Nur mit Erlaubnis veröffentlichen. Spieltests und Einreichungen erfolgen im offiziellen Launcher. Die Editoren bleiben auf Englisch.|로컬 사본에는 원본 페이지 코드가 포함됩니다. 허가 없이 공개하지 마세요. 제출 및 게임 테스트는 공식 런처에서 진행하세요. 편집기는 기존 영어 UI를 유지합니다.',
 launch:'Как открыть копию|How to open a copy|Ouvrir une copie|Kopie öffnen|사본 열기',
 manual:'Инструкция на русском|Russian guide|Guide en russe|Russische Anleitung|러시아어 안내',
 map:'Поворот группы по трём осям, единый масштаб, проверка перед открытием, согласованный экспорт GLB и проекта.|Rotate groups on three axes, scale uniformly, validate before opening and export matching GLB and project files.|Rotation groupée sur trois axes, échelle uniforme, validation à l’ouverture et export cohérent du GLB et du projet.|Gruppendrehung um drei Achsen, einheitlicher Maßstab, Prüfung vor dem Öffnen und konsistenter GLB- und Projektexport.|그룹 3축 회전, 균일한 배율, 열기 전 검사, GLB와 프로젝트의 일관된 내보내기를 지원합니다.',
 skin:'Экспорт собранной модели, защита истории и масок, точная заливка деталей и сравнение материалов.|Export assembled models, preserve history and masks, fill UV islands and compare materials.|Export du modèle assemblé, historique et masques préservés, remplissage des îlots UV et comparaison des matériaux.|Zusammengebaute Modelle exportieren, Verlauf und Masken schützen, UV-Inseln füllen und Materialien vergleichen.|조립된 모델 내보내기, 기록 및 마스크 보호, UV 아일랜드 채우기, 재질 비교를 지원합니다.',
 missing:'Ожидает HTML|Waiting for HTML|En attente du HTML|HTML fehlt|HTML 대기 중',
 matched:'Совпадение SHA-256|SHA-256 match|SHA-256 identique|SHA-256 stimmt überein|SHA-256 일치',
 download:'Скачать|Save|Télécharger|Speichern|저장',
 idle:'Файлы не выбраны|No files selected|Aucun fichier sélectionné|Keine Dateien ausgewählt|파일을 선택하세요',
 busy:'Подготовка…|Preparing…|Préparation…|Vorbereitung…|준비 중…',
 ready:'Готово к сборке|Ready to build|Prêt à créer|Bereit|준비 완료',
 mismatch:'Не найдена поддерживаемая версия. Изменений нет.|No supported build found. No changes made.|Aucune version compatible. Aucun changement.|Keine unterstützte Version gefunden. Keine Änderungen.|지원되는 버전이 없습니다. 변경되지 않았습니다.',
 fail:'Не удалось подготовить копию. Проверьте исходный ZIP и откройте страницу в актуальном Chrome или Edge.|Could not prepare a copy. Check the ZIP and use an up-to-date Chrome or Edge.|Création impossible. Vérifiez le ZIP et utilisez Chrome ou Edge à jour.|Erstellen fehlgeschlagen. ZIP prüfen und aktuelles Chrome oder Edge verwenden.|사본을 만들 수 없습니다. ZIP을 확인하고 Chrome 또는 Edge를 업데이트하세요.'
};
const $=id=>document.getElementById(id),lang=()=>$('language').selectedIndex;
const local=id=>ui[id].split('|')[lang()];
const inputData=new Map();
let working=false,status='idle',library=null;
const chars=new TextEncoder();
function label(el,k,text,cls=''){
  const e=document.createElement(k);e.className=cls;e.textContent=text;el.append(e);return e;
}
function render(){
  document.documentElement.lang=['ru','en','fr','de','ko'][lang()];
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=local(e.dataset.i));
  for(const key of ['pick','clear','language','both'])$(key).disabled=working;
  $('both').hidden=inputData.size!==2;
  $('status').className=['fail','mismatch'].includes(status)?'warn':'';
  $('status').textContent=working?local('busy'):local(status)+(status==='ready'?' · '+inputData.size+' / 2':'');
  $('grid').replaceChildren();
  for(const [k,entry] of Object.entries(origins)){
    const found=inputData.has(k);
    const card=label($('grid'),'article','',found?'ready':'');
    const row=label(card,'div','','top');
    label(row,'span',local(found?'matched':'missing'),'tag');
    const code=label(row,'span',entry.hash.slice(0,12)+'…','finger');code.title=entry.hash;
    label(card,'h2',entry.title);label(card,'p',local(k));
    const save=label(card,'button',local('download')+' '+entry.file);
    save.disabled=working||!found;save.id='get-'+k;save.onclick=()=>build([k]);
  }
}
async function consider(bytes){
  const hash=await digest(bytes);
  for(const [k,v] of Object.entries(origins))if(bytes.length===v.bytes&&hash===v.hash)inputData.set(k,bytes);
}
async function ingest(files){
  if(working||!files.length)return;
  working=true;render();
  const allowed=size=>Object.values(origins).some(e=>e.bytes===size);
  try{
    let matched=false;
    for(const f of files.slice(0,12)){
      if(/\.zip$/i.test(f.name)){
        const pages=[];
        await Archive.zip(f,item=>{
          if(/\.html?$/i.test(item.name)&&allowed(item.size)&&Archive.safe(item.name)&&pages.length<32)pages.push(item);
        });
        for(const item of pages){
          const data=await Archive.readZip(f,item,300000);
          await consider(data);
          if([...inputData.values()].includes(data))matched=true;
        }
      }else if(allowed(f.size)&&/\.html?$/i.test(f.name)){
        const data=new Uint8Array(await f.arrayBuffer());await consider(data);
        if([...inputData.values()].includes(data))matched=true;
      }
    }
    status=matched?'ready':'mismatch';
  }catch{status='fail';}
  finally{working=false;render();}
}
function zip(entries){
  const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
  let off=0;const dir=[],body=[];
  for(const [name,bytes] of entries){
    const n=chars.encode(name),h=[20,0,0,0,0,0,0,0,33,0,...u32(Archive.crc(bytes)),...u32(bytes.length),...u32(bytes.length),...u16(n.length),0,0];
    const header=Uint8Array.of(80,75,3,4,...h,...n);body.push(header,bytes);
    dir.push(80,75,1,2,20,0,...h,...new Array(10).fill(0),...u32(off),...n);
    off+=header.length+bytes.length;
  }
  return new Blob([...body,new Uint8Array(dir),Uint8Array.of(80,75,5,6,0,0,0,0,...u16(entries.length),...u16(entries.length),...u32(dir.length),...u32(off),0,0)],{type:'application/zip'});
}
async function deps(){
  if(library)return library;
  const pack=$('engine');
  const encoded=atob(pack.textContent.trim());
  const bytes=Uint8Array.from(encoded,ch=>ch.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const decoded=new Uint8Array(await new Response(stream).arrayBuffer());
  if(await digest(decoded)!==pack.dataset.hash)throw Error('Dependency mismatch');
  library=new TextDecoder().decode(decoded);return library;
}
async function build(keys){
  if(working)return;
  working=true;render();
  try{
    const entries=[],lib=await deps();
    for(const k of keys){
      const page=await makePage(k,inputData.get(k),lang(),lib,$('archive').textContent);
      entries.push([origins[k].file,chars.encode(page)]);
    }
    const all=keys.length>1;
    const artifact=all?zip(entries):new Blob([entries[0][1]],{type:'text/html;charset=utf-8'});
    const a=document.createElement('a');a.download=all?'Revival-Local-03.zip':entries[0][0];
    a.href=URL.createObjectURL(artifact);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),45000);
    status='ready';
  }catch(e){status='fail';console.error(e.message);}
  finally{working=false;render();}
}
$('language').onchange=render;
$('clear').onclick=()=>{inputData.clear();status='idle';render();};
$('pick').onchange=e=>{const list=Array.from(e.target.files);e.target.value='';ingest(list);};
$('both').onclick=()=>build(['skin','map']);
for(const event of ['dragover','drop'])window.addEventListener(event,e=>e.preventDefault());
$('target').ondragover=()=>$('target').classList.add('over');
$('target').ondragleave=()=>$('target').classList.remove('over');
$('target').ondrop=e=>{$('target').classList.remove('over');ingest(Array.from(e.dataTransfer.files));};
render();
