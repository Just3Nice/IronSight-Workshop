function install96(){
 const tr=k=>[
 ['PCF library','Библиотека PCF','Bibliothèque PCF','PCF-Bibliothek','PCF 라이브러리'],
 ['Select PCF files','Выбрать файлы PCF','Choisir les fichiers PCF','PCF-Dateien wählen','PCF 파일 선택'],
 ['Search by system or file','Поиск по системе или файлу','Rechercher un système ou un fichier','System oder Datei suchen','시스템 또는 파일 검색'],
 ['Use effect','Применить эффект','Appliquer l’effet','Effekt anwenden','효과 적용'],
 ['Approximation with soft particles. Original textures, control points and some operators are omitted.','Упрощённый просмотр. Используются мягкие частицы без исходных текстур, контрольных точек и части операторов.','Aperçu simplifié sans textures originales, points de contrôle ni certains opérateurs.','Vereinfachte Vorschau ohne Originaltexturen, Kontrollpunkte und einige Operatoren.','원본 텍스처, 제어점 및 일부 연산자를 제외한 간소화된 미리보기입니다.'],
 ['Layers','Слои','Calques','Ebenen','레이어'],
 ['Skipped files','Пропущено файлов','Fichiers ignorés','Übersprungene Dateien','건너뛴 파일'],
 ['No supported emitter','Нет поддерживаемого источника частиц','Aucun émetteur compatible','Kein unterstützter Emitter','지원되는 방출기 없음'],
 ['Close','Закрыть','Fermer','Schließen','닫기'],
 ['Replace active effect','Заменить активный эффект','Remplacer l’effet actif','Aktiven Effekt ersetzen','활성 효과 교체'],
 ['Add to model','Добавить на модель','Ajouter au modèle','Zum Modell hinzufügen','모델에 추가'],
 ['No matches','Ничего не найдено','Aucun résultat','Keine Treffer','검색 결과 없음']
 ][k][lang60];
 const dlg=document.createElement('dialog'),open=document.createElement('button');
 open.id='pcfOpen';open.className='btn small';open.translate=false;$('#custom93').before(open);
 W93.pcf=lang91.pcf=Array(5).fill('PCF');$('#type91').add(new Option('PCF','pcf'));
 dlg.id='pcf96';dlg.translate=false;dlg.innerHTML=`<style>
 #pcf96{color:#e6edf8;background:#101720;border:1px solid #3d536b;border-radius:16px;padding:20px;width:min(880px,94vw);max-height:90vh;box-sizing:border-box;font:14px/1.5 system-ui}
 #pcf96::backdrop{background:#030914cc}#pcf96 header{display:flex;align-items:center;gap:12px;flex-wrap:wrap}#pcf96 strong{font-size:18px;margin-right:auto}
 #pcf96 section{display:grid;grid-template-columns:1fr 1.3fr;gap:16px;margin:16px 0}
 #pcf96 article{display:flex;flex-direction:column;min-width:0;gap:10px}
 #pcf96 :is(input,select,button){font:inherit;background:#1b2939;color:inherit;border:1px solid #3e5469;border-radius:8px;padding:9px;min-width:0}
 #pcf96 select{width:100%;flex:1;min-height:185px}#pcf96 option{padding:5px}#pcf96 button{cursor:pointer}#pcf96 button:disabled{opacity:.4}
 #pcf96 article button{background:#72e5ec;color:#08232d;font-weight:650}#pcf96 canvas{width:100%;height:auto;background:radial-gradient(#1a2435,#060a11);border-radius:12px}
 #pcf96 output{overflow-wrap:anywhere}#pcf96 small{color:#abc0d3}
 @media(max-width:680px){#pcf96 section{grid-template-columns:1fr}#pcf96 select{height:130px;min-height:130px}}
 </style><header><strong></strong><button></button><input type=file hidden multiple accept=".pcf"><button>✕</button></header><section><article><input type=search><select size=12></select><small></small></article><article><canvas width=640 height=380></canvas><output></output><button disabled></button></article></section><small></small>`;
 document.body.append(dlg);
 const q=s=>dlg.querySelector(s),[choose,exit,apply]=dlg.querySelectorAll('button'),input=q('input[type=file]'),search=q('input[type=search]'),list=q('select'),cv=q('canvas'),ctx=cv.getContext('2d'),status=q('small');
 const folder=document.createElement('input'),loadMat=document.createElement('button'),report=document.createElement('small');
 folder.type='file';folder.multiple=true;folder.webkitdirectory=true;folder.hidden=true;
 choose.after(loadMat,folder);dlg.append(document.createElement('br'),report);
 loadMat.onclick=()=>folder.click();
 folder.onchange=async()=>{
  const files=Array.from(folder.files);folder.value='';if(!files.length)return;
  loadMat.disabled=choose.disabled=apply.disabled=true;
  try{
   const r=await importFiles97(files,n=>report.textContent=String(n));
   report.textContent='VMT / VTF · '+r.n+' · '+tr(6)+' '+r.bad;
   pick()
  }finally{loadMat.disabled=choose.disabled=false}
 };
 const cache=new Map();
 function paint(l,r,g,b){
  const src=sprite97(l);if(!src.width)return null;
  const color=[r,g,b].map(v=>Math.min(255,Math.max(0,Math.round(v*15)*17))).join(',');
  const key=(l.image97?l.material:style97(l))+color;
  if(cache.has(key))return cache.get(key);
  if(cache.size>=256)cache.delete(cache.keys().next().value);
  const c=mk(96),x=c.getContext('2d');x.drawImage(src,0,0,96,96);
  x.globalCompositeOperation='multiply';x.fillStyle='rgb('+color+')';x.fillRect(0,0,96,96);
  x.globalCompositeOperation='destination-in';x.drawImage(src,0,0,96,96);
  cache.set(key,c);return c
 }
 let rows=[],picked=null,skipped=0,frame=0,start=0,loading=false;
 const lang=()=>open.textContent=tr(0);lang();$('#language60').addEventListener('change',lang);
 function loop(){
  if(!dlg.open)return;
  ctx.clearRect(0,0,640,380);
  if(picked){
   const time=(performance.now()-start)/1000,points=particles96(picked,time),k=138/points.extent;
   ctx.globalCompositeOperation='lighter';
   for(const [x,y,z,r,R,G,B,A,j,roll] of points.out){
    const l=picked.layers[j],sprite=paint(l,R*l.gain97,G*l.gain97,B*l.gain97);if(!sprite)continue;
    const w=Math.min(140,Math.max(2,r*k));ctx.save();ctx.translate(320+(x*.92-y*.38)*k,190-(z*.93+y*.3)*k);
    ctx.globalAlpha=Math.min(1,A);ctx.globalCompositeOperation=l.add97?'lighter':'source-over';ctx.rotate(roll);
    ctx.drawImage(sprite,-w,-w,w*2,w*2);ctx.restore()
   }
  }
  frame=requestAnimationFrame(loop)
 }
 function pick(){
  const r=rows[+list.value];cache.clear();picked=list.selectedIndex<0?null:styleSpec97(r.spec);start=performance.now();apply.disabled=!picked?.layers.length;
  q('output').textContent=picked?r.file+' / '+picked.name+' · '+(apply.disabled?tr(7):tr(5)+' '+picked.layers.length+' · VMT '+picked.layers.filter(l=>l.vmt97).length+' · VTF '+picked.layers.filter(l=>l.image97).length):rows.length?tr(11):tr(1)
 }
 function filter(){
  const term=search.value.toLowerCase().trim(),frag=document.createDocumentFragment();let count=0;
  rows.forEach((r,i)=>{if((r.file+' '+r.spec.name).toLowerCase().includes(term)){count++;if(count<=500)frag.append(new Option(r.spec.name+(r.spec.layers.length?'':' —'),String(i)))}});
  list.replaceChildren(frag);list.selectedIndex=list.length?0:-1;status.textContent=list.length+' / '+count+' · '+tr(6)+' '+skipped;pick()
 }
 search.oninput=filter;list.onchange=pick;choose.onclick=()=>input.click();
 input.onchange=async()=>{
  const files=[...input.files];input.value='';if(!files.length)return;
  loading=true;choose.disabled=true;let next=[];skipped=0;
  try{
   for(const [i,file] of files.entries()){
    status.textContent=(i+1)+' / '+files.length;
    try{
     if(file.size>8*1024*1024||next.length>=16000)throw Error();
     const systems=parsePCF96(new Uint8Array(await file.arrayBuffer()));
     for(const s of systems){if(next.length>=16000)break;next.push({spec:compile96(s),file:file.name})}
    }catch{skipped++}
    await new Promise(done=>setTimeout(done,0))
   }
   rows=next.sort((a,b)=>a.spec.name.localeCompare(b.spec.name));search.value='';filter()
  }finally{loading=false;choose.disabled=false}
 };
 apply.onclick=()=>{
  if(!picked?.layers.length||loading)return;ui91.move=false;d92.orbit=false;state.arm=null;
  const f=anim91().fx;ui91.kind='pcf';ui91.file93=null;ui91.space='vol';ui91.spec96=picked;
  if(f)edit91({fx:{...f,kind:'pcf',space:'vol',media93:null,tint:'#ffffff',spec96:picked}});
  else{ui91.arm=true;sync91()}
  dlg.close();$('#view').scrollIntoView({block:'center'})
 };
 open.onclick=()=>{q('strong').textContent=tr(0);choose.textContent=tr(1);loadMat.textContent=['Materials folder','Папка материалов','Dossier des matériaux','Materialordner','재질 폴더'][lang60]+' · VMT / VTF';search.placeholder=tr(2);apply.textContent=tr(anim91().fx?9:10);q('section+small').textContent=['Approximate motion. First VTF frame or a generated sprite.','Движение приближённое. Используется первый кадр VTF или встроенная форма частицы.','Mouvement approximatif. Première image VTF ou sprite généré.','Bewegung angenähert. Erstes VTF-Bild oder erzeugtes Sprite.','근사 움직임입니다. VTF 첫 프레임 또는 생성된 스프라이트를 사용합니다.'][lang60];exit.ariaLabel=tr(8);dlg.showModal();if(!rows.length)filter();cancelAnimationFrame(frame);loop()};
 exit.onclick=()=>dlg.close();dlg.onclose=()=>cancelAnimationFrame(frame);dlg.onkeydown=e=>e.stopPropagation()
}
