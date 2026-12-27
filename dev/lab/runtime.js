// Runs in the user's separate, generated local HTML. No launcher API needed.
function offlineShell(kind,language,launch){
  'use strict';
  const strings={
    notInVersion:'В этой версии не удастся сохранить поле. Откройте оригинал в родной версии редактора. Поле|This version cannot keep this field. Open the original in its own editor version. Field|Cette version ne peut pas conserver ce champ. Ouvrez l’original dans sa version d’origine. Champ|Diese Version kann das Feld nicht erhalten. Öffnen Sie das Original mit der zugehörigen Editorversion. Feld|이 버전에서는 다음 필드를 보존할 수 없습니다. 원본을 만든 편집기 버전에서 열어 주세요. 필드',
    wrongSlot:'Материалы проекта и модели не совпадают. Проверьте версию модели и порядок материалов.|Project and model materials differ. Check the model version and material order.|Les matériaux du projet et du modèle diffèrent. Vérifiez la version du modèle et l’ordre des matériaux.|Projekt und Modell haben unterschiedliche Materialien. Modellversion und Reihenfolge der Materialien prüfen.|프로젝트와 모델의 재질이 일치하지 않습니다. 모델 버전과 재질 순서를 확인하세요.',
    meshBad:'Проверьте вершины, индексы, UV и группы материалов. Подойдёт статическая треугольная сетка.|Check vertices, indices, UVs and material groups. Use a static triangle mesh.|Vérifiez les sommets, indices, UV et groupes de matériaux. Utilisez un maillage triangulaire statique.|Punkte, Indizes, UVs und Materialgruppen prüfen. Ein statisches Dreiecksnetz verwenden.|꼭짓점, 인덱스, UV 및 재질 그룹을 확인하세요. 정적 삼각형 메시를 사용하세요.',
    dependent:'Модель ссылается на внешние файлы. Экспортируйте GLB со встроенными текстурами.|This model needs external files. Export a GLB with embedded textures.|La géométrie dépend de fichiers externes. Exportez un GLB avec textures intégrées.|Das Modell braucht externe Dateien. Als GLB mit eingebetteten Texturen exportieren.|모델이 외부 파일을 참조합니다. 텍스처를 포함한 GLB로 내보내세요.',
    mtl:'OBJ ссылается на MTL. Цвета и текстуры из него не загрузятся. Открыть только форму с именами материалов?|This OBJ references an MTL. Its colours and textures will be missing. Open geometry and material names only?|Cet OBJ utilise un fichier MTL. Ses couleurs et textures seront absentes. Ouvrir la géométrie et les noms des matériaux uniquement ?|Diese OBJ-Datei verweist auf eine MTL-Datei. Deren Farben und Texturen fehlen. Nur Geometrie und Materialnamen öffnen?|OBJ가 MTL을 참조합니다. MTL의 색상과 텍스처는 불러올 수 없습니다. 형상과 재질 이름만 열까요?',
    modelType:'Выберите GLB, автономный glTF, OBJ или FBX. В Blender используйте экспорт в GLB.|Choose GLB, self-contained glTF, OBJ or FBX. From Blender, export GLB.|Choisissez un GLB, glTF autonome, OBJ ou FBX. Dans Blender, exportez un GLB.|GLB, eigenständiges glTF, OBJ oder FBX wählen. In Blender als GLB exportieren.|GLB, 독립형 glTF, OBJ 또는 FBX를 선택하세요. Blender에서는 GLB로 내보내세요.',
    flatWarning:'В этом формате нет редактируемых слоёв, масок, геометрии и примерки модулей. В файл голосования войдёт только первая текстура. Сохраните проект и сборку отдельно. Продолжить?|Editable layers, masks, geometry and module placements are omitted. Voting uses only the first texture. Save the project and assembly separately. Continue?|Ce format ne conserve ni les calques modifiables, ni les masques, ni la géométrie, ni le montage. Le vote reprend seulement la première texture. Enregistrez le projet et le montage séparément. Continuer ?|Ebenen, Masken, Geometrie und Modulpositionen werden nicht übernommen. Für die Abstimmung wird nur die erste Textur verwendet. Projekt und Montage separat speichern. Fortfahren?|이 형식에는 편집 가능한 레이어, 마스크, 형상 및 모듈 배치 정보가 저장되지 않습니다. 투표에는 첫 번째 텍스처만 사용됩니다. 프로젝트와 조립 파일을 따로 저장하세요. 계속할까요?',
    mount:'Верхние модули и оптика|Top mounts and sights|Supports supérieurs et optiques|Obere Aufsätze und Optiken|상부 장착물 및 조준기',
    sound:'Глушители|Suppressors|Silencieux|Schalldämpfer|소음기',
    lower:'Нижние модули|Underbarrel items|Accessoires inférieurs|Untere Aufsätze|하부 장착물',
    misc:'Другие детали|Other parts|Autres pièces|Weitere Teile|기타 부품',
    charm:'Брелоки|Charms|Porte-bonheur|Anhänger|장식',
    drone:'Дроны|Drones|Drones|Drohnen|드론',
    legacy:'Старый каталог|Legacy catalogue|Ancien catalogue|Früherer Katalog|이전 카탈로그',
    localOnly:'Эта копия подходит для примерки и локального экспорта. У неё нет подтверждённой привязки к игровой модели.|This copy supports fitting and local export. No in-game model link has been verified.|Utilisez cette copie pour les essais et les exports locaux. Le lien au modèle du jeu reste à vérifier.|Diese Kopie eignet sich zur Anprobe und zum lokalen Export. Eine Zuordnung zum Spielmodell ist nicht bestätigt.|이 사본은 장착 미리 보기와 로컬 내보내기에 사용할 수 있습니다. 게임 모델과의 연결은 확인되지 않았습니다.',
    shelf:'Мои проекты|My projects|Mes projets|Meine Projekte|내 프로젝트',
    storeNote:'Копии хранятся в этом браузере. Для переноса на другой ПК или перед очисткой данных сохраните ZIP. Для игровых моделей нужна соответствующая папка ресурсов.|Copies are kept in this browser. Back them up as a ZIP before clearing browser data or moving to another PC. Game models need their matching asset folder.|Les copies restent dans ce navigateur. Enregistrez un ZIP avant d’effacer les données ou de changer de PC. Les modèles du jeu nécessitent le dossier de ressources correspondant.|Kopien liegen in diesem Browser. Vor einem PC-Wechsel oder dem Löschen der Browserdaten als ZIP sichern. Spielmodelle brauchen den passenden Ressourcenordner.|사본은 이 브라우저에 저장됩니다. 브라우저 데이터를 지우거나 PC를 옮기기 전에 ZIP으로 백업하세요. 게임 모델에는 해당 리소스 폴더가 필요합니다.',
    newCopy:'Сохранить копию|Save a copy|Enregistrer une copie|Kopie speichern|사본 저장',
    copyName:'Название копии|Copy name|Nom de la copie|Name der Kopie|사본 이름',
    search:'Найти проект|Find a project|Rechercher un projet|Projekt suchen|프로젝트 검색',
    bring:'Добавить JSON или ZIP|Add JSON or ZIP|Ajouter un JSON ou un ZIP|JSON oder ZIP hinzufügen|JSON 또는 ZIP 추가',
    more:'Показать ещё|Show more|Afficher plus|Mehr anzeigen|더 보기',
    backup:'Выбранные в ZIP|ZIP selected|Exporter la sélection en ZIP|Auswahl als ZIP|선택 항목 ZIP 저장',
    chosen:'Выбрано|Selected|Sélection|Ausgewählt|선택됨',
    remove:'Удалить|Delete|Supprimer|Löschen|삭제',
    restore:'Открыть|Open|Ouvrir|Öffnen|열기',
    getFile:'Скачать|Download|Télécharger|Laden|다운로드',
    reallyDelete:'Удалить эту копию из библиотеки браузера?|Delete this copy from the browser library?|Supprimer cette copie de la bibliothèque locale ?|Diese Kopie aus der Browserbibliothek löschen?|브라우저 보관함에서 이 사본을 삭제할까요?',
    removed:'Копия удалена|Copy removed|Copie supprimée|Kopie gelöscht|사본을 삭제했습니다',
    storeError:'Хранилище браузера недоступно или заполнено. Сохраните проект в файл.|Browser storage unavailable or full. Save the project to a file.|Stockage indisponible ou saturé. Enregistrez le projet dans un fichier.|Browserspeicher nicht verfügbar oder voll. Als Datei speichern.|브라우저 저장 공간이 부족하거나 사용할 수 없습니다. 파일로 저장하세요.',
    emptyShelf:'Здесь появятся сохранённые копии.|Your saved copies will appear here.|Vos copies apparaîtront ici.|Hier erscheinen gespeicherte Kopien.|저장된 사본이 여기에 표시됩니다.',
    nothingFound:'По этому запросу ничего не найдено|No matches|Aucun résultat|Keine Treffer|검색 결과가 없습니다',
    batch:'Выберите до 256 МиБ за один раз|Select up to 256 MiB at a time|Sélectionnez au maximum 256 Mio à la fois|Höchstens 256 MiB auf einmal auswählen|한 번에 최대 256 MiB까지 선택하세요',
    brought:'Добавлено|Added|Ajouts|Hinzugefügt|추가됨',
    skipped:'Пропущено|Skipped|Ignorés|Übersprungen|건너뜀',
    assets:'Ресурсы|Assets|Ressources|Ressourcen|리소스',
    library:'Проверка каталога|Catalogue check|Vérification du catalogue|Katalogprüfung|카탈로그 검사',
    scan:'Проверить модели|Check models|Vérifier les modèles|Modelle prüfen|모델 검사',
    report:'Скачать отчёт|Download report|Télécharger le rapport|Bericht herunterladen|보고서 다운로드',
    done:'Проверка завершена|Check complete|Vérification terminée|Prüfung abgeschlossen|검사 완료',
    stopped:'Проверка остановлена|Check stopped|Vérification arrêtée|Prüfung gestoppt|검사 중지됨',
    entries:'Моделей|Models|Modèles|Modelle|모델 수',
    issues:'Ошибок|Errors|Erreurs|Fehler|오류',
    triangles:'Треугольников|Triangles|Triangles|Dreiecke|삼각형 수',
    repeated:'Отсутствует или повторяется ID|Missing or duplicate ID|Identifiant manquant ou en double|ID fehlt oder ist doppelt|ID가 없거나 중복되었습니다',
    stop:'Остановить|Stop|Arrêter|Anhalten|중지',
    exit:'Закрыть|Close|Fermer|Schließen|닫기',
    noLib:'Каталог не подключён|No catalogue loaded|Aucun catalogue chargé|Kein Katalog geladen|카탈로그가 연결되지 않았습니다',
    inspectSkin:'Каждая модель откроется отдельно для проверки геометрии и текстур. Текущий скин останется на месте. В отчёте будут только числа и категории.|This opens each model separately to check geometry and textures. Your current skin stays open. The report contains only counts and categories.|Chaque modèle sera chargé séparément pour vérifier sa géométrie et ses textures. Votre skin actuel reste ouvert. Le rapport ne contient que des nombres et des catégories.|Jedes Modell wird einzeln geladen, um Geometrie und Texturen zu prüfen. Der aktuelle Skin bleibt geöffnet. Der Bericht enthält nur Zahlen und Kategorien.|각 모델을 별도로 열어 형상과 텍스처를 검사합니다. 현재 스킨은 그대로 유지됩니다. 보고서에는 숫자와 분류만 포함됩니다.',
    inspectMap:'Проверяются пакеты и ссылки на геометрию без добавления моделей на карту. Названия и пути в отчёт не попадут.|Checks model packs and mesh references without placing anything on the map. Names and paths stay out of the report.|Vérifie les fichiers et les références aux maillages sans ajouter de modèles à la carte. Le rapport ne contient ni noms ni chemins.|Prüft Pakete und Geometrieverweise, ohne Objekte zu platzieren. Namen und Pfade werden im Bericht ausgelassen.|맵에 모델을 추가하지 않고 패키지와 메시 참조를 검사합니다. 보고서에는 이름과 경로가 포함되지 않습니다.',
    local:'Локальная копия|Local copy|Copie locale|Lokale Kopie|로컬 사본',
    start:'Открыть без каталога|Open without catalogue|Ouvrir sans catalogue|Ohne Katalog öffnen|카탈로그 없이 열기',
    folder:'Подключить папку редактора|Choose the editor folder|Choisir le dossier de l’éditeur|Editorordner wählen|편집기 폴더 선택',
    map:'Можно начать с блоков или открыть сохранение. Для игровых моделей выберите папку mapmaker с подпапкой models.|Start with blocks or a saved project. For game models, select the mapmaker folder containing models.|Commencez avec des blocs ou un projet. Pour les modèles du jeu, choisissez le dossier mapmaker contenant models.|Mit Blöcken oder einem Projekt starten. Für Spielmodelle den Ordner mapmaker mit dem Unterordner models auswählen.|블록이나 저장된 프로젝트로 시작하세요. 게임 모델을 사용하려면 models가 있는 mapmaker 폴더를 선택하세요.',
    skin:'Можно импортировать собственный GLB. Для каталога игры выберите папку workshop с подпапкой data.|Import your own GLB or select the workshop folder containing data to use the game catalogue.|Importez votre GLB ou choisissez le dossier workshop contenant data pour le catalogue du jeu.|Eine GLB-Datei importieren oder für den Spielkatalog den Ordner workshop mit dem Unterordner data auswählen.|GLB를 직접 가져오거나 게임 카탈로그를 위해 data가 있는 workshop 폴더를 선택하세요.',
    hint:'Работает без сети. Исходные файлы не изменяются. Чтобы сменить папку, сохраните проект и перезагрузите страницу.|Offline. Source files stay unchanged. To change folders, save and reload.|Hors ligne. Les fichiers d’origine sont préservés. Pour changer de dossier, enregistrez et rechargez la page.|Offline. Originale bleiben erhalten. Zum Ordnerwechsel speichern und neu laden.|오프라인으로 작동하며 원본은 그대로 유지됩니다. 폴더를 바꾸려면 저장하고 새로고침하세요.',
    catalog:'В папке должен быть ровно один подходящий каталог|Select a folder with exactly one matching catalogue|Sélectionnez un dossier avec un seul catalogue correspondant|Ordner mit genau einem passenden Katalog wählen|해당 카탈로그가 하나만 있는 폴더를 선택하세요',
    downloaded:'Скачивание запрошено. Проверьте файл в загрузках.|Download requested. Check your downloads.|Téléchargement demandé. Vérifiez vos téléchargements.|Download angefordert. Bitte die Downloads prüfen.|다운로드를 요청했습니다. 다운로드 목록을 확인하세요.',
    failed:'Операция не завершена|Operation incomplete|Opération inachevée|Vorgang nicht abgeschlossen|작업을 완료하지 못했습니다',
    busy:'Дождитесь завершения операции|Wait for the current operation|Attendez la fin de l’opération|Laufenden Vorgang abwarten|현재 작업이 끝날 때까지 기다리세요',
    bad:'Проверьте проект и его ресурсы|Check the project and its assets|Vérifiez le projet et ses ressources|Projekt und Ressourcen überprüfen|프로젝트와 리소스를 확인하세요',
    many:'В ZIP должно быть одно сохранение этого типа. Выберите его в Project Check.|The ZIP must have one project of this type. Select one in Project Check.|Le ZIP doit contenir un seul projet de ce type. Sélectionnez-le dans Project Check.|Das ZIP muss genau ein solches Projekt enthalten. Auswahl in Project Check möglich.|ZIP에 해당 유형의 프로젝트가 하나만 있어야 합니다. Project Check에서 선택하세요.',
    change:'Во время загрузки проект изменился. Откройте файл ещё раз.|The project changed while loading. Open the file again.|Le projet a changé pendant le chargement. Rouvrez le fichier.|Das Projekt wurde beim Laden geändert. Datei erneut öffnen.|불러오는 중 프로젝트가 변경되었습니다. 파일을 다시 여세요.',
    asset:'Модель отсутствует или ещё загружается. Проверьте папку каталога.|Model missing or loading. Check the catalogue folder.|Modèle absent ou en cours de chargement. Vérifiez le dossier du catalogue.|Modell fehlt oder wird geladen. Katalogordner prüfen.|모델이 없거나 로드 중입니다. 카탈로그 폴더를 확인하세요.',
    replaceMap:'Открыть другую карту? Текущую можно вернуть через «Отменить».|Open another map? Use Undo to return to the current one.|Ouvrir une autre carte ? Utilisez Annuler pour revenir à la carte actuelle.|Andere Karte öffnen? Mit Rückgängig kehren Sie zur aktuellen Karte zurück.|다른 맵을 여시겠어요? 실행 취소로 현재 맵에 돌아올 수 있습니다.',
    current:'Есть несохранённые изменения. Открыть другой проект?|Unsaved changes. Open another project?|Modifications non enregistrées. Ouvrir un autre projet ?|Ungespeicherte Änderungen. Anderes Projekt öffnen?|저장하지 않은 변경 사항이 있습니다. 다른 프로젝트를 여시겠습니까?',
    kept:'Сохранено в этом браузере|Saved in this browser|Enregistré dans ce navigateur|In diesem Browser gespeichert|이 브라우저에 저장됨',
    saveFile:'Сохраните проект в файл|Save the project to a file|Enregistrez le projet dans un fichier|Projekt in Datei speichern|프로젝트를 파일에 저장하세요',
    history:'Этот шаг недоступен. История сохранена.|This step is unavailable. The history is intact.|Cette étape est indisponible. L’historique est conservé.|Dieser Schritt ist nicht verfügbar. Der Verlauf bleibt erhalten.|이 단계를 적용할 수 없습니다. 기록은 유지됩니다.',
    large:'Слишком большой объём данных для операции|Too much data for this operation|Trop de données pour cette opération|Zu viele Daten für diesen Vorgang|작업할 데이터가 너무 많습니다',
    missingMask:'У слоя задана область камуфляжа, но в этой модели нет подходящей маски. Проверьте исходный каталог.|A layer requires a camo mask unavailable on this model. Check the source catalogue.|Un calque requiert un masque de camouflage absent de ce modèle. Vérifiez le catalogue d’origine.|Für eine Ebene fehlt die Tarnmaske des Modells. Prüfen Sie den ursprünglichen Katalog.|레이어에 필요한 위장 마스크가 이 모델에 없습니다. 원본 카탈로그를 확인하세요.',
    geometry:'Не удалось получить собранную геометрию. Верните разборку на 0%.|Cannot retrieve assembled geometry. Set Explode to 0%.|Géométrie assemblée indisponible. Réglez la vue éclatée sur 0 %.|Zusammengebaute Geometrie fehlt. Explosionsansicht auf 0 % setzen.|조립된 형상을 찾을 수 없습니다. 분해 보기를 0%로 설정하세요.',
    glb:'Не удалось подготовить GLB. Неполный ZIP не сохранён.|GLB failed. No incomplete ZIP was saved.|Échec GLB. Aucun ZIP incomplet n’a été enregistré.|GLB fehlgeschlagen. Kein unvollständiges ZIP gespeichert.|GLB를 만들 수 없어 불완전한 ZIP은 저장하지 않았습니다.',
    worldMismatch:'В экспортированной сцене обнаружено расхождение. Сохраните проект в JSON.|Exported geometry differs. Save the project as JSON.|Un écart a été détecté dans la scène exportée. Enregistrez le projet en JSON.|Die exportierte Szene weicht ab. Speichern Sie das Projekt als JSON.|내보낸 장면에 차이가 있습니다. 프로젝트를 JSON으로 저장하세요.',
    partialMap:'Часть объектов не удалось измерить. Всё равно сохранить ZIP? Объектов без проверки|Some objects could not be measured. Save the ZIP anyway? Unchecked objects|Certains objets n’ont pas pu être mesurés. Enregistrer le ZIP quand même ? Objets non vérifiés|Einige Objekte konnten nicht vermessen werden. ZIP trotzdem speichern? Ungeprüfte Objekte|일부 오브젝트를 측정할 수 없습니다. 그래도 ZIP을 저장하시겠습니까? 확인하지 못한 오브젝트',
    pin:'Фиксация при изменении размера|Keep fixed while resizing|Ancrage du redimensionnement|Beim Skalieren fixieren|크기 조절 시 고정할 위치',
    low:'Зафиксировать сторону со знаком минус|Keep the negative side fixed|Fixer le côté négatif|Negative Seite fixieren|음의 방향 면 고정',
    mid:'Зафиксировать центр|Keep the centre fixed|Fixer le centre|Mitte fixieren|중심 고정',
    high:'Зафиксировать сторону со знаком плюс|Keep the positive side fixed|Fixer le côté positif|Positive Seite fixieren|양의 방향 면 고정',
    paintMany:'Покрасить блоки|Paint blocks|Peindre les blocs|Blöcke färben|블록 색 변경',
    turn:'Поворот вокруг центра группы|Rotate about the group centre|Tourner autour du centre du groupe|Um den Gruppenmittelpunkt drehen|그룹 중심을 기준으로 회전',
    visible:'Нет видимых объектов для экспорта|No visible objects to export|Aucun objet visible à exporter|Keine sichtbaren Objekte zum Exportieren|내보낼 표시 객체가 없습니다',
    glFailed:'Не удалось запустить 3D. Проверьте поддержку WebGL в браузере.|Cannot start 3D. Check browser WebGL support.|Impossible de démarrer la 3D. Vérifiez WebGL.|3D-Start nicht möglich. WebGL-Unterstützung prüfen.|3D를 시작할 수 없습니다. 브라우저의 WebGL 지원을 확인하세요.'
  };
  const t=k=>(strings[k]||strings.bad).split('|')[language];
  const el=k=>document.getElementById('lab-'+k);
  const originals=new WeakMap();
  const index=new Map(),urls=new Map();
  const indicator=kind==='map'?'models/catalog.json':'data/catalog.json';
  const name=x=>String(x).replace(/^\.?\//,'').toLowerCase();
  function allowed(p){
    if(!p||/[\0-\x1f\\:?*#]|(?:^|\/)\.{1,2}(?:\/|$)/.test(p))return false;
    return kind==='map'?/^models\/(?:catalog\.json$|packs\/|thumbs\/)/.test(p):/^(?:data|guns|camos)\//.test(p);
  }
  function asset(src){
    if(typeof src!=='string')return '';
    if(/^(?:data:image\/|blob:)/i.test(src))return src;
    const key=name(src),f=index.get(key);
    if(!f)return '';
    if(!urls.has(key))urls.set(key,URL.createObjectURL(f));
    return urls.get(key);
  }
  async function read(path){
    const f=index.get(name(path));
    if(typeof f==='function')return f();
    return f?new Response(f,{status:200}):new Response('{}',{status:404});
  }
  async function save(filename,data,notify){
    const blob=data instanceof Blob?data:new Blob([data],{type:'application/octet-stream'});
    if(window.showSaveFilePicker&&navigator.userActivation?.isActive){
      let out;
      try{
        const handle=await window.showSaveFilePicker({suggestedName:filename});
        out=await handle.createWritable();
        await out.write(blob);await out.close();return true;
      } catch(e){
        if(out){try{await out.abort();}catch{}}
        if(e.name==='AbortError')return false;
        if(e.name!=='SecurityError'&&e.name!=='NotAllowedError'){notify(t('failed')+' · '+e.message);return false;}
      }
    }
    const link=document.createElement('a');
    link.download=filename;link.href=URL.createObjectURL(blob);link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    notify(t('downloaded'));
    // The browser does not report completion for fallback downloads.
    return false;
  }
  const need=(ok,k='bad')=>{if(!ok)throw Error(t(k));};
  function unsupported(path){
    throw Error(t('notInVersion')+' · '+String(path).slice(0,110).replace(/[^A-Za-z0-9._*/\[\]-]/g,'?'));
  }
  // Only guard records which are reconstructed field by field in v1.
  // Other properties (e.g. custom map object metadata) round-trip intact.
  function known(object,fields,path=''){
    need(object&&typeof object==='object'&&!Array.isArray(object));
    const keep=fields.split(' ');
    for(const k of Object.keys(object))if(!keep.includes(k))unsupported(path+'/'+k);
  }
  const safeName=s=>(String(s||'project').trim().replace(/[^a-zA-Z0-9_\u00c0-\u024f\u0400-\u04ff\uac00-\ud7af-]+/g,'_').slice(0,90)||'project');
  const text=new TextDecoder('utf-8',{fatal:true});
  async function project(file,kind){
    const cap=kind==='skin'?300*1048576:192*1048576;
    let bytes;
    if(/\.zip$/i.test(file.name)){
      const selected=[];
      await Archive.zip(file,x=>{
        if(x.name.toLowerCase().endsWith('.'+kind+'.json')&&Archive.safe(x.name)&&!/(^|\/)(__MACOSX\/|\._)/i.test(x.name))selected.push(x);
      });
      need(selected.length===1,'many');
      bytes=await Archive.readZip(file,selected[0],cap);
    }else{
      need(file.size>0&&file.size<=cap,'large');
      bytes=await file.arrayBuffer();
    }
    try{const raw=text.decode(bytes),doc=Revival.parseText(raw);if(kind==='skin')originals.set(doc,raw);return doc;}catch{throw Error(t('bad'));}
  }
  function validGlb(buf,embedded=false){
    need(buf instanceof ArrayBuffer&&buf.byteLength>=24,'glb');
    const v=new DataView(buf),u=i=>v.getUint32(i,true);
    need(u(0)===0x46546c67&&u(4)===2&&u(8)===buf.byteLength,'glb');
    let p=12,n=0;
    while(p<buf.byteLength){
      need(p+8<=buf.byteLength&&++n<=4096,'glb');
      const len=u(p),tag=u(p+4);need(len%4===0&&p+8+len<=buf.byteLength,'glb');
      if(n===1){
        need(tag===0x4e4f534a&&len>=4,'glb');
        if(embedded){
          need(len<=16*1048576,'large');
          const g=Revival.parseText(text.decode(new Uint8Array(buf,p+8,len)));
          api.mesh.profile(g,false);
          need(g.asset?.version==='2.0','glb');
          for(const x of [...(g.buffers||[]),...(g.images||[])])if(x.uri!=null)need(/^data:/i.test(x.uri),'glb');
        }
      } else need(tag!==0x4e4f534a,'glb');
      p+=8+len;
    }
    return buf;
  }
  async function glbOf(root){
    let timer;
    try{
      const buf=await Promise.race([new Promise((res,rej)=>new THREE.GLTFExporter().parse(root,res,rej,{binary:true,onlyVisible:true})),
        new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error(t('glb'))),90000);})]);
      return validGlb(buf);
    }catch(e){throw Error(t('glb')+' '+String(e?.message||'').slice(0,160));}
    finally{clearTimeout(timer);}
  }
  let page=null,adapter=null;
  function setup(controller){
    adapter=controller;
    projectShelf({kind,t,save,project,need,safeName},adapter);
    page=catalogueView({t,kind,adapter,save,legacyButton,source:{indicator,connected:()=>index.size>0},connect:()=>el('files').click()});
  }
  function preview(renderer,scene,cam,canvas,ignore){
    const thumb=document.createElement('canvas');thumb.width=256;thumb.height=144;
    const ctx=thumb.getContext('2d');
    if(!(canvas.width&&canvas.height&&ctx))return null;
    const shown=ignore.filter(x=>x?.visible);
    const rect=renderer.getScissor(new THREE.Vector4()).clone(),clip=renderer.getScissorTest();
    const view=renderer.getViewport(new THREE.Vector4()).clone();
    const ratio=Math.min(256/canvas.width,144/canvas.height);
    const w=canvas.width*ratio,h=canvas.height*ratio;
    try{
      for(const x of shown)x.visible=false;
      renderer.setScissorTest(false);renderer.render(scene,cam);
      ctx.fillStyle='#101b28';ctx.fillRect(0,0,256,144);
      ctx.drawImage(canvas,(256-w)/2,(144-h)/2,w,h);
      return thumb.toDataURL('image/jpeg',.84);
    }finally{
      for(const x of shown)x.visible=true;
      renderer.setScissor(rect);renderer.setScissorTest(clip);renderer.setViewport(view);
    }
  }
  const api={t,known,unsupported,original:x=>originals.get(x),locale:()=>language,read,asset,save,project,need,validGlb,glbOf,safeName,setup,preview};
  api.mesh=localMeshIO(THREE,api);
  let started=false;
  function go(){
    if(started)return;
    started=true;
    el('cover').hidden=true;
    const labels=editorLabels(kind,language);
    api.word=labels.word;api.printed=labels.printed;
    try{launch(api);labels.apply();}
    catch(err){
      el('cover').hidden=false;el('why').textContent=t('glFailed')+' '+String(err.message||err).slice(0,200);
      el('actions').hidden=true;throw err;
    }
  }
  function title(){
    document.documentElement.lang=['ru','en','fr','de','ko'][language];
    for(const k of ['folder','start','local','hint'])el(k).textContent=t(k);
    el('note').textContent=t(kind);el('cover').setAttribute('aria-label',t('local'));
    el('why').textContent='';
    if(launcher)launcher.textContent=t('legacy')+' · ZIP / JS';
  }
  let importing=false;
  const legacy=document.createElement('input');
  legacy.type='file';legacy.accept='.zip,.js';legacy.multiple=true;legacy.hidden=true;legacy.id='lab-guns-file';
  document.body.append(legacy);
  function legacyButton(host,id){
    if(kind!=='skin')return;
    const button=document.createElement('button');button.type='button';button.id=id;
    button.textContent=t('legacy')+' · ZIP / JS';button.title='guns.zip + opt90.js + gallery90.js';button.onclick=()=>legacy.click();host.append(button);
    return button;
  }
  const launcher=legacyButton(el('actions'),'lab-guns');
  legacy.onchange=async()=>{
    const files=Array.from(legacy.files);legacy.value='';
    if(!files.length||importing||index.size)return;
    importing=true;
    const progress=message=>started?page?.update(message):el('why').textContent=message;
    el('start').disabled=legacy.disabled=el('files').disabled=launcher.disabled=true;
    try{
      const list=await legacyPacks(files,(n,j)=>progress(t('legacy')+' · '+n+' / '+j),api);
      for(const [path,data] of list)index.set(path,data);
      if(started){await adapter.refresh();page?.update(t('localOnly'));}
      else go();
    }catch{progress(t('catalog')+' · guns.zip / opt90.js / gallery90.js');}
    finally{importing=el('start').disabled=legacy.disabled=el('files').disabled=launcher.disabled=false;}
  };
  const selector=el('locale');
  selector.selectedIndex=language;
  selector.onchange=()=>{language=selector.selectedIndex;title();};
  title();
  el('start').onclick=go;
  el('files').onchange=async e=>{
    if(importing)return;
    const files=Array.from(e.target.files);e.target.value='';
    const full=f=>f.webkitRelativePath.toLowerCase().replaceAll('\\','/');
    const catalogs=files.filter(f=>full(f).endsWith('/'+indicator)&&!/(?:^|\/)(?:profiles?|cache|webview2|accounts?|cookies?|user data|logs?|\.git|node_modules)(?:\/|$)/i.test(full(f)));
    const error=message=>{if(started)page?.update(message);else el('why').textContent=message;};
    if(!files.length)return;
    if(catalogs.length!==1){error(t('catalog')+' · '+indicator);return;}
    try{
      need(catalogs[0].size<=32*1048576,'large');
      const catalog=Revival.parseText(await catalogs[0].text());
      need(Array.isArray(catalog.models)&&catalog.models.length>0&&catalog.models.length<=100000,'catalog');
    }catch(e){error(t('catalog')+' · '+indicator);return;}
    const base=full(catalogs[0]).slice(0,-indicator.length);
    for(const url of urls.values())URL.revokeObjectURL(url);
    urls.clear();index.clear();
    for(const f of files){
      const p=full(f);
      if(!p.startsWith(base))continue;
      const key=p.slice(base.length);
      if(allowed(key))index.set(key,f);
    }
    if(started&&adapter){
      try{await adapter.refresh();page?.update(adapter.count()?'':t('noLib'));}
      catch{error(t('asset'));}
    }else go();
  };
}
