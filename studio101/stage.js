const stage101={compare:false,ratio:.5,focus:false,background:'night',lightAngle:0,exposure:100,warmth:0};
function split101(gl,width,height,enabled,ratio,render){
 if(!enabled){render(false);return}
 const left=Math.max(0,Math.min(width,Math.round(width*ratio)));
 gl.enable(gl.SCISSOR_TEST);
 try{
  if(left){gl.scissor(0,0,left,height);render(true)}
  if(left<width){gl.scissor(left,0,width-left,height);render(false)}
 }finally{gl.disable(gl.SCISSOR_TEST)}
}
function installStage101(){
 const view=$('#view'),bar=document.createElement('div'),divider=document.createElement('div');
 bar.translate=divider.translate=false;bar.id='viewerBar101';divider.id='wipe101';
 const vector=d=>'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 const icons=['M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5m-9 5v10','M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5','M3 3h8v8H3zM15 3h6v8h-6zM3 15h8v6H3zM15 15h6v6h-6z','M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3v18M12 8l3-3m-3 8 6-6m-6 11 8-8m-5 10 5-5','M10 3l2.5 7L19 12l-6.5 2-2.5 7-2.5-7L1 12l6.5-2L10 3ZM19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5','M4 14v6h16v-6M12 16V3M7 8l5-5 5 5'];
 for(const [i,b] of $$('#spaces100 button').entries()){
  const label=document.createElement('span');label.dataset.w100=b.dataset.w100;label.textContent=b.textContent;
  delete b.dataset.w100;b.dataset.space101=label.dataset.w100;b.innerHTML=vector(icons[i]);b.append(label)
 }
 bar.innerHTML='<button id="compare101">'+vector('M12 2v20M9 5H3v14h6m6-14h6v14h-6')+'<span data-w100="compare"></span></button><div id="backdrops101" role="group">'+['night','gray','day','grid'].map(k=>'<button data-bg101="'+k+'"></button>').join('')+'</div><button id="expand101">'+vector('M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6')+'<span></span></button>';
 divider.innerHTML='<small data-w100="original"></small><small data-w100="edited"></small><div tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><i>‹ ›</i></div>';
 view.append(bar,divider);installLight101(bar,vector);
 const compare=$('#compare101'),expand=$('#expand101'),thumb=divider.querySelector('div');
 const backgrounds=$$('#backdrops101 button');
 try{const bg=localStorage.getItem('workshop.background');if(backgrounds.some(b=>b.dataset.bg101===bg))stage101.background=bg}catch{}
 const language=()=>{
  labels100(bar);labels100(divider);labels100($('#spaces100'));
  $('#backdrops101').ariaLabel=t100('backdrop');
  for(const b of backgrounds)b.ariaLabel=b.title=t100(b.dataset.bg101);
  thumb.ariaLabel=thumb.title=t100('boundary');
  expand.querySelector('span').textContent=t100(stage101.focus?'collapse':'expand');
  expand.title=expand.ariaLabel=t100(stage101.focus?'collapse':'expand');
  compare.title=compare.ariaLabel=t100('compare')
 };
 const position=x=>{
  stage101.ratio=Math.max(0,Math.min(1,x));
  const value=Math.round(stage101.ratio*100);
  thumb.setAttribute('aria-valuenow',value);thumb.style.left=(stage101.ratio*100)+'%';
  divider.children[0].hidden=value<26;divider.children[1].hidden=value>74;
  viewer.dirty()
 };
 function refresh(){
  const {focus,background}=stage101;
  document.body.classList.toggle('focus101',focus);
  view.dataset.bg101=background;
  for(const b of backgrounds)b.setAttribute('aria-pressed',String(b.dataset.bg101===background));
  divider.hidden=!stage101.compare;compare.setAttribute('aria-pressed',String(stage101.compare));
  expand.setAttribute('aria-pressed',String(focus));language();position(stage101.ratio)
 }
 compare.onclick=()=>{stage101.compare=!stage101.compare;if(stage101.compare)stage101.ratio=.5;refresh()};
 let savedScroll=0;
 function focus(on){
  if(on===stage101.focus)return;
  if(on)savedScroll=window.scrollY;
  stage101.focus=on;refresh();
  if(!on){window.scrollTo(0,savedScroll);expand.focus({preventScroll:true})}
 }
 expand.onclick=()=>focus(!stage101.focus);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage101.focus)focus(false)});
 for(const b of backgrounds)b.onclick=()=>{
  stage101.background=b.dataset.bg101;try{localStorage.setItem('workshop.background',stage101.background)}catch{}
  refresh()
 };
 let pointer=null;
 const move=e=>{if(pointer!==e.pointerId)return;const r=divider.getBoundingClientRect();if(r.width)position((e.clientX-r.left)/r.width)};
 thumb.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;thumb.setPointerCapture(pointer);move(e)};
 thumb.onpointermove=move;thumb.onpointerup=thumb.onpointercancel=thumb.onlostpointercapture=e=>{if(e.pointerId===pointer)pointer=null};
 thumb.onkeydown=e=>{
  const step=e.shiftKey ? .1 : .01;
  const v={ArrowLeft:-step,ArrowRight:step,ArrowUp:step,ArrowDown:-step,Home:-1,End:1}[e.key];
  if(typeof v==='number'){e.preventDefault();e.stopPropagation();position(stage101.ratio+v)}
 };
 $('#language60').addEventListener('change',language);
 $('#gl').addEventListener('webglcontextlost',()=>{
  focus(false);stage101.compare=false;refresh();
  const box=$('#noGL'),save=document.createElement('button');
  save.textContent=t100('saveFile');save.className='btn small';save.onclick=()=>downloadProject();
  box.replaceChildren(t100('noGpu'),save);box.hidden=false;box.style.pointerEvents='auto'
 });
 refresh()
}
function manageFX101(box,items){
 box.replaceChildren();
 for(const [i,item] of items.entries()){
  const row=document.createElement('div'),select=document.createElement('button'),eye=document.createElement('button');
  const label=item.kind==='pcf'?'PCF · '+(item.spec96?.name||''):item.media93?T93('custom'):T93(item.kind);
  row.className='fxRow101';row.classList.toggle('muted',!!item.hidden101);
  select.textContent=label;select.title=label;select.setAttribute('aria-pressed',String(i===0));
  select.style.setProperty('--tint101',/^#[0-9a-f]{6}$/i.test(item.tint)?item.tint:'#ffc269');
  select.onclick=()=>{if(i)edit91({fx:item,others:items.filter(x=>x!==item)});ui91.arm=false;viewer.setHover([]);sync91()};
  eye.title=eye.ariaLabel=t100(item.hidden101?'reveal':'hide')+' · '+label;
  eye.setAttribute('aria-pressed',String(!item.hidden101));
  eye.innerHTML=item.hidden101?EYE_OFF:EYE;
  eye.onclick=()=>{
   pushUndo(snapDesign());item.hidden101=!item.hidden101;viewer.setHover([]);
   sync91();viewer.dirty();requestBake()
  };
  row.append(select,eye);box.append(row)
 }
}
function install101(){
 installStage101();transfer101();
 const name=document.createElement('input');name.id='layerName101';name.maxLength=48;name.translate=false;
 name.value=LA().label101||'';$('#lList').before(name);
 const lang=()=>{name.ariaLabel=name.placeholder=t100('layerTitle');refresh93()};
 name.onchange=()=>{
  const l=LA(),value=name.value.trim().slice(0,48);
  if(value!==(l.label101||'')){pushUndo(snapStack(act));l.label101=value;renderLayerList()}
 };
 name.onkeydown=e=>{if(e.key==='Enter')name.blur()};
 $('#language60').addEventListener('change',lang);lang()
}
