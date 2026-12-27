// Ready-to-use, read-only viewer. It works even when neither pinned HTML is
// available. Never infer server support or trust an existing geometry report.
function launchMapAudit(options){
  'use strict';
  const {trigger,lang,deps}=options;
  const names=new Map([
    'title|Проверка экспорта карты|Check map export|Vérifier l’export de la carte|Kartenexport prüfen|맵 내보내기 검사',
    'local|Выберите ZIP из Map Maker или два файла вместе. Редактор и лаунчер для проверки не нужны.|Choose a Map Maker ZIP or select the two files together. No editor or launcher is required.|Choisissez un ZIP de Map Maker ou les deux fichiers ensemble. Aucun éditeur ni lanceur requis.|Ein ZIP aus Map Maker oder beide Dateien zusammen wählen. Weder Editor noch Launcher werden benötigt.|Map Maker ZIP 또는 파일 두 개를 함께 선택하세요. 편집기나 런처 없이 검사할 수 있습니다.',
    'open|Открыть ZIP или пару файлов|Open ZIP or file pair|Ouvrir un ZIP ou deux fichiers|ZIP oder Dateipaar öffnen|ZIP 또는 파일 쌍 열기',
    'limits|Сверяются мировые координаты, верхние грани по выбранному шаблону и базовые цвета блоков. Для внешних моделей и игровых точек без исходной сетки доступна проверка положения. Текстуры и серверная сборка не проверяются.|Checks world coordinates, top faces for the selected template and base colours of blocks. External models and game markers without source geometry only have placement checks. Textures and server builds are outside this check.|Contrôle des coordonnées mondiales, des faces supérieures du modèle choisi et de la couleur de base des blocs. Sans maillage source, seule la position des modèles externes et des points de jeu est vérifiée. Textures et compilation serveur exclues.|Prüft Weltkoordinaten, Oberseiten der gewählten Vorlage und Grundfarben der Blöcke. Bei externen Modellen und Spielmarken ohne Quellgeometrie wird nur die Position geprüft. Texturen und Server-Builds sind ausgenommen.|월드 좌표, 선택한 템플릿의 윗면 및 블록의 기본 색상을 확인합니다. 원본 메시가 없는 외부 모델과 게임 지점은 배치만 확인합니다. 텍스처와 서버 빌드는 검사 대상에서 제외됩니다.',
    'invalid|Нужны один .map.json v1 и один GLB с геометрией. Проверьте целостность файлов. Ограничения — 64 МиБ JSON и 128 МиБ GLB.|Select one .map.json v1 and one geometry GLB. Check file integrity. Limits are 64 MiB JSON and 128 MiB GLB.|Choisissez un .map.json v1 et un GLB contenant la géométrie. Vérifiez les fichiers. Limites de 64 Mio pour le JSON et 128 Mio pour le GLB.|Eine .map.json v1 und eine GLB-Datei mit Geometrie wählen. Dateien auf Fehler prüfen. Maximal 64 MiB JSON und 128 MiB GLB.|.map.json v1과 형상이 포함된 GLB를 하나씩 선택하세요. 파일 손상을 확인하세요. JSON은 64MiB, GLB는 128MiB까지 지원합니다.',
    'unsupported|Нужен статический GLB с обычными треугольниками. Сжатые, анимированные и составные ресурсы вне этого режима.|Use a static GLB with standard triangles. Compressed meshes, animations and dependent assets are unsupported.|Utilisez un GLB statique avec triangles standard. Maillages compressés, animations et dépendances externes non pris en charge.|Statische GLB-Datei mit normalen Dreiecken wählen. Komprimierte Netze, Animationen und externe Ressourcen werden nicht unterstützt.|일반 삼각형으로 만든 정적 GLB를 사용하세요. 압축 메시, 애니메이션, 외부 리소스는 지원하지 않습니다.',
    'view|Перетаскивание вращает карту. Колесо меняет масштаб.|Drag to orbit. Scroll to zoom.|Faites glisser pour tourner. Utilisez la molette pour zoomer.|Ziehen zum Drehen, Mausrad zum Zoomen.|드래그하여 회전하고 휠로 확대하세요.',
    'noView|Для просмотра нужен WebGL. Замеры доступны ниже.|WebGL is required for the preview. Measurements are available below.|WebGL est requis pour l’aperçu. Consultez les mesures ci-dessous.|Für die Vorschau wird WebGL benötigt. Die Messwerte stehen unten.|미리 보기에 WebGL이 필요합니다. 측정값은 아래에서 확인하세요.',
    'focus|Найти отличие|Locate difference|Localiser l’écart|Abweichung zeigen|차이 위치 보기',
    'reset|Общий вид|Frame all|Vue d’ensemble|Gesamtansicht|전체 보기',
    'edges|Показать рёбра|Show edges|Afficher les arêtes|Kanten zeigen|모서리 표시',
    'empty|Сначала выберите карту или контрольную сцену.|Select a map or reference scene first.|Sélectionnez une carte ou une scène de référence.|Zuerst Karte oder Testszene wählen.|먼저 맵이나 기준 장면을 선택하세요.',
    'size|До 64 МиБ JSON и 128 МиБ GLB|Up to 64 MiB JSON and 128 MiB GLB|64 Mio JSON et 128 Mio GLB max.|Bis 64 MiB JSON und 128 MiB GLB|JSON 64MiB, GLB 128MiB까지',
    'download|Скачать пример|Download sample|Télécharger l’exemple|Beispiel herunterladen|예제 다운로드'
  ].map(s=>{const [k,...v]=s.split('|');return [k,v];}));
  const t=k=>names.get(k)?.[lang()]||word(k);
  let word=mapWords(lang()),state=null,camera=null,busy=false,version=0,report=null;
  const $=s=>document.getElementById('qa-'+s);
  const dialog=$('dialog'),canvas=$('view'),files=$('files'),measure=$('metrics'),alert=$('alert');
  const MiB=1048576,dec=new TextDecoder('utf8',{fatal:true});
  const setText=(node,k)=>{node.textContent=t(k);};
  const style=document.createElement('style');style.textContent=geometryStyle();document.head.append(style);
  function invalidate(){
    camera?.destroy();camera=null;
    if(state)state.metrics.dispose(state.root);
    state=null;report=null;
    $('result').hidden=$('save').hidden=$('example').hidden=true;measure.replaceChildren();
    alert.textContent='';files.value='';
  }
  function update(){
    word=mapWords(lang());
    dialog.querySelectorAll('[data-qa]').forEach(n=>setText(n,n.dataset.qa));
  }
  function save(name,blob){
    const a=document.createElement('a');
    a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function viewer(T,root,problem){
    const renderer=new T.WebGLRenderer({canvas,antialias:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.outputEncoding=T.sRGBEncoding;
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.01,10000);
    scene.background=new T.Color(0x0b1522);
    scene.add(new T.HemisphereLight(0xe1f0ff,0x46556c,.5));
    const key=new T.DirectionalLight(0xfff4da,.67);key.position.set(-4,12,5);
    const back=new T.DirectionalLight(0xa5daff,.24);back.position.set(5,4,-7);scene.add(root,key,back);
    const controls=new T.OrbitControls(cam,canvas);
    const auxiliary=new T.Group(),mats=new Set(),edges=[];
    let marker=null,target=null;
    scene.add(auxiliary);
    const line=new T.LineBasicMaterial({color:0xe6fbff,transparent:true,opacity:.48});
    root.updateMatrixWorld(true);
    let left=130000,large=false;
    root.traverse(o=>{
      if(!o.isMesh)return;
      mats.add(o.material);
      const n=o.geometry.index?.count??o.geometry.attributes.position.count;
      if(left>=n&&n<65000){
        left-=n;
        const edge=new T.LineSegments(new T.EdgesGeometry(o.geometry,32),line);
        edge.matrixAutoUpdate=false;edge.matrix.copy(o.matrixWorld);edges.push(edge);auxiliary.add(edge);
      }else large=true;
    });
    const draw=()=>renderer.render(scene,cam);
    function size(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw();
    }
    function frame(obj){
      const box=new T.Box3().setFromObject(obj);
      if(box.isEmpty())return;
      const span=Math.max(.05,box.getSize(new T.Vector3()).length());
      controls.target.copy(box.getCenter(new T.Vector3()));
      const factor=Math.max(1,1/(cam.aspect||1));
      cam.position.set(.35,1,1.34).normalize().multiplyScalar(1.47*span*factor).add(controls.target);
      cam.near=.0005*span;cam.far=span*1000;cam.updateProjectionMatrix();
      controls.maxDistance=100*span;controls.update();draw();
    }
    $('edges').checked=!large;auxiliary.visible=!large;
    $('edges').onchange=()=>{
      auxiliary.visible=!large&&$('edges').checked;
      if(large)for(const m of mats)m.wireframe=$('edges').checked;
      draw();
    };
    if(problem)root.traverse(o=>{
      if(o.userData.mapId===problem||o.name.endsWith('#'+problem))target??=o;
    });
    $('focus').hidden=!target;
    $('focus').onclick=()=>{
      if(!target)return;
      if(!marker){
        marker=new T.BoxHelper(target,0xffaf5b);
        marker.material.depthTest=false;marker.renderOrder=100;scene.add(marker);
      }
      marker.visible=true;frame(target);
    };
    $('reset').onclick=()=>{if(marker)marker.visible=false;frame(root);};
    controls.addEventListener('change',draw);
    const resize=new ResizeObserver(size);resize.observe(canvas);
    size();frame(root);
    return {destroy(){
      resize.disconnect();controls.dispose();edges.forEach(e=>e.geometry.dispose());line.dispose();
      if(marker){marker.geometry.dispose();marker.material.dispose();}
      $('reset').onclick=$('focus').onclick=$('edges').onchange=null;
      scene.remove(root);renderer.dispose();
    }};
  }
  function display(){
    if(!state)return;
    const {metrics,doc,root,audit,example}=state;
    let top=null;
    report=null;alert.textContent='';$('save').hidden=true;
    try{
      if($('template').value)top=metrics.top(root,$('template').value);
      geometryResults(measure,word,audit,i=>doc.objects[i-1]?.name||'',top);
      report=top?{...audit,top,status:top.ok?audit.status:'failed'}:audit;
      $('save').hidden=false;
    }catch(e){measure.replaceChildren();setText(alert,e.metric||'invalid');}
    $('example').hidden=!example;
  }
  async function inputs(list){
    const rows=[];
    if(list.length===1&&/\.zip$/i.test(list[0].name)){
      const zip=list[0];await Archive.zip(zip,x=>{
        if(/\.(map\.json|glb)$/i.test(x.name))rows.push({name:x.name,read:n=>Archive.readZip(zip,x,n)});
      });
    }else if(list.length===2){
      for(const f of list)rows.push({name:f.name,read:async n=>{
        if(f.size>n)throw Error('size');
        return new Uint8Array(await f.arrayBuffer());
      }});
    }
    const map=rows.filter(x=>/\.map\.json$/i.test(x.name)),glb=rows.filter(x=>/\.glb$/i.test(x.name));
    if(map.length!==1||glb.length!==1)throw Error('pair');
    const doc=Revival.parseText(dec.decode(await map[0].read(64*MiB)));
    mapProfile(doc,()=>{throw Error('map');});
    if(!doc.objects.some(o=>!o.hidden))throw Error('empty');
    return {doc,bytes:await glb[0].read(128*MiB)};
  }
  async function check(list,example=''){
    if(!list.length||busy)return;
    const token=++version;
    busy=true;invalidate();setText(alert,'working');
    $('actions').disabled=true;
    try{
      const {doc,bytes}=await inputs(list);
      if(!window.THREE){
        const source=await deps();
        const lib=document.createElement('script');lib.textContent=source;
        document.head.append(lib);lib.remove();
      }
      if(token!==version)return;
      const metrics=mapMeasure(THREE),reader=mapGlbReader(THREE,Revival.parseText);
      const root=reader.read(bytes);
      let base=null;
      try{
        base=reader.imports(doc);
        const audit=metrics.compare(doc,root,base);
        state={metrics,doc,root,audit,example,blob:example?list[0]:null};
      }catch(e){metrics.dispose(root);throw e;}
      finally{if(base)metrics.dispose(base);}
      $('result').hidden=false;
      display();
      $('stage').hidden=false;setText($('hint'),'view');
      try{camera=viewer(THREE,root,doc.objects[state.audit.errors[0]?.row-1]?.id);}
      catch{$('stage').hidden=true;setText($('hint'),'noView');}
    }catch(e){
      if(token===version)setText(alert,['budget','unsupported'].includes(e.mapCode)?e.mapCode:'invalid');
    }finally{busy=false;$('actions').disabled=false;}
  }
  $('template').onchange=display;
  // Keep the selected demo and its measurements working offline.
  $('save').onclick=()=>{if(report)save('geometry-check.json',new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));};
  $('example').onclick=()=>{if(state?.blob)save(state.example+'-export.zip',state.blob);};
  files.onchange=()=>{
    if(state?.example)$('template').value='';
    check(Array.from(files.files));
  };
  for(const key of ['group','L','cut'])$('demo-'+key).onclick=()=>{
    $('template').value=key==='group'?'':key;
    const bytes=Uint8Array.from(atob($('data-'+key).textContent),x=>x.charCodeAt(0));
    check([new File([bytes],key+'-export.zip',{type:'application/zip'})],key);
  };
  trigger.onclick=()=>{update();$('template').value='';dialog.showModal();dialog.scrollTop=0;};
  $('exit').onclick=()=>dialog.close();
  dialog.onclose=()=>{version++;invalidate();};
}
