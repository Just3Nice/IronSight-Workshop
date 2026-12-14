// Six original, resolution-independent designs for the Studio collection.
function drawEdition104(c,id,mode,hue,wear){
 const x=c.getContext('2d'),k=c.width/512;
 x.save();x.clearRect(0,0,c.width,c.height);x.scale(k,k);x.lineJoin='round';x.lineCap='round';
 const night='#101128',milk='#fff7d9',hot='#ff385e',cyan='#36f4ef',gold='#ffbb38';
 function grad(a,b,d){const g=x.createLinearGradient(170,80,330,409);g.addColorStop(0,a);g.addColorStop(.55,b);g.addColorStop(1,d);return g}
 const ice=grad(milk,cyan,'#3263ff'),sun=grad('#fff2a8','#ff8431','#f32269'),violet=grad('#ffbee8','#f859bd','#6337e3');
 const line=(d,stroke,w)=>{x.strokeStyle=stroke;x.lineWidth=w;x.stroke(new Path2D(d))};
 function shape(d,col,edge=0){
  if(edge){if(mode!==3)line(d,milk,edge+10);line(d,night,edge)}
  x.fillStyle=col;x.fill(new Path2D(d))
 }
 function dot(u,v,r,col){x.beginPath();x.arc(u,v,r,0,7);x.fillStyle=col;x.fill()}
 function star(u,v,r,col){x.save();x.translate(u,v);x.scale(r/20,r/20);shape('M0-24Q2-2 20 0Q2 2 0 24Q-2 2-20 0Q-2-2 0-24',col);x.restore()}
 let seed=404;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 if(mode===2)for(let i=0;i<180;i++){
  const a=rnd()*6.28,r=120+116*rnd(),u=256+r*Math.sin(a),v=225+.75*r*Math.cos(a);
  dot(u,v,1+7*rnd()**4,i%3?hot:cyan);
  if(i%12===0){x.fillStyle=cyan;x.fillRect(u,v,3,Math.min(470-v,134*rnd()))}
 }
 if(id==='prism'){
  shape('M31 119L204 176L264 305L318 151L441 58L423 208L355 297L463 276L369 355L280 368L178 458L187 361L58 295L130 263Z',ice,16);
  shape('M31 119L214 245L187 361L130 263Z M58 295L154 301L187 361Z M264 305L441 58L355 297L280 368Z',night);
  shape('M264 305L355 297L463 276L280 368L178 458Z',violet);
  shape('M31 119L204 176L214 245Z M318 151L441 58L264 305Z M355 297L423 208L441 58Z',milk);
  shape('M187 361L214 245L264 305L178 458Z',cyan);line('M130 263L187 361L264 305L355 297',night,6);
  star(132,90,24,hot);star(401,397,24,milk);star(354,417,11,cyan);
 }else if(id==='orbit'){
  x.translate(256,256);x.rotate(-.4);dot(0,0,159,milk);dot(0,0,153,night);
  dot(0,0,138,sun);dot(14,-18,120,night);
  for(let i=0;i<64;i++){const u=rnd()*190-85,v=rnd()*168-95;if(u*u+v*v<9400)dot(u,v,rnd()*2.5,cyan)}
  shape('M-142-46C-341-26-192 81 123 45C308 19 237-33 145-44L145-22C271-4 97 18-31 17Q-270 13-142-23Z',ice,9);
  shape('M-211 3Q-49 84 221 4Q22 110-211 3',milk);star(68,-64,35,milk);star(-183,-132,32,cyan);star(164,158,24,hot);star(193,-97,11,milk);
 }else if(id==='ember'){
  shape('M68 415C-3 303 169 245 123 139Q204 164 195 221Q277 148 249 33Q364 111 342 215L413 136C412 253 520 298 402 408Q247 485 68 415Z',sun,15);
  shape('M100 376Q98 290 202 226L187 274Q299 221 283 113Q362 263 265 283Q390 266 399 201L404 324L351 408L163 429Z',night);
  shape('M125 328Q141 252 250 264Q383 249 390 328L354 370L331 371L322 425L207 425L187 379L145 370Z',milk,10);
  shape('M149 306L242 329Q181 407 149 306 M367 306L274 329Q335 407 367 306 M260 348L239 375L279 375Z',night);
  for(let i=0;i<4;i++)line('M'+(221+i*25)+' 430v-35',night,7);
  star(201,336,13,hot);star(319,336,13,hot);
 }else if(id==='tide'){
  dot(255,239,178,milk);dot(255,239,170,sun);
  for(let i=0;i<5;i++)line('M95 '+(234+22*i)+'h320',milk,5+i);
  shape('M34 385Q101 404 143 246C194 64 415 60 457 217Q413 180 380 226Q358 175 309 218Q341 227 344 278Q301 236 268 289Q270 383 462 351Q329 492 34 385Z',ice,14);
  shape('M34 385Q144 392 181 224Q224 122 351 132C193 142 293 398 462 351Q301 466 34 385Z',night);
  shape('M81 396C253 371 156 130 352 132C217 131 321 410 459 354C260 455 87 402 81 396Z',ice);
  shape('M150 285Q201 86 352 112Q423 120 457 217Q398 181 380 226Q360 181 309 218Q341 227 344 278Q311 248 283 268Q243 207 311 166Q235 167 207 235L215 191Z',milk);
  for(let i=0;i<16;i++)dot(273+rnd()*167,202+135*rnd(),2+6*rnd(),milk);
  line('M104 396Q213 398 226 259Q227 385 370 388',milk,7);star(138,121,29,cyan);
 }else if(id==='eclipse'){
  shape('M22 122L91 166L72 112L161 179Q241 148 408 192L481 139L447 212L471 199L397 320Q232 407 116 318Z',night,15);
  shape('M86 220Q280 140 425 251Q308 369 147 296Z',milk);
  dot(261,250,92,night);dot(261,250,82,violet);
  for(let i=0;i<34;i++){const a=i*6.28/34;line('M'+(261+55*Math.sin(a))+' '+(250+55*Math.cos(a))+'l'+(17*Math.sin(a))+' '+(17*Math.cos(a)),i%2?cyan:hot,4)}
  shape('M262 175Q313 249 262 330Q208 251 262 175',night);
  shape('M44 199Q211 85 462 215L445 250Q273 164 44 232Z',night);
  line('M72 172Q251 96 421 177',hot,8);star(294,228,28,milk);star(213,277,12,cyan);
  shape('M135 337L240 379L153 372Z M254 378L386 335L316 398Z',cyan);
 }else{
  shape('M24 336L119 219L233 195L337 115L434 111L400 179L467 225L483 328L404 359L121 391Z',hot,15);
  shape('M119 219L268 202L346 129L416 128L369 198L440 219L392 269L174 313Z M48 327L115 286L181 321L464 266L483 328L404 359L121 391Z',night);
  shape('M285 199L352 142L396 137L361 188Z M95 273L135 229L213 227L159 266Z M379 221L436 219L393 247L314 267Z',ice);
  line('M56 341L122 369L466 307',milk,7);
  for(const [u,v,r] of [[148,350,43],[406,294,51]]){
   dot(u,v,r+4,milk);dot(u,v,r,night);dot(u,v,r*.67,cyan);dot(u,v,r*.49,night);star(u,v,r*.42,milk)
  }
  shape('M39 199L298 130L126 199Z M25 261L91 222L56 263Z M192 410L365 355L290 396Z',gold);
 }
 x.restore();
 if(mode===1||mode===3){x.save();x.globalCompositeOperation='source-atop';x.globalAlpha=mode===3?1:.54;
  const foil=x.createLinearGradient(0,0,c.width,c.height);
  ['#15ccfc','#ffffff','#aa29ed','#20ffd1','#fff2a3','#ff3674','#6a70ff'].forEach((v,i)=>foil.addColorStop(i/6,v));
  x.fillStyle=mode===3?milk:foil;x.fillRect(0,0,c.width,c.height);x.restore()}
 if(hue){const t=mk(c.width);t.getContext('2d').drawImage(c,0,0);x.save();x.filter='hue-rotate('+hue+'deg)';x.clearRect(0,0,c.width,c.height);x.drawImage(t,0,0);x.restore()}
 if(wear){x.save();x.scale(k,k);x.globalCompositeOperation='destination-out';for(let i=0;i<wear*36;i++)x.fillRect(rnd()*512,rnd()*512,1+8*rnd()**4,2+rnd()*3);x.restore()}
}
// The old numeric recipe IDs stay resolvable for projects created before this collection.
function installCollection104(shelf,cards,render){
 const $a=id=>shelf.querySelector('#'+id);
 const words={
   studio:['Studio','Студия','Studio','Studio','스튜디오'],
   mine:['My images','Мои рисунки','Mes images','Meine Bilder','내 이미지'],
   fav:['Favourites','Избранное','Favoris','Favoriten','즐겨찾기'],
   last:['Recent','Недавние','Récents','Zuletzt genutzt','최근 사용'],
   archive:['Archive','Архив','Archives','Archiv','보관함'],
   search:['Search decals','Поиск наклеек','Rechercher un autocollant','Aufkleber suchen','스티커 검색'],
   import:['Add images','Добавить рисунки','Ajouter des images','Bilder hinzufügen','이미지 추가'],
   empty:['No matches','Ничего не найдено','Aucun résultat','Keine Treffer','검색 결과가 없습니다'],
   drop:['Drop PNG, JPEG or WebP here · 8 MiB each','Перетащите PNG, JPEG или WebP сюда · до 8 МиБ каждый','Déposez des PNG, JPEG ou WebP · 8 Mio par fichier','PNG, JPEG oder WebP hier ablegen · je 8 MiB','PNG, JPEG, WebP 파일을 놓으세요 · 파일당 8 MiB'],
   saved:['Added','Добавлено','Ajoutés','Hinzugefügt','추가됨'],
   same:['Duplicates','Повторы','Doublons','Duplikate','중복'],
   failed:['Skipped','Пропущено','Ignorés','Übersprungen','건너뜀'],
   remove:['Remove','Убрать','Retirer','Entfernen','삭제'],
   confirm:['Remove from this library? Existing projects keep their copies.','Убрать из библиотеки? В проектах останутся копии.','Retirer de la bibliothèque ? Les projets gardent leurs copies.','Aus der Bibliothek entfernen? Kopien in Projekten bleiben erhalten.','보관함에서 삭제할까요? 프로젝트에는 사본이 남습니다.'],
   storage:['Local library unavailable','Локальная библиотека недоступна','Bibliothèque locale indisponible','Lokale Bibliothek nicht verfügbar','로컬 보관함을 열 수 없습니다'],
   target:['Click the model to place the decal','Нажмите на модель, чтобы разместить наклейку','Cliquez sur le modèle pour placer l’autocollant','Zum Platzieren auf das Modell klicken','모델을 클릭해 스티커를 붙이세요'],
   fx:['Surface effect','Эффект на наклейке','Effet de surface','Oberflächeneffekt','표면 효과'],
   none:['Still','Без эффекта','Fixe','Ohne Effekt','효과 없음'],
   star:['Gleam','Блик','Reflet','Glanz','광택'],
   spark:['Sparks','Искры','Étincelles','Funken','불꽃'],
   fire:['Embers','Угли','Braises','Glut','불씨'],
   use:['Place','Разместить','Placer','Platzieren','배치'],
   swap:['Replace selected','Заменить выбранную','Remplacer la sélection','Auswahl ersetzen','선택 항목 교체'],
   hue:['Hue','Оттенок','Teinte','Farbton','색조'],
   wear:['Wear','Износ','Usure','Abnutzung','마모'],
   heart:['Toggle favourite','Добавить в избранное или убрать','Ajouter aux favoris ou retirer','Favorit umschalten','즐겨찾기 전환'],
   prism:['Paper flight','Бумажный полёт','Vol de papier','Papierflug','종이 날개'],
   orbit:['Second sun','Второе солнце','Second soleil','Zweite Sonne','두 번째 태양'],
   ember:['Ash crown','Корона из пепла','Couronne de cendres','Aschenkrone','잿빛 왕관'],
   tide:['High tide','Прилив','Marée haute','Flut','밀물'],
   eclipse:['Night gaze','Ночной взгляд','Regard nocturne','Nachtblick','밤의 시선'],
   rush:['Neon drift','Неоновый дрифт','Dérapage néon','Neondrift','네온 드리프트']
 };
 const t=k=>words[k][lang60],el=(tag,parent,cls='')=>{const b=document.createElement(tag);b.className=cls;parent.append(b);return b};
 const tabs=$a('artTabs'),box=$a('artShelf'),preview=$a('artPreview'),ins=$a('artInspector');
 const mode=$a('artMode'),hue=$a('artHue'),wear=$a('artWear');
 const editions=['prism','eclipse','rush','ember','tide','orbit'];
 const stock=editions.map(id=>({id,group:'studio'}));
 const old=cards.map(([category,label,id],index)=>({label,id,index,category,group:'archive'}));
 const key='workshop.decal104.';
 function read(name){try{const v=JSON.parse(localStorage.getItem(key+name));return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}}
 let stars=new Set(read('stars')),recent=read('recent'),mine=[],group='studio',active=null,ticket=0,db,source=null;
 const all=()=>[...stock,...mine,...old],title=o=>o.label||t(o.id);
 const bar=document.createElement('div');bar.id='decalBar104';tabs.before(bar);
 const query=el('input',bar);query.type='search';query.id='artFind104';query.autocomplete='off';
 const count=el('output',bar),add=el('button',bar,'btn small'),picker=el('input',bar);
 picker.type='file';picker.multiple=true;picker.accept='image/png,image/jpeg,image/webp';picker.hidden=true;picker.id='artFiles104';
 const hint=document.createElement('div');hint.id='artHint104';hint.setAttribute('role','status');box.before(hint);
 const tools=document.createElement('div');tools.id='artTools104';ins.after(tools);
 const style=el('select',tools,'gunmenu');style.id='decalFX104';
 for(const k of ['none','star','spark','fire'])style.add(new Option('',k));
 const star=el('button',tools,'btn small'),remove=el('button',tools,'btn small');star.id='artStar104';remove.id='artRemove104';
 for(const n of [tabs,bar,hint,tools,box])n.translate=false;
 function savePrefs(){
  try{localStorage.setItem(key+'stars',JSON.stringify([...stars]));localStorage.setItem(key+'recent',JSON.stringify(recent))}
  catch{hint.textContent=t('storage')}
 }
 function status(){hint.textContent=t('drop')}
 for(const k of ['studio','mine','fav','last','archive']){
  const b=el('button',tabs);b.dataset.name=k;
  b.onclick=()=>{group=k;query.value='';status();populate()}
 }
 const seed=mk(320);
 function draw(c,o,img){
  const h=+hue.value,w=+wear.value,m=+mode.value;
  if(o.group==='studio')drawEdition104(c,o.id,m,h,w);
  else if(o.group==='archive')render(c,o.index,m,h,w);
  else{
   const x=c.getContext('2d'),r=c.width/Math.max(img.width,img.height);
   x.clearRect(0,0,c.width,c.height);x.save();x.filter='hue-rotate('+h+'deg)';
   x.drawImage(img,(c.width-r*img.width)/2,(c.height-r*img.height)/2,img.width*r,img.height*r);
   x.restore();
  }
 }
 function frame(){
  if(!active||!source)return;
  const c=style.value==='none'?seed:art93({style93:style.value},seed);
  const x=preview.getContext('2d');x.clearRect(0,0,preview.width,preview.height);x.drawImage(c,0,0,preview.width,preview.height)
 }
 let timer=0;
 function animate(){
  clearInterval(timer);timer=0;
  if(active&&source&&style.value!=='none'&&!document.hidden&&preview.getClientRects().length){
   timer=setInterval(()=>{if(!preview.getClientRects().length){clearInterval(timer);timer=0;return}frame()},80)
  }
 }
 if(window.IntersectionObserver)new IntersectionObserver(animate).observe(preview);
 document.addEventListener('visibilitychange',animate);
 function update(){
  const ok=!!(active&&source);
  for(const b of [$a('artUse'),$a('artSwap'),star,style])b.disabled=!ok;
  remove.hidden=active?.group!=='mine';mode.disabled=wear.disabled=!remove.hidden;
  $a('artTitle').textContent=active?title(active):t('empty');
  star.setAttribute('aria-pressed',String(!!active&&stars.has(active.id)));
  star.textContent=active&&stars.has(active.id)?'★':'☆';
  for(const b of box.children)b.setAttribute('aria-pressed',String(b.dataset.key===active?.id));
  if(ok){draw(seed,active,source);frame()}else preview.getContext('2d').clearRect(0,0,preview.width,preview.height);
  animate()
 }
 async function choose(o){
  const n=++ticket;active=o;source=o&&o.group!=='mine'?true:null;update();
  if(o?.group==='mine'){
   try{
    const data=await transaction('readonly',tx=>tx.objectStore('pixels').get(o.id));
    const img=await loadImg(data);if(ticket!==n)return;source=img;update()
   }catch{if(ticket===n)hint.textContent=t('storage')}
  }
 }
 function populate(want){
  const q=query.value.trim().toLowerCase();
  const match=o=>!q||[o.label,o.id,o.category,...(words[o.id]||[])].some(v=>v&&v.toLowerCase().includes(q));
  const list=all(),index=new Map(list.map(o=>[o.id,o]));
  let entries=group==='last'?recent.map(id=>index.get(id)).filter(Boolean):
   list.filter(o=>group==='fav'?stars.has(o.id):o.group===group);
  entries=(q?list:entries).filter(match);box.replaceChildren();count.textContent=entries.length;
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(!q&&b.dataset.name===group));
  for(const o of entries){
   const b=el('button',box);b.dataset.key=o.id;b.title=title(o);b.onclick=()=>choose(o);
   if(o.group==='mine'){const im=el('img',b);im.src=o.thumb;im.alt='';im.loading='lazy'}
   else{const c=mk(160);if(o.group==='studio')drawEdition104(c,o.id,0,0,0);else render(c,o.index);b.append(c)}
   el('span',b).textContent=title(o);
  }
  box.scrollTop=0;choose(entries.find(o=>o.id===want)||entries[0]||null)
 }
 function transaction(access,fn){
  return new Promise((resolve,reject)=>{
   if(!db)return reject(Error('storage'));
   const tx=db.transaction(['meta','pixels'],access);
   tx.onabort=()=>reject(tx.error||Error('abort'));
   let r;try{r=fn(tx)}catch(e){tx.abort();throw e}
   tx.oncomplete=()=>resolve(r?.result)
  })
 }
 async function refresh(){
  mine=(await transaction('readonly',tx=>tx.objectStore('meta').getAll())).sort((a,b)=>b.created-a.created)
 }
 async function bring(files){
  if(!db||add.disabled||!files.length)return;
  add.disabled=true;let added=0,duplicate=0,failed=0,first='';
  try{
   for(const f of files){
    try{
     if(!/^image\/(png|jpeg|webp)$/.test(f.type)||!f.size||f.size>8*1024**2)throw Error('type');
     const src=await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=reject;rd.readAsDataURL(f)});
     const {width,height}=imageDimensions104(src);
     if(width*height>16777216||Math.max(width,height)>8192)throw Error('size');
     const image=await loadImg(src);
     const make=n=>{const r=Math.min(1,n/Math.max(width,height)),c=mk(Math.max(1,Math.round(width*r)),Math.max(1,Math.round(height*r)));c.getContext('2d').drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/png')};
     const id='own-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
     if(mine.some(o=>o.id===id)){duplicate++;continue}
     const card={group:'mine',label:f.name.replace(/\.[^.]+$/,'').slice(0,70)||'PNG',id,created:Date.now(),thumb:make(160)},png=make(1024);
     await transaction('readwrite',tx=>{tx.objectStore('pixels').put(png,id);tx.objectStore('meta').put(card,id)});
     mine.unshift(card);first=first||id;added++
    }catch{failed++}
   }
   group='mine';query.value='';populate(first);
   hint.textContent=[t('saved')+' '+added,t('same')+' '+duplicate,t('failed')+' '+failed].join(' · ')
  }finally{add.disabled=false;picker.value=''}
 }
 add.disabled=true;add.onclick=()=>picker.click();picker.onchange=()=>bring([...picker.files]);
 bar.ondragover=e=>{e.preventDefault();bar.classList.add('over')};bar.ondragleave=()=>bar.classList.remove('over');
 shelf.ondragover=e=>e.preventDefault();shelf.ondrop=e=>{e.preventDefault();bar.classList.remove('over');bring([...e.dataTransfer.files])};
 remove.onclick=async()=>{
  const o=active;if(o?.group!=='mine'||!confirm(t('confirm')))return;
  try{
   await transaction('readwrite',tx=>{for(const k of ['pixels','meta'])tx.objectStore(k).delete(o.id)});
   mine=mine.filter(x=>x.id!==o.id);stars.delete(o.id);recent=recent.filter(v=>v!==o.id);savePrefs();populate()
  }catch{hint.textContent=t('storage')}
 };
 star.onclick=()=>{if(!active)return;const id=active.id;stars.has(id)?stars.delete(id):stars.add(id);savePrefs();if(group==='fav'&&!query.value)populate(id);else update()};
 query.oninput=()=>populate(active?.id);
 query.onkeydown=e=>{if(e.key==='Enter'&&box.firstChild){e.preventDefault();box.firstChild.focus()}};
 function language(){
  for(const [id,k] of [['artUse','use'],['artSwap','swap']]){const b=$a(id);b.translate=false;b.textContent=t(k)}
  for(const [v,k] of [[hue,'hue'],[wear,'wear']]){v.parentNode.translate=false;v.parentNode.firstChild.nodeValue=t(k)}
  mode.translate=false;
  [['Vinyl','Винил','Vinyle','Vinyl','비닐'],['Foil','Фольга','Métallisé','Metallfolie','포일'],['Graffiti','Граффити','Graffiti','Graffiti','그래피티'],['Stencil','Трафарет','Pochoir','Schablone','스텐실']].forEach((opts,i)=>mode.options[i].textContent=opts[lang60]);
  for(const b of tabs.children)b.textContent=t(b.dataset.name);
  for(const option of style.options)option.textContent=t(option.value);
  style.setAttribute('aria-label',t('fx'));star.title=t('heart');star.setAttribute('aria-label',t('heart'));
  query.placeholder=t('search');query.setAttribute('aria-label',t('search'));
  add.textContent=t('import');remove.textContent=t('remove');status();populate(active?.id)
 }
 document.addEventListener('change',e=>{if(e.target.id==='language60')language()});language();
 for(const e of [hue,wear,mode,style])e.oninput=update;
 try{
  const r=indexedDB.open('workshop-decal-library',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('pixels');r.result.createObjectStore('meta')};
  r.onerror=r.onblocked=()=>hint.textContent=t('storage');
  r.onsuccess=async()=>{try{db=r.result;await refresh();add.disabled=false;if(group!=='studio'||query.value)populate(active?.id)}catch{hint.textContent=t('storage')}}
 }catch{hint.textContent=t('storage')}
 restoreArt70=st=>{
  const a=st?.recipe70;if(!a||st.t!=='picture')return;
  const o=all().find(o=>o.id===a.id);if(!o)return;
  group=o.group;query.value='';hue.value=a.h;wear.value=a.w;mode.value=a.m;style.value=st.style93||'none';populate(o.id)
 };
 function use(swap){
  if(!active||!source)return;
  if(swap&&design.stickers[state.sel]?.t!=='picture')return say($('#stkHint'),tr60('Select an image decal first'));
  if(!swap&&stkOnGun().length>=MAX_STK)return say($('#stkHint'),tr60('Sticker limit reached'));
  if(!swap&&state.recipe70?.unplaced)PICS.delete(state.recipe70.key);
  const c=mk(1024);draw(c,active,source);
  const id=active.id,recipe={id,name:title(active),h:+hue.value,w:+wear.value,m:+mode.value,effect:style.value};
  const k='p'+(++picSeq);PICS.set(k,c);
  if(swap){
   stkEdit(s=>{s.pic=k;s.recipe70=recipe;s.style93=style.value;s.play93=false;delete s.file93},true);renderStickers();refresh93()
  }else{
   state.pendingPic=k;state.recipe70={key:k,recipe,unplaced:true};state.arm='picture';state.picSwap=false;renderStickers();setHint();say($('#stkHint'),t('target'));
   if($('#view').getBoundingClientRect().bottom<120)$('#view').scrollIntoView({block:'center'})
  }
  recent=[id,...recent.filter(x=>x!==id)].slice(0,24);savePrefs();if(group==='last'&&!query.value)populate(id)
 }
 $a('artUse').onclick=()=>use(false);$a('artSwap').onclick=()=>use(true)
}
