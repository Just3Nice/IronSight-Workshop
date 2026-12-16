# Keep the bounded cache policy separate from the import transaction code.
change('function decode93(src,staged104=null){',(here/'effect-cache-budget.js').read_text()+'\nfunction decode93(src,staged104=null){')
change(''' if(frames93.has(src))return Promise.resolve(frames93.get(src));
 if(pending93.has(src))return pending93.get(src);
 if(cache104.has(src))return Promise.resolve(cache104.get(src));
 if(pending104.has(src))return pending104.get(src);''',''' if(cache104.has(src))return Promise.resolve(staged104?cache104.get(src):touchEffect104(src));
 if(frames93.has(src))return Promise.resolve().then(()=>stageEffect104(staged104,src,frames93.get(src)));
 if(pending93.has(src))return pending93.get(src).then(value=>staged104?stageEffect104(staged104,src,value):value);
 if(pending104.has(src))return pending104.get(src);''')
# Avoid racing a global cache deletion between the check and staged ownership.
change('if(frames93.has(src))return Promise.resolve().then(()=>stageEffect104(staged104,src,frames93.get(src)));',
       'if(frames93.has(src)){const value=frames93.get(src);return Promise.resolve().then(()=>stageEffect104(staged104,src,value))}')
change('const data={frames,ms,fallback};cache104.set(src,data);return data',
       'const data={frames,ms,fallback};return staged104?stageEffect104(staged104,src,data):admitEffect104(src,data)')
change('const a=frames93.get(src);if(!a){decode93(src).catch(()=>{});return}',
       'const a=touchEffect104(src);if(!a){if((retryEffect104.get(src)||0)<=performance.now())decode93(src).catch(()=>retryEffectLater104(src));return}')
# Plan before any live changes. Recheck at publication because selectGun can await.
# Retain old pinned frames while transitioning, to keep rollback deterministic.
change('  stopPaint();\n  const prior104=', '  effectPlan104(stagedEffects104.frames,effectPins104());\n  stopPaint();\n  const prior104=')
change('  const publishedEffects104=new Map();','  const publishedEffects104=new Map(),evictedEffects104=new Map();')
change('    publishedEffects104.clear();','''    publishedEffects104.clear();
    // Restore optional evicted records only when the bounded cache still fits.
    // Active old-design entries were protected throughout the transaction.
    for(const [src,value] of evictedEffects104)if(!frames93.has(src)){
      frames93.set(src,value);if(!effectFits104(frames93))frames93.delete(src)
    }
    evictedEffects104.clear();''')
change('''  for(const [src,value] of stagedEffects104.frames)if(!frames93.has(src)){
    frames93.set(src,value);publishedEffects104.set(src,value);
  }''','''  const effectAdmission104=effectPlan104(stagedEffects104.frames,effectPins104());
  for(const [src,value] of effectAdmission104.removed)if(frames93.get(src)===value){
    frames93.delete(src);evictedEffects104.set(src,value)
  }
  for(const [src,value] of stagedEffects104.frames)if(!frames93.has(src)){
    frames93.set(src,value);publishedEffects104.set(src,value);
  }''')
# An evicted first frame may still be owned by PICS. Do not resize or mutate
# canvas objects; ordinary reachability releases unused frame storage.
