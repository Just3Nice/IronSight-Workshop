# Import-local effect frames must not enter the global cache until commit.
# Retain existing published/pending entries without claiming their ownership.
change('''function decode93(src){
 if(frames93.has(src))return Promise.resolve(frames93.get(src));
 if(pending93.has(src))return pending93.get(src);''','''function decode93(src,staged104=null){
 const cache104=staged104?.frames||frames93,pending104=staged104?.pending||pending93;
 if(frames93.has(src))return Promise.resolve(frames93.get(src));
 if(pending93.has(src))return pending93.get(src);
 if(cache104.has(src))return Promise.resolve(cache104.get(src));
 if(pending104.has(src))return pending104.get(src);''')
change('''   for(let i=0;i<count;i++){const {image}=await decoder.decode({frameIndex:i});add(image,image.displayWidth,image.displayHeight,image.duration/1000,count);image.close()}''',
       '''   for(let i=0;i<count;i++){const {image}=await decoder.decode({frameIndex:i});try{add(image,image.displayWidth,image.displayHeight,image.duration/1000,count)}finally{image.close()}}''')
change(''' const data={frames,ms,fallback};frames93.set(src,data);return data
 })();pending93.set(src,p);p.then(()=>pending93.delete(src),()=>pending93.delete(src));return p''',
       ''' const data={frames,ms,fallback};cache104.set(src,data);return data
 })();pending104.set(src,p);p.then(()=>pending104.delete(src),()=>pending104.delete(src));return p''')
change('  const library101=await readBank101(data,byName);\n  for(const item',
       '  const library101=await readBank101(data,byName);\n  const stagedEffects104={frames:new Map(),pending:new Map()};\n  for(const item')
change('if(src)await decode93(src)\n  }\n  const full = await readSurfaces(data,byName);\n  return {library101, pictures, additions, full, known};',
       'if(src)await decode93(src,stagedEffects104)\n  }\n  const full = await readSurfaces(data,byName);\n  return {library101, pictures, additions, full, known, stagedEffects104};')
change('  const {library101,pictures,additions,full,known} = await prepareProject(data);',
       '  const {library101,pictures,additions,full,known,stagedEffects104} = await prepareProject(data);')
# Publish before design becomes visible to render callbacks. Track only the
# entries this transaction added; never delete previously owned or replaced
# values. Include the outer tab activation rollback journal.
change('  let committed104=false;\n  const previousGunLength104',
'''  let committed104=false;
  const publishedEffects104=new Map();
  const revertEffects104=()=>{
    for(const [src,value] of publishedEffects104)if(frames93.get(src)===value)frames93.delete(src);
    publishedEffects104.clear();
  };
  const previousGunLength104''')
change('  state.pendingPic = null;state.recipe70=null;\n  design = data.design;',
'''  state.pendingPic = null;state.recipe70=null;
  for(const [src,value] of stagedEffects104.frames)if(!frames93.has(src)){
    frames93.set(src,value);publishedEffects104.set(src,value);
  }
  design = data.design;''')
change('  if(activation104)activation104.revertCatalog=()=>{\n   for(const [index,previous] of previousSlots104){',
       '  if(activation104)activation104.revertCatalog=()=>{\n   revertEffects104();\n   for(const [index,previous] of previousSlots104){')
change('  } catch (error) {\n    if(committed104){',
       '  } catch (error) {\n    revertEffects104();\n    if(committed104){')
