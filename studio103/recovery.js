// All GL objects, extensions, RAFs and input handlers belong to one generation.
function viewer103(){
 const canvas=$('#gl'),api={mode:'view',onTap:null,onPaintStart:null,onPaint:null,onHover:null};
 let cycle=new AbortController(),lastView=null;
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  lastView=api.camera?.()||lastView;
  cycle.abort();
  $('#noGL').hidden=false;
 });
 canvas.addEventListener('webglcontextrestored',async()=>{
  const current=cycle=new AbortController();
  try{
   create103(api,current.signal);
   if(!api.online103)throw Error('WebGL');
   const i=state.gun;
   const ok=await api.setGun(i);
   if(current.signal.aborted)return;
   if(ok&&i===state.gun){
    api.setZones(zmapFor(i),i);
    if(lastView)api.restoreCamera(lastView)
   }
   showSurface();zoneUniforms();api.setZoneView(state.step==='zones'&&state.zoneView);
   api.spin($('#spinBtn').getAttribute('aria-pressed')==='true');
   api.setBake(bk);requestBake(true);api.dirty();
   $('#noGL').hidden=true
  }catch(error){
   if(current.signal.aborted)return;
   $('#glLoading').hidden=true;$('#noGL').hidden=false;
   console.warn('WebGL restore',error)
  }
 });
 return create103(api,cycle.signal)
}
const viewer=viewer103();
function create103(api,signal){
  const cv=$('#gl');
  api.online103=false;
  const listen=(type,callback,options)=>cv.addEventListener(type,callback,{...options,signal});
}
