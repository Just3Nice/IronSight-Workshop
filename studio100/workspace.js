let studioRefresh100=()=>{};
function installWorkspace100(){
 const nav=document.createElement('nav'),panel=document.createElement('section'),heading=document.createElement('strong');
 const groups={model:['model'],look:['pa','pb'],zones:['zones'],finish:['finish','stickers'],effects:['effects'],code:['code']};
 const last={look:'pa',finish:'finish'},recent=[];
 nav.id='spaces100';nav.translate=false;
 nav.setAttribute('aria-label','Workshop');
 for(const [key,steps] of Object.entries(groups)){
  const b=document.createElement('button');b.type='button';b.dataset.w100=key;
  b.onclick=()=>{
   if($('main').inert)return;
   setStep(last[key]||steps[0]);
   if(matchMedia('(max-width:920px)').matches)$('.panel').scrollIntoView({block:'start'});
   else if($('main').getBoundingClientRect().top<nav.offsetHeight)$('main').scrollIntoView({block:'start'})
  };nav.append(b)
 }
 $('main').before(nav);
 const reflow=()=>document.documentElement.style.setProperty('--spacesHeight100',nav.offsetHeight+'px');
 new ResizeObserver(reflow).observe(nav);reflow();
 panel.className='card';panel.id='model100';panel.dataset.sec='model';
 panel.innerHTML=`<h2 translate="no" data-w100="select"></h2>
 <div id="sources100"></div>
 <div class="chooser100"><label for="gunMenu" translate="no" data-w100="model"></label><div></div></div>
 <div class="chooser100" id="variants100"><label for="skinMenu" translate="no" data-w100="skin"></label><div></div></div>
 <div id="recents100" translate="no"><span data-w100="recent"></span><div></div></div>
 <div id="quick100" translate="no"><span data-w100="fill"></span><button class="btn small" data-w100="plain"></button><button class="btn small" data-w100="a"></button></div>
 <label id="pref100" translate="no"><span data-w100="start"></span><select><option value="plain" data-w100="plain"></option><option value="a" data-w100="a"></option></select></label>
 <p class="note" translate="no" data-w100="shared"></p>
 <details id="import100"><summary translate="no" data-w100="advanced"></summary></details>`;
 $('.steps').after(panel);
 $('#sources100').append($('#catalog94'),$('#open80'));
 $('#model100 .chooser100 div').append($('#gunFind'),$('#gunMenu'));
 $('#variants100 div').append($('#skinFind'),$('#skinMenu'));
 $('#variants100').append($('#skinCount'));
 const file=$('#workshopPackFile');
 $('#import100').append(file.previousElementSibling,file,$('#workshopPackStatus'),$('#modules70'));
 $('#skinNote').hidden=true;
 const pref=$('#pref100 select');pref.value=firstFill100;
 pref.onchange=()=>{firstFill100=pref.value;try{localStorage.setItem(fillPreference100,firstFill100)}catch{}};
 const swap=document.createElement('button');swap.className='vbtn';swap.dataset.w100='choose';swap.translate=false;
 heading.id='active100';heading.translate=false;$('#guns').prepend(heading,swap);
 swap.onclick=()=>{nav.firstChild.click();$('#gunFind').focus()};
 const assign=document.createElement('div');assign.id='assign100';assign.translate=false;
 assign.innerHTML='<b></b><button class="btn small" data-w100="one"></button><button class="btn small" data-w100="all"></button>';
 $('#layersCard').prepend(assign);
 const fill=document.createElement('div');fill.id='fill100';fill.translate=false;
 fill.innerHTML='<small data-w100="fill"></small>'+['plain','a','b'].map(k=>'<button class="btn small" data-w100="'+k+'"></button>').join('');
 $('#zlist').after(fill);
 const [single,all]=assign.querySelectorAll('button');
 single.onclick=()=>fillZones100(act?'b':'a',true);all.onclick=()=>fillZones100(act?'b':'a');
 for(const b of $$('#fill100 button,#quick100 button'))b.onclick=()=>fillZones100(b.dataset.w100);
 const project=document.createElement('div');project.id='project100';project.className='card';project.dataset.sec='code';
 project.append($('#vaultOpen'),$('#launch90'));
 $('#sendCard').parentNode.insertBefore(project,$('[data-sec="code"]'));
 const lang=()=>{
  [panel,nav,assign,fill].forEach(labels100);swap.textContent=t100('choose');
  $('#gunFind').placeholder=t100('find');$('#skinFind').placeholder=t100('search');
  pref.value=firstFill100;studioRefresh100()
 };
 studioRefresh100=()=>{
  const step=state.step,key=Object.keys(groups).find(k=>groups[k].includes(step))||'model';
  last[key]=step;nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.w100===key&&!partUI.open)));
  const children=groups[key];$('.steps').hidden=children.length<2;
  for(const b of $$('.step'))b.hidden=!children.includes(b.dataset.step);
  $('.plate').hidden=key!=='look';$('#skinNote').hidden=true;
  const name=gunName();heading.textContent=name;
  if(recent[0]!==name){
   const at=recent.indexOf(name);if(at>=0)recent.splice(at,1);
   recent.unshift(name);recent.length=Math.min(6,recent.length);
   $('#recents100').hidden=recent.length<2;
   $('#recents100 div').replaceChildren(...recent.slice(1).map(n=>{
    const b=document.createElement('button');b.className='vbtn';b.textContent=n;b.onclick=()=>{
     const index=WS.guns.findIndex(g=>g.name===n);if(index<0)return;
     $('#gunFind').value='';$('#gunFind').oninput();$('#skinFind').value='';selectGun(index)
    };return b
   }))
  }
  const sm=$('#skinMenu');$('#variants100').hidden=sm.hidden;
  if(sm.options[0])sm.options[0].textContent=t100('standard');
  $('#skinFind').placeholder=t100('search');
  $('#skinCount').textContent=Array.from(sm.options).slice(1).filter(o=>!o.hidden).length+' / '+Math.max(0,sm.length-1);
  const f=step==='pb'?'b':'a';
  assign.querySelector('b').textContent=t100(f);
  single.textContent=t100('one')+' · '+tx90(['main','accent','detail','extra'][state.zone]);
  single.disabled=design.zones[state.zone].f===f;
  all.disabled=design.zones.every(z=>z.f===f);
  for(const b of $$('#fill100 button,#quick100 button'))b.setAttribute('aria-pressed',String(design.zones.every(z=>z.f===b.dataset.w100)))
 };
 $('#language60').addEventListener('change',lang);
 $('#skinFind').addEventListener('input',()=>studioRefresh100());
 $('#partsOpen').addEventListener('click',()=>studioRefresh100());
 $('#partsClose').addEventListener('click',()=>studioRefresh100());
 lang();setStep('model')
}
