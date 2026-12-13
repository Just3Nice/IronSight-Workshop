// A local clock for the PCF inspector. Seeking does not edit the scene.
 const watch101=(()=>{
  const controls=document.createElement('div'),saved=document.createElement('div');
  controls.className='watch101';saved.className='saved101';
  controls.innerHTML='<button type="button">↺</button><button type="button"></button><input type="range" min="0" max="12" step=".01" value="0"><span></span><select></select>';
  saved.innerHTML='<button type="button"></button><button type="button"></button>';
  cv.after(controls);search.after(saved);
  const [restart,play,seek,timer,speed]=controls.children,[star,fav]=saved.children;
  for(const n of [.25,.5,1,2])speed.add(new Option(n+'×',String(n)));
  speed.value='1';
  const key='workshop.pcf.favourites.1',stars=new Set();
  try{const a=JSON.parse(localStorage.getItem(key));if(Array.isArray(a))for(const x of a)if(typeof x==='string')stars.add(x)}catch{}
  let only=false,paused=false,at=0,stamp=performance.now(),rate=1,last='';
  const id=r=>r?JSON.stringify([r.file,r.spec.name]):'';
  function refresh(){
   const k=id(list.selectedIndex<0?null:rows[+list.value]),active=stars.has(k);
   star.disabled=!k;star.textContent=(active?'★ ':'☆ ')+t100(active?'unstar':'starP');
   star.setAttribute('aria-pressed',String(active));
   fav.textContent=t100('fav');fav.setAttribute('aria-pressed',String(only));
   play.textContent=t100(paused?'play':'pause');play.setAttribute('aria-pressed',String(paused));
   restart.title=restart.ariaLabel=t100('restart');seek.title=seek.ariaLabel=t100('timeP');
   speed.title=speed.ariaLabel=t100('speedP')
  }
  function time(){
   const now=performance.now();
   if(!paused)at+=Math.max(0,now-stamp)*rate/1000;
   stamp=now;
   if(at>+seek.max)seek.max=String(Math.ceil(at/12)*12);
   const label=at.toFixed(2);
   if(last!==label){last=label;seek.value=timer.textContent=label}
   return at
  }
  const reset=()=>{at=0;stamp=performance.now();seek.max='12';time();refresh()};
  play.onclick=()=>{time();paused=!paused;refresh()};
  restart.onclick=()=>{paused=false;reset()};
  seek.oninput=()=>{paused=true;at=+seek.value;time();refresh()};
  speed.onchange=()=>{time();rate=+speed.value};
  star.onclick=()=>{
   const k=id(rows[+list.value]);if(!k)return;
   if(stars.has(k))stars.delete(k);else stars.add(k);
   try{localStorage.setItem(key,JSON.stringify([...stars]))}catch{}
   if(only)filter();refresh()
  };
  fav.onclick=()=>{only=!only;filter();refresh()};
  $('#language60').addEventListener('change',refresh);
  refresh();return {time,reset,refresh,resume:()=>{stamp=performance.now();refresh()},accept:r=>!only||stars.has(id(r))}
 })();
