// The preview rig is shared by both passes. It never alters texture data.
function installLight101(bar,vector){
 const panel=document.createElement('section'),toggle=document.createElement('button');
 toggle.id='sun101';toggle.type='button';toggle.innerHTML=vector('M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10');
 panel.id='lighting101';panel.translate=false;panel.hidden=true;
 bar.querySelector('#backdrops101').after(toggle);bar.after(panel);
 const rows=[['lightAngle',-180,180,'°'],['exposure',40,180,'%'],['warmth',-100,100,'']];
 panel.innerHTML=rows.map(([name,lo,hi])=>'<label><span data-w100="'+name+'"></span><input type="range" min="'+lo+'" max="'+hi+'" id="'+name+'101"><output></output></label>').join('')+'<footer><button data-w100="resetLight"></button><button data-w100="screenshot"></button></footer>';
 const defaults={lightAngle:0,exposure:100,warmth:0};
 const update=()=>{
  for(const [key,,,unit] of rows){
   const el=$('#'+key+'101');el.value=stage101[key];el.nextElementSibling.textContent=stage101[key]+unit
  }
  viewer.dirty()
 };
 for(const [key,lo,hi] of rows){
  const el=$('#'+key+'101');
  el.oninput=()=>{stage101[key]=clamp(+el.value,lo,hi);update()}
 }
 function opened(yes){
  panel.hidden=!yes;toggle.setAttribute('aria-expanded',String(yes));toggle.setAttribute('aria-pressed',String(yes))
 }
 toggle.setAttribute('aria-controls',panel.id);toggle.onclick=()=>opened(panel.hidden);
 panel.querySelector('button').onclick=()=>{Object.assign(stage101,defaults);update()};
 panel.querySelector('button:last-child').onclick=()=>{opened(false);$('#shotBtn').click()};
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!toggle.contains(e.target)&&!panel.contains(e.target))opened(false)},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopImmediatePropagation();opened(false);toggle.focus()}},true);
 function lang(){
  labels100(panel);toggle.ariaLabel=toggle.title=panel.ariaLabel=t100('lighting');
  for(const [key] of rows)$('#'+key+'101').ariaLabel=t100(key)
 }
 $('#language60').addEventListener('change',lang);
 lang();opened(false);update()
}
function background101(x,w,h){
 const mode=stage101.background;
 if(mode==='grid'){
  const s=Math.max(5,Math.round(w/60));
  for(let i=0;i<w;i+=s)for(let j=0;j<h;j+=s){
   x.fillStyle=(i+j)%(s*2)?'#394452':'#2d3540';x.fillRect(i,j,s,s)
  }
  return
 }
 const colors=mode==='day'?['#fafbfd','#cbd6e1']:mode==='gray'?['#939a9f','#626970']:['#2a3644','#121922','#0b1016'];
 const gradient=x.createRadialGradient(w*.5,h*.4,0,w*.5,h*.4,Math.hypot(w*.5,h*.6));
 colors.forEach((c,i)=>gradient.addColorStop(i===1&&colors.length===3?.65:i/(colors.length-1),c));
 x.fillStyle=gradient;x.fillRect(0,0,w,h)
}
