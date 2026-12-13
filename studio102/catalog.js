const reasons102={
 source:['Missing file','Нет файла','Fichier absent','Datei fehlt','파일 없음'],
 hash:['File mismatch','Другая версия файла','Fichier différent','Datei weicht ab','파일 불일치'],
 shape:['Geometry unavailable','Нет геометрии','Géométrie absente','Geometrie fehlt','형상 없음'],
 image:['Texture error','Ошибка текстуры','Erreur de texture','Texturfehler','텍스처 오류'],
 gpu:['WebGL unavailable','WebGL недоступен','WebGL indisponible','WebGL nicht verfügbar','WebGL 사용 불가'],
 lost:['GPU context lost','Потеря связи с GPU','Contexte GPU perdu','GPU-Kontext verloren','GPU 연결 끊김'],
 render:['Render error','Ошибка отрисовки','Erreur de rendu','Renderfehler','렌더링 오류'],
 duplicate:['Duplicate name or ID','Повтор имени или ID','Nom ou ID en double','Name oder ID doppelt','이름 또는 ID 중복']
};
function reason102(error){
 const k=Object.hasOwn(reasons102,error?.message)?error.message:'render';
 return reasons102[k][lang60]
}
function conflicts102(g){
 return WS.guns.some(x=>(x.name===g.name||x.id===g.id)&&(x.name!==g.name||x.id!==g.id))
}
async function previewData102(r,model){
 let g=model(r);
 if(!g?.parts)g=importedModels.get(r.id)||(files94.has(r.id)?await read94(r,files94.get(r.id)):null);
 if(!g)throw Error('source');
 if(!g.parts?.length&&typeof g.geo==='string'){
  const shape=importedModels.get(g.geo);
  if(shape)g={...g,parts:shape.parts,pieces:shape.pieces,edge:shape.edge}
 }
 if(!g.parts?.length||!g.pieces?.length)throw Error('shape');
 if(!g.d)throw Error('image');
 return g
}
