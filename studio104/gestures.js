// A preview never owns history. Only a completed edit consumes redo.
let alpha104=null, opacityFrame=0, drag104=null;
function commitInk104(snapshot){
 paint.undo.push(snapshot);paint.redo.length=0;trimInk();
}
function finishAlpha104(commit){
 const change=alpha104;
 if(!change)return;
 alpha104=null;
 cancelAnimationFrame(opacityFrame);
 const changed=change.layer.opacity!==change.value;
 if(commit&&changed){commitInk104(change.before);markProject()}
 else change.layer.opacity=change.value;
 renderInk();showSurface();drawUV();
}
$('#inkAlpha').oninput=e=>{
 if(!paint.on||drag104)return;
 const layer=activeInk();
 if(!alpha104)alpha104={layer,value:layer.opacity,before:inkSnapshot()};
 layer.opacity=+e.target.value;
 $('#inkValue').textContent=layer.opacity+'%';
 cancelAnimationFrame(opacityFrame);
 opacityFrame=requestAnimationFrame(()=>{if(alpha104&&paint.on){showSurface();paintNote()}});
};
$('#inkAlpha').onchange=()=>finishAlpha104(true);
$('#inkAlpha').addEventListener('pointercancel',()=>finishAlpha104(false));
function cancelInk104(){
 if(!paint?.on)return false;
 if(alpha104){finishAlpha104(false);return true}
 if(!drag104)return false;
 const {layer,first,target}=drag104;
 drag104=null;
 const box=paint.box;
 paint.box=paint.last=paint.pend=null;
 cancelAnimationFrame(paint.raf);paint.raf=0;
 if(first)delete layer.mask;
 else if(box){
  const [x,y,r,b]=box;
  const ctx=target.getContext('2d');
  ctx.clearRect(x,y,r-x,b-y);
  ctx.drawImage(paint.back,x,y,r-x,b-y,x,y,r-x,b-y);
  projectImages.delete(target);
 }
 renderInk();showSurface();drawUV();
 return true;
}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&cancelInk104()){
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);
function startStroke104(){
 cancelInk104();
 const layer=activeInk();
 if(masking()&&layer.bypass)return;
 const first=masking()&&!layer.mask?inkSnapshot():null;
 if(first)layer.mask=mk(GT);
 const target=masking()?layer.mask:layer.canvas;
 drag104={layer,first,target};
 paint.c=target;
 const bx=paint.back.getContext('2d');
 bx.clearRect(0,0,GT,GT);bx.drawImage(target,0,0);
 paint.box=paint.last=null;
}
