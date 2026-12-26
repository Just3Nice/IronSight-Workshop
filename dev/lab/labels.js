// Translate explicit control IDs and known option labels only. No walk over
// arbitrary text: project names, layer names and stored keys must stay intact.
function editorLabels(kind,language){
  const strings=`mFile|Файл|File|Fichier|Datei|파일
mEdit|Правка|Edit|Édition|Bearbeiten|편집
mView|Вид|View|Affichage|Ansicht|보기
mHelp|Справка|Help|Aide|Hilfe|도움말
tutBtn|Обучение|Tutorial|Tutoriel|Einführung|튜토리얼
pickgun|Выбрать оружие|Choose a weapon|Choisir une arme|Waffe wählen|무기 선택
importer|Импорт модели…|Import model…|Importer un modèle…|Modell importieren…|모델 가져오기…
open|Открыть проект…|Open project…|Ouvrir un projet…|Projekt öffnen…|프로젝트 열기…
save|Сохранить проект|Save project|Enregistrer le projet|Projekt speichern|프로젝트 저장
export|Модель и текстуры в ZIP|Export model and textures|Exporter le modèle et les textures|Modell und Texturen exportieren|모델 및 텍스처 내보내기
exportobj|Экспорт модели в OBJ|Export as OBJ|Exporter au format OBJ|Als OBJ exportieren|OBJ로 내보내기
sendin|Файл для голосования…|Prepare voting file…|Préparer un fichier pour le vote…|Datei zur Abstimmung vorbereiten…|투표용 파일 만들기…
testgame|Создать .irtest|Create .irtest file|Créer un fichier .irtest|.irtest-Datei erstellen|.irtest 파일 만들기
shot|Сохранить снимок|Save screenshot|Enregistrer une capture|Bildschirmfoto speichern|스크린샷 저장
undo|Отменить|Undo|Annuler|Rückgängig|실행 취소
redo|Повторить|Redo|Rétablir|Wiederholen|다시 실행
duplayer|Дублировать слой|Duplicate layer|Dupliquer le calque|Ebene duplizieren|레이어 복제
dellayer|Удалить слой|Delete layer|Supprimer le calque|Ebene löschen|레이어 삭제
clearpaint|Очистить слой краски|Clear paint layer|Effacer le calque de peinture|Malebene leeren|페인트 레이어 비우기
copyskin|Скопировать слои детали|Copy layers from part|Copier les calques de la pièce|Ebenen des Teils kopieren|부품의 레이어 복사
pasteskin|Вставить слои на деталь|Paste layers on part|Coller les calques sur la pièce|Ebenen auf Teil einfügen|부품에 레이어 붙여넣기
lay3d|Только 3D|3D only|3D uniquement|Nur 3D|3D만 보기
laysplit|Модель и развёртка|Model and texture|Modèle et texture|Modell und Textur|모델과 텍스처
lay2d|Только развёртка|Texture only|Texture uniquement|Nur Textur|텍스처만 보기
home|Сбросить камеру|Reset camera|Réinitialiser la caméra|Kamera zurücksetzen|카메라 초기화
spin|Вращать модель|Spin model|Faire tourner le modèle|Modell drehen|모델 자동 회전
animplay|Запустить анимацию|Play animations|Lire les animations|Animationen abspielen|애니메이션 재생
wire|Каркас|Wireframe|Fil de fer|Drahtgitter|와이어프레임
checker|Тестовая сетка UV|UV checker|Damier UV|UV-Prüfmuster|UV 체크 패턴
uvlines|Контуры развёртки|UV outlines|Contours UV|UV-Konturen|UV 윤곽선
showmask|Область камуфляжа|Camo area|Zone de camouflage|Tarnbereich|위장 영역
tips|Подсказки для начинающих|Beginner tips|Conseils pour débuter|Einsteigertipps|초보자 도움말
big|Крупный текст|Larger text|Agrandir le texte|Größere Schrift|큰 글자
hc|Высокий контраст|High contrast|Contraste élevé|Hoher Kontrast|고대비
tour|Начать обучение|Start tutorial|Lancer le tutoriel|Einführung starten|튜토리얼 시작
mtour|Урок моделирования|Model tutorial|Tutoriel de modélisation|Modellierung lernen|모델링 튜토리얼
mhelp|Клавиши моделирования|Model shortcuts|Raccourcis de modélisation|Modellierkürzel|모델링 단축키
help|Управление и сочетания клавиш|Controls and shortcuts|Commandes et raccourcis|Steuerung und Tastenkürzel|조작법과 단축키
howgame|Как открыть в игре|How to use in game|Utiliser dans le jeu|Im Spiel verwenden|게임에서 사용하기
howanim|Анимация скина|Skin animation|Animation du skin|Skin-Animation|스킨 애니메이션
howblender|Импорт из Blender|Import from Blender|Importer depuis Blender|Aus Blender importieren|Blender에서 가져오기
howpro|После Substance и Photoshop|From Substance and Photoshop|Utilisateurs de Substance et Photoshop|Umstieg von Substance und Photoshop|Substance 및 Photoshop 사용자 안내
request|Предложить улучшение|Suggest a feature|Proposer une fonctionnalité|Funktion vorschlagen|기능 제안
whatsnew|Что нового|What's new|Nouveautés|Neuerungen|새로운 기능
welcome|Экран приветствия|Welcome screen|Écran d’accueil|Willkommensseite|시작 화면
new|Новая карта…|New map…|Nouvelle carte…|Neue Karte…|새 맵…
rename|Переименовать карту…|Rename map…|Renommer la carte…|Karte umbenennen…|맵 이름 변경…
exportglb|Экспорт карты в ZIP|Export map ZIP|Exporter la carte en ZIP|Karte als ZIP exportieren|맵을 ZIP으로 내보내기
gameMap|Проверка через лаунчер|Test via launcher|Tester via le lanceur|Im Launcher testen|런처에서 테스트
copy|Копировать|Copy|Copier|Kopieren|복사
paste|Вставить|Paste|Coller|Einfügen|붙여넣기
dup|Дублировать|Duplicate|Dupliquer|Duplizieren|복제
del|Удалить|Delete|Supprimer|Löschen|삭제
group|Сгруппировать|Group selection|Grouper la sélection|Auswahl gruppieren|그룹으로 묶기
ungroup|Разгруппировать|Ungroup|Dissocier|Gruppierung aufheben|그룹 해제
piece|Сохранить как заготовку…|Save as piece…|Créer un assemblage…|Als Bauteil speichern…|부품으로 저장…
selall|Выбрать всё|Select all|Tout sélectionner|Alles auswählen|모두 선택
drop|Опустить на пол|Drop to floor|Poser au sol|Auf Boden setzen|바닥에 놓기
vp|Вид в 3D|3D view|Vue 3D|3D-Ansicht|3D 보기
vt|Сверху|Top|Dessus|Oben|위
vf|Спереди|Front|Face|Vorne|앞
vs|Сбоку|Side|Côté|Seite|옆
vl|Слева|Left|Gauche|Links|왼쪽
vr|Справа|Right|Droite|Rechts|오른쪽
focus|Показать выделенное|Focus selection|Cadrer la sélection|Auswahl fokussieren|선택 항목에 초점 맞추기
grid|Сетка|Show grid|Afficher la grille|Raster anzeigen|그리드 표시
player|Игрок для масштаба|Player for scale|Joueur à l’échelle|Spieler als Maßstab|크기 비교용 플레이어
tSave|Сохранить|Save|Enregistrer|Speichern|저장
tImport|Импорт|Import|Importer|Importieren|가져오기
tExport|Экспорт|Export|Exporter|Exportieren|내보내기
tSel|Выбор|Select|Sélection|Auswählen|선택
tMove|Перенос|Move|Déplacer|Verschieben|이동
tRot|Поворот|Rotate|Tourner|Drehen|회전
tScale|Масштаб|Scale|Échelle|Skalieren|크기 조절
tMeasure|Измерить|Measure|Mesurer|Messen|측정
tSpace|Локальные оси|Local axes|Axes locaux|Lokale Achsen|로컬 축
tChecks|Проверить карту|Map checks|Vérifier la carte|Karte prüfen|맵 검사
snapOn|Привязка|Snap|Aimantation|Einrasten|스냅
placeH|Размещение|Place|Placer|Platzieren|배치
cbH|Модели|Model library|Modèles|Modellbibliothek|모델 라이브러리
outliner|Объекты|Outliner|Objets|Objektliste|아웃라이너
details|Свойства|Details|Propriétés|Eigenschaften|속성
mPaint|Роспись|Paint mode|Peinture|Bemalen|페인트 모드
mModel|Модель|Model|Modèle|Modell|모델
tOrbit|Обзор|Orbit|Orbiter|Umkreisen|둘러보기
tPaint|Кисть|Brush|Pinceau|Pinsel|브러시
tErase|Ластик|Erase|Gomme|Radierer|지우개
tSticker|Наклейка|Sticker|Autocollant|Aufkleber|스티커
tFill|Залить деталь|Fill piece|Remplir la pièce|Teil füllen|부품 채우기
tPick|Пипетка|Pick colour|Pipette|Pipette|스포이트
moObj|Объект|Object|Objet|Objekt|오브젝트
moEdit|Правка|Edit mode|Édition|Bearbeiten|편집 모드
msV|Вершины|Vertices|Sommets|Punkte|정점
msE|Рёбра|Edges|Arêtes|Kanten|모서리
msF|Грани|Faces|Faces|Flächen|면
mXray|Сквозь модель|X-ray|Rayons X|Röntgen|엑스레이
mAddBtn|Добавить|Add|Ajouter|Hinzufügen|추가
lightMore|Свет…|Light…|Lumière…|Licht…|조명…
cmpBtn|До и после|Before / after|Avant / après|Vorher / nachher|적용 전후
libH|Оружие|Weapon library|Armes|Waffen|무기
slotsH|Детали|Parts|Pièces|Teile|부품
ltGuns|Оружие|Guns|Armes|Waffen|무기
ltAlt|Варианты|Variants|Variantes|Varianten|변형
ltAtt|Обвесы|Attachments|Accessoires|Zubehör|부착물
lReset|Сбросить|Reset|Réinitialiser|Zurücksetzen|초기화
lShot|Студийное фото|Studio picture|Photo studio|Studiofoto|스튜디오 사진
tipOff|Скрыть|Hide tips|Masquer|Ausblenden|숨기기
uvFit|Вписать|Fit|Ajuster|Einpassen|화면에 맞추기
addBtn|Добавить слой|Add layer|Nouveau calque|Neue Ebene|레이어 추가
layers|Слои|Layers|Calques|Ebenen|레이어
settings|Настройки|Settings|Réglages|Einstellungen|설정
impPick|Выбрать файл|Choose a file|Choisir un fichier|Datei auswählen|파일 선택
impAdd|В мои модели|Add to my models|Ajouter à mes modèles|Zu meinen Modellen|내 모델에 추가
impT|Импорт 3D-модели|Import 3D model|Importer un modèle 3D|3D-Modell importieren|3D 모델 가져오기
bColor|Цвет|Colour|Couleur|Farbe|색상
bSize|Размер|Size|Taille|Größe|크기
bFlow|Интенсивность|Strength|Intensité|Stärke|강도
bHard|Жёсткость|Hardness|Dureté|Härte|경도
bMirror|Симметрия|Mirror|Symétrie|Spiegeln|대칭
bPen|Нажим пера|Pen pressure|Pression du stylet|Stiftdruck|펜 압력
explode|Разборка|Explode|Éclaté|Explosionsansicht|분해도
light|Свет|Light|Éclairage|Licht|조명
libq|Поиск по названию|Search by name|Rechercher par nom|Nach Namen suchen|이름으로 검색
cbq|Поиск моделей|Search models|Chercher un modèle|Modelle suchen|모델 검색
ofq|Найти на карте|Find in map|Chercher sur la carte|Auf Karte suchen|맵에서 찾기
wNew|Пройти обучение|Start tutorial|Suivre le tutoriel|Einführung starten|튜토리얼 시작
wPro|Начать работу|Open editor|Ouvrir l’éditeur|Editor öffnen|편집기 열기
learn|Короткий урок с подсказками на английском|A short guided tutorial in English|Tutoriel rapide en anglais|Kurze Anleitung auf Englisch|영어로 제공되는 간단한 튜토리얼
skip|Сразу перейти к редактированию|Go straight to editing|Passer directement à l’édition|Direkt mit der Bearbeitung beginnen|바로 편집 시작
tipsHint|Включить подсказки можно в меню «Вид». Справка доступна на английском.|Use View to turn on tips. Help is in English.|Activez les conseils dans Affichage. L’aide est en anglais.|Tipps im Menü „Ansicht“ aktivieren. Die Hilfe ist auf Englisch.|보기 메뉴에서 도움말 표시를 켤 수 있습니다. 도움말은 영어로 제공됩니다.
introSkin|Выберите оружие из каталога или импортируйте свою модель. Слои и маски можно сохранить в проекте .skin.json.|Choose a weapon or import a model. Save layers and masks in a .skin.json project.|Choisissez une arme ou importez un modèle. Enregistrez les calques et les masques au format .skin.json.|Waffe wählen oder Modell importieren. Ebenen und Masken als .skin.json speichern.|무기를 선택하거나 모델을 가져오세요. 레이어와 마스크는 .skin.json 프로젝트에 저장할 수 있습니다.
introMap|Соберите карту из блоков и моделей. Сохраните проект в .map.json или экспортируйте сцену в GLB.|Build a map with blocks and models. Save a .map.json project or export the scene to GLB.|Construisez une carte avec des blocs et des modèles. Enregistrez le projet en .map.json ou exportez la scène en GLB.|Karte aus Blöcken und Modellen bauen. Als .map.json speichern oder Szene als GLB exportieren.|블록과 모델로 맵을 만드세요. 프로젝트는 .map.json으로 저장하고 장면은 GLB로 내보낼 수 있습니다.
perPart|У каждой своя текстура|Each has its own texture|Une texture par pièce|Je eine Textur|부품별 텍스처
openLib|Нажмите «Ресурсы», чтобы подключить каталог. Также можно импортировать свою модель.|Use Assets to connect a catalogue or import a model.|Ouvrez Ressources pour charger un catalogue, ou importez un modèle.|Über Ressourcen einen Katalog laden oder ein eigenes Modell importieren.|리소스에서 카탈로그를 연결하거나 직접 만든 모델을 가져오세요.
name|Название|Name|Nom|Name|이름
rough|Шероховатость|Roughness|Rugosité|Rauheit|거칠기
metal|Металл|Metal|Métal|Metall|금속
detail|Рельеф|Surface detail|Relief|Oberflächendetails|표면 디테일
texture|Разрешение|Texture size|Résolution|Texturgröße|텍스처 크기
matte|Матовый|Matte|Mat|Matt|무광
satin|Сатин|Satin|Satiné|Seidenmatt|새틴
gloss|Глянец|Gloss|Brillant|Glanz|유광
chrome|Хром|Chrome|Chrome|Chrom|크롬
gold|Золото|Gold|Or|Gold|금
finish|Покрытие|Finish|Finition|Oberfläche|마감
opacity|Непрозрачность|Opacity|Opacité|Deckkraft|불투명도
blend|Наложение|Blend|Fusion|Mischmodus|혼합
area|Область|Where it goes|Zone|Bereich|적용 영역
kill|Эффект убийства|Kill effect|Effet d’élimination|Abschusseffekt|처치 효과
inspect|Осмотр|Inspect|Inspection|Inspektion|살펴보기
effects|Эффекты в игре|In-game effects|Effets en jeu|Effekte im Spiel|게임 내 효과
useMask|Включить маску|Use the mask|Activer le masque|Maske aktivieren|마스크 사용
animation|Анимация|Animation|Animation|Animation|애니메이션
motion|Движение|Motion|Mouvement|Bewegung|움직임
speed|Скорость|Speed|Vitesse|Tempo|속도
amount|Уровень|Amount|Intensité|Stärke|양
direction|Направление|Direction|Direction|Richtung|방향
turn|Поворот|Turn|Rotation|Drehung|회전
angle|Угол|Angle|Angle|Winkel|각도
across|По горизонтали|Across|Horizontal|Horizontal|가로
down|По вертикали|Down|Vertical|Vertikal|세로
slideX|Сдвиг по X|Slide across|Décalage en X|X-Versatz|가로 이동
slideY|Сдвиг по Y|Slide down|Décalage en Y|Y-Versatz|세로 이동
from|Начало|From|Début|Von|시작
to|Конец|To|Fin|Bis|끝
tint|Оттенок|Tint colour|Teinte|Farbton|색조
tone|Сила тонировки|Tint amount|Intensité de la teinte|Tönungsstärke|색조 강도
bright|Яркость|Brightness|Luminosité|Helligkeit|밝기
base|Основа|Base|Base|Basis|기본
fill|Заливка|Fill|Remplissage|Füllung|채우기
camo|Камуфляж|Camo|Camouflage|Tarnung|위장
image|Изображение|Image|Image|Bild|이미지
gradient|Градиент|Gradient|Dégradé|Farbverlauf|그라디언트
paint|Краска|Paint|Peinture|Farbe|페인트
wear|Потёртости|Edge wear|Usure des arêtes|Kantenabrieb|모서리 마모
grime|Загрязнения|Grime|Salissures|Schmutz|오염
pos|Положение (см)|Position (cm)|Position (cm)|Position (cm)|위치 (cm)
rot|Поворот (градусы)|Turn (degrees)|Rotation (degrés)|Drehung (Grad)|회전 (도)
size|Размер (см)|Size (cm)|Dimensions (cm)|Größe (cm)|크기 (cm)
blocks|Блоки|Building blocks|Blocs|Bausteine|블록
points|Игровые объекты|Game points|Entités|Spielelemente|게임 요소
models|Модели игры|Game models|Modèles du jeu|Spielmodelle|게임 모델
pieces|Мои заготовки|My pieces|Mes assemblages|Meine Bauteile|내 부품
box|Блок|Block|Bloc|Block|블록
wall|Стена|Wall|Mur|Wand|벽
floor|Пол|Floor|Sol|Boden|바닥
ramp|Пандус|Ramp|Rampe|Rampe|경사로
stairs|Лестница|Stairs|Escalier|Treppe|계단
cyl|Колонна|Pillar|Pilier|Säule|기둥
door|Проём|Doorway|Ouverture|Türöffnung|출입구
cover|Укрытие|Low cover|Abri bas|Deckung|낮은 엄폐물
spawn_naf|Старт NAF|NAF spawn|Départ NAF|NAF-Start|NAF 시작
spawn_eden|Старт EDEN|EDEN spawn|Départ EDEN|EDEN-Start|EDEN 시작
site_a|Точка A|Bomb site A|Site A|Bombenplatz A|폭탄 지점 A
site_b|Точка B|Bomb site B|Site B|Bombenplatz B|폭탄 지점 B
flag_naf|Флаг NAF|NAF flag|Drapeau NAF|NAF-Flagge|NAF 깃발
flag_eden|Флаг EDEN|EDEN flag|Drapeau EDEN|EDEN-Flagge|EDEN 깃발
point|Точка захвата|Capture point|Point de capture|Kontrollpunkt|점령 지점
supply|Снабжение|Supply box|Ravitaillement|Nachschub|보급 상자
oob|За картой|Out of bounds|Hors limites|Sperrzone|맵 경계 밖
searchlib|Найти модель|Search the library|Chercher un modèle|Modell suchen|모델 검색
mapInstruction|Подключите папку в разделе «Ресурсы». Перетащите модель из каталога на карту.|Connect a folder in Assets. Drag a model from the library onto the map.|Connectez un dossier via Ressources, puis faites glisser un modèle sur la carte.|Unter Ressourcen einen Ordner wählen. Dann ein Modell aus der Bibliothek auf die Karte ziehen.|리소스에서 폴더를 연결한 후 라이브러리의 모델을 맵으로 드래그하세요.
emptySelection|Выберите объект в 3D или в списке, чтобы изменить его свойства.|Select an object in 3D or in the list to edit its properties.|Sélectionnez un objet dans la vue 3D ou la liste pour modifier ses propriétés.|Ein Objekt in der 3D-Ansicht oder Liste wählen, um es zu bearbeiten.|3D 화면이나 목록에서 오브젝트를 선택해 속성을 편집하세요.
baseName|Исходная текстура|Original texture|Texture d’origine|Originaltextur|원본 텍스처
layerUp|Поднять слой|Move layer up|Monter le calque|Ebene nach oben|레이어 위로 이동
layerDown|Опустить слой|Move layer down|Descendre le calque|Ebene nach unten|레이어 아래로 이동
pickFirst|Сначала выберите модель|Select a model first|Choisissez un modèle|Zuerst ein Modell auswählen|먼저 모델을 선택하세요
layerProps|Выберите слой для настройки|Select a layer to edit|Choisissez un calque à modifier|Ebene zum Bearbeiten auswählen|편집할 레이어를 선택하세요`;
  const menu=new Map(),labels=new Map();
  for(const line of strings.split('\n')){
    const [key,...versions]=line.split('|');
    labels.set(key,versions[language]);menu.set(versions[1],versions[language]);
  }
  function word(text){return labels.get(text)??menu.get(text)??text;}
  function printed(text){return menu.get(text)??text;}
  function apply(){
    let count=0;
    const get=id=>document.getElementById(id);
    const change=(node,key)=>{
      if(!node||!labels.has(key))return false;
      const label=word(key),target=node.querySelector(':scope > .tl, :scope > .lbl')||node;
      const text=Array.from(target.childNodes).find(n=>n.nodeType===3&&n.data.trim());
      if(!text)return false;
      text.data=text.data.replace(text.data.trim(),()=>label);count++;
      if(node.matches('button')){
        node.setAttribute('aria-label',label);
        if(node.dataset.tip&&language!==1)node.dataset.tip=label;
      }
      return true;
    };
    for(const b of document.querySelectorAll('#menu [data-cmd]')){
      const key=kind==='map'&&b.dataset.cmd==='testgame'?'gameMap':b.dataset.cmd;
      change(b,key);
    }
    for(const id of ('mFile mEdit mView mHelp tutBtn mPaint mModel tOrbit tPaint tErase tSticker tFill tPick moObj moEdit msV msE msF mXray mAddBtn lightMore cmpBtn tImport tSave tExport ltGuns ltAlt ltAtt lReset lShot tipOff uvFit addBtn libH slotsH impPick impAdd impT tSel tMove tRot tScale tMeasure tSpace tChecks cbH placeH').split(' '))change(get(id),id);
    const ids={tUndo:'undo',tRedo:'redo',mgSel:'tSel',mgMove:'tMove',mgRot:'tRot',mgScale:'tScale',tTest:'gameMap',tLeft:kind==='map'?'placeH':'ltGuns',tRight:kind==='map'?'outliner':'layers',cbImp:'tImport'};
    for(const [id,key] of Object.entries(ids))change(get(id),key);
    for(const id of ['bColor','bSize','bFlow','bHard','bMirror','bPen','explode','light','snapOn']){
      const control=get(id);
      if(!control)continue;
      const owner=control.closest('label');
      if(change(owner,id)){
        control.setAttribute('aria-label',word(id));
        if(language!==1&&owner.dataset.tip)owner.dataset.tip=word(id);
      }
    }
    for(const b of document.querySelectorAll('button[data-v]'))change(b,'v'+b.dataset.v);
    for(const id of ['libq','cbq','ofq']){
      const e=get(id);if(!e)continue;
      e.placeholder=word(id);e.setAttribute('aria-label',word(id));count++;
    }
    for(const [key,value] of Object.entries({layerup:'layerUp',layerdown:'layerDown',duplayer:'duplayer',dellayer:'dellayer'})){
      for(const b of document.querySelectorAll('#layerbar [data-cmd="'+key+'"]')){
        b.setAttribute('aria-label',word(value));b.dataset.tip=word(value);count++;
      }
    }
    const select=(selector,key)=>change(document.querySelector(selector),key);
    select('#layersbox h2','layers');select('#setH h2','settings');
    select('#slotsH + .sub','perPart');select('#mpanel h2','outliner');
    if(kind==='map'){
      const hs=document.querySelectorAll('#right .ph h2');change(hs[0],'outliner');change(hs[1],'details');
    }
    if(get('wT'))get('wT').textContent=kind==='skin'?'Ironsight Weapon Workshop':'Ironsight Map Maker';
    select('#dWelcome .lead',kind==='map'?'introMap':'introSkin');
    select('#wNew b','wNew');select('#wPro b','wPro');
    select('#wNew span','learn');select('#wPro span','skip');
    select('#dWelcome p.small','tipsHint');
    // Long German and French tab names are allowed to wrap on compact sidebars.
    const style=document.createElement('style');
    style.textContent='#libtabs{display:flex;flex-wrap:wrap;gap:2px;height:auto;overflow:visible}#libtabs button{flex:1 1 auto;min-width:0;white-space:normal;line-height:1.35;padding:4px 3px;overflow-wrap:anywhere}#tool .grp{max-width:100%;flex-wrap:wrap}#tool button{max-width:100%}#menu .list{max-width:95vw}#menu .lbl{white-space:normal}#slots .sub{font-size:10px}.lab-anchor button{display:inline-flex;align-items:center}';
    document.head.append(style);
    document.documentElement.dataset.localized=String(count);
  }
  return {apply,word,printed};
}
