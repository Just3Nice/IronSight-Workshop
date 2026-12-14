'use strict';
// Opt-in panel in the integrated transfer lab; never calls native staging.
(()=>{
 const panel=document.createElement('section');panel.id='chartPreviewPanel104';
 panel.innerHTML='<h2>UV chart PBR — экспериментальный просмотр</h2><p>Подтвердите пары UV-островов вручную. Только предпросмотр, без изменения скина. Вне выбранного участка — нейтральный фон.</p><button id="chartInspect104">Показать острова выбранной детали</button><label>Источник<select id="chartSource104"></select></label><label>Цель<select id="chartTarget104"></select></label><label>Разрешение<select id="chartSize104"><option>128</option><option>256</option><option>512</option><option>1024</option><option>2048</option></select></label><label>Рельеф<select id="chartRelief104"><option value="strict">Строгий</option><option value="corrected-preview">Коррекция (эксп.)</option></select></label><label>Точность<select id="chartPrecision104"><option value="nearest">Height16</option><option value="component-phase">Height16 фазовый</option><option value="hybrid24">Height16/24 гибрид</option></select></label><label>Основание подтверждения<input id="chartEvidence104" maxlength="512"></label><label><input id="chartConfirm104" type="checkbox">Подтверждаю эту пару</label><button id="chartAdd104">Добавить задание</button><pre id="chartJobs104"></pre><div id="chartMaps104"></div><button id="chartStart104">Начать пакет</button><button id="chartRead104">Следующий предпросмотр / повторить</button><button id="chartSkip104">Пропустить отказ</button><button id="chartCancel104">Сбросить / отменить</button><p id="chartStatus104" role="status" aria-live="polite"></p><label>Освещение<select id="chartView104"><option value="pbr8">Исходный Height8</option><option value="pbr16">Восстановленный рельеф</option></select></label><label>Угол<input id="chartAngle104" type="range" min="-3.14" max="3.14" step=".05" value="0"></label><label>Сила<input id="chartStrength104" type="range" min="0" max="255" value="128"></label><canvas id="chartCanvas104" width="480" height="320"></canvas><pre id="chartReport104"></pre>';
 q('heightStackPanel104').after(panel);
 const get=id=>q('chart'+id+'104'),kinds=['baseColor','workshopNormal','height','roughness','metallic','ao'];
 let worker=null,url=null,seq=0,pending=null,inspected=null,jobs=[],current=null,status=null,previewResult=null,busy=false,started=false,generation=0;
 const setStatus=(s,state)=>{get('Status').textContent=s;get('Status').dataset.result=state};
 const dispose=()=>{if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);worker=url=null;if(pending){const p=pending;pending=null;p.reject(new Error('Preview cancelled'))}};
 function request(command,args){
  if(pending)throw Error('Chart worker busy');
  if(!worker){
   url=URL.createObjectURL(new Blob([CHART_PREVIEW_WORKER_SOURCE],{type:'text/javascript'}));
   try{worker=new Worker(url)}catch(e){URL.revokeObjectURL(url);url=null;throw e}
   worker.onmessage=e=>{if(pending&&e.data.id===pending.id){const p=pending;pending=null;e.data.error?p.reject(Error(e.data.error)):p.resolve(e.data.out)}};
   worker.onerror=e=>{const p=pending;pending=null;dispose();if(p)p.reject(Error(e.message||'Chart worker failed'))};
   worker.onmessageerror=()=>{const p=pending;pending=null;dispose();if(p)p.reject(Error('Chart worker message failed'))};
  }
  return new Promise((resolve,reject)=>{const id=++seq;pending={id,resolve,reject};try{worker.postMessage({id,command,args})}catch(e){pending=null;reject(e)}});
 }
 function maps(){return [baseChannel(),...channels]}
 function fillMaps(){
  const root=get('Maps');root.replaceChildren();
  for(const kind of kinds){const label=document.createElement('label'),select=document.createElement('select');label.textContent=kind;select.id='chartMap104-'+kind;const options=maps().filter(m=>m.kind===kind);select.replaceChildren(...options.map(m=>new Option(m.id,m.id)));if(!options.length)select.append(new Option('Нет карты',''));label.append(select);root.append(label)}
 }
 function chosen(){const list=maps();return kinds.map(k=>{const id=q('chartMap104-'+k)?.value,m=list.find(x=>x.id===id&&x.kind===k);if(!m)throw Error('Требуется карта '+k);return m})}
 function draw(){
  if(!previewResult)return;
  try{HeightPbrView104.draw(get('Canvas'),target,new Uint8Array([90,100,110,255]),1,1,previewResult,get('View').value,+get('Angle').value,[],null,false,+get('Strength').value)}
  catch(e){setStatus('WebGL: '+e.message,'error')}
 }
 function sync(){
  const open=!busy&&!started;get('Inspect').disabled=!open;get('Add').disabled=!open||!inspected||jobs.length>=32;
  get('Start').disabled=!open||!jobs.length;get('Read').disabled=busy||!current;
  get('Skip').disabled=busy||!current||status?.last?.id!==current.id;
  get('Jobs').textContent=jobs.map(j=>j.id+' · '+j.selection[0].sourceChart+' → '+j.selection[0].targetChart+' · '+j.size+' · '+j.quantizationMode).join('\n');
  for(const id of ['Source','Target','Size','Relief','Precision','Confirm','Evidence'])get(id).disabled=!open;
 }
 function clearView(){previewResult=null;const canvas=get('Canvas'),had=!!canvas._pbrState;HeightPbrView104.dispose(canvas);const gl=had?canvas.getContext('webgl',{alpha:true,preserveDrawingBuffer:true}):null;if(gl){gl.clearColor(.08,.1,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}get('Report').textContent=''}
 function reset(){generation++;dispose();busy=started=false;inspected=null;jobs=[];current=status=null;get('Source').replaceChildren();get('Target').replaceChildren();get('Confirm').checked=false;get('Evidence').value='';clearView();fillMaps();setStatus('Выберите подтверждённую деталь и UV-острова.','idle');sync()}
 globalThis.resetChartPreview104=reset;
 async function task(fn){if(busy)return;const g=generation;busy=true;setStatus('Вычисление…','running');sync();try{await fn(()=>g===generation)}catch(e){if(g===generation)setStatus(String(e.message||e),'error')}finally{if(g===generation){busy=false;sync()}}}
 get('Inspect').onclick=()=>task(async valid=>{
  if(sourceColumns104!==1||targetColumns104!==1)throw Error('Поддерживается только один UV-столбец');
  const result=await request('inspect',{source,target,plan:history.get(),targetPart:q('targetPart').value});if(!valid())return;
  inspected=result;for(const [id,list] of [['Source',result.sources],['Target',result.targets]])get(id).replaceChildren(...list.map(r=>new Option('#'+r.id+' · '+r.part+' · '+r.triangles+' тр.',String(r.id))));
  get('Confirm').checked=false;setStatus('Острова загружены. Проверьте пару и подтвердите её.','ready');
 });
 for(const id of ['Source','Target'])get(id).onchange=()=>{get('Confirm').checked=false};
 get('Add').onclick=()=>{try{
  if(!inspected||!get('Confirm').checked||!get('Evidence').value.trim())throw Error('Требуется подтверждение и основание');
  const s=inspected.sources.find(r=>String(r.id)===get('Source').value),t=inspected.targets.find(r=>String(r.id)===get('Target').value);if(!s||!t)throw Error('Выберите острова');
  jobs.push({id:'chart-'+(jobs.length+1),size:+get('Size').value,reliefMode:get('Relief').value,quantizationMode:get('Precision').value,selection:[{sourcePart:s.part,targetPart:t.part,sourceChart:s.id,targetChart:t.id,sourceFirstTriangle:s.firstTriangle,targetFirstTriangle:t.firstTriangle,binding:inspected.binding,confirmed:true,evidence:get('Evidence').value.trim()}]});
  get('Confirm').checked=false;setStatus('Добавлено заданий: '+jobs.length,'ready');sync()
 }catch(e){setStatus(e.message,'error')}};
 get('Start').onclick=()=>task(async valid=>{
  chosen();const r=await request('start',{source,target,plan:history.get(),jobs});if(!valid())return;started=true;status=r.status;current=r.current;setStatus('Пакет готов: '+status.total+' заданий.','ready');
 });
 function receive(r){status=r.status;current=r.current;setStatus((r.reason?'Отказ: '+r.reason:'Готово')+' · '+status.next+'/'+status.total,r.reason?'refused':'passed');}
 get('Read').onclick=()=>task(async valid=>{
  const selected=chosen();clearView();setStatus('Вычисление…','running');
  const r=await request('read',{id:current.id,channels:selected});if(!valid())return;receive(r);get('Report').textContent=JSON.stringify({queue:r.status,report:r.report},null,2);previewResult=r.preview;draw();
 });
 get('Skip').onclick=()=>task(async valid=>{const r=await request('skip',{id:current.id});if(!valid())return;receive(r);clearView();get('Report').textContent=JSON.stringify(r.status,null,2)});
 get('Cancel').onclick=reset;for(const id of ['View','Angle','Strength'])get(id).oninput=draw;
 window.addEventListener('pagehide',()=>{generation++;dispose();HeightPbrView104.dispose(get('Canvas'))},{once:true});reset();
})();
