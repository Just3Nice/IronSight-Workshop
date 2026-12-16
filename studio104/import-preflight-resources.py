# Keep preflight images local until the live project is committed.
# Reuse already-cached live sources without publishing newly decoded models
# into the global cache on cancellation or late decoder failure.
change('async function readSurfaces(data,byName) {','''async function readSurfaces(data,byName) {
  const localImages104=new Map();
  function baseImage104(src){
    if(!localImages104.has(src))localImages104.set(src,imgCache.get(src)||decodeProjectImage(src));
    return localImages104.get(src);
  }''')
change('const base = record.base ? await projectCanvas(record.base,GT) : await cachedImg(model.d);',
       'const base = record.base ? await projectCanvas(record.base,GT) : await baseImage104(model.d);')
change('s.original90=await cachedImg(model.d);s.alpha90=', 's.original90=await baseImage104(model.d);s.alpha90=')
# Ask before expensive decoding when the direct replacement path already knows
# there are unsaved changes. If the editor changes while awaiting preparation,
# require consent for the new edits as well.
change('''async function openProject(data,tab=false,activation104=null) {
  const {library101,pictures,additions,full,known} = await prepareProject(data);
  if (!tab && projectDirty && !confirm('Открыть проект и заменить текущие правки? Сохраните нужные изменения в файл перед заменой.')) return false;''',
'''async function openProject(data,tab=false,activation104=null) {
  const approve104=()=>confirm('Открыть проект и заменить текущие правки? Сохраните нужные изменения в файл перед заменой.');
  const initialDirty104=projectDirty,revision104=projectRevision,design104=design,gun104=state.gun;
  if(!tab&&initialDirty104&&!approve104())return false;
  const {library101,pictures,additions,full,known} = await prepareProject(data);
  if(!tab&&projectDirty&&(!initialDirty104||projectRevision!==revision104||design!==design104||state.gun!==gun104)&&!approve104())return false;''')
