from pathlib import Path
import json,re
p=Path(__file__).resolve().parent
s=(p/'surface-reprojection-template.html').read_text(encoding='utf-8')
assert s.count('<!--SCRIPTS-->')==1
scripts='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','surface-reprojection-fixture.cjs','semantic-transfer.cjs','grouped-transfer.cjs','texture-quality.cjs','material-transfer.cjs','bake-worker-client.js','anchor-picker.cjs','transfer-snapshot.cjs','height16-review-budget.cjs'])
worker='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','texture-quality.cjs','material-transfer.cjs','bake-worker.js'])
review='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','texture-quality.cjs'])
review+='\nconst reviewModules={"./surface-reprojection.cjs":Reprojection104,"./texture-quality.cjs":TextureQuality104};\nconst reviewRequire=name=>{if(!(name in reviewModules))throw Error("Missing review module "+name);return reviewModules[name]};\n'
for name in ['height16-review-budget.cjs','relief-strength-fit.cjs','part-height-gradient-audit.cjs','height-poisson-preview.cjs','height-quantization-audit.cjs','height16-preview.cjs','height16-review.cjs','height16-layer-compositor.cjs','height16-review-material.cjs','height16-stack-review.cjs']:
    review+='\nreviewModules['+json.dumps('./'+name)+']=(function(require){const module={exports:{}};\n'+(p/name).read_text(encoding='utf-8')+'\nreturn module.exports})(reviewRequire);\n'
review+='\nself.onmessage=e=>{const {id,args}=e.data;try{const out=args[0].stack===true?reviewModules["./height16-stack-review.cjs"].reviewHeightStack(args[0]):reviewModules["./height16-review.cjs"].reviewHeight16(args[0]);const transfer=out.mask?[out.mask.buffer,out.original.buffer,out.restored.buffer]:[];if(out.pbr)transfer.push(out.pbr.atlas.buffer,out.pbr.sidecar.buffer);self.postMessage({id,type:"result",out},transfer)}catch(err){self.postMessage({id,type:"error",message:String(err.message||err)})}};'
scripts+='\nconst HEIGHT_REVIEW_WORKER_SOURCE='+json.dumps(review)+';\n'
# Dedicated lazy CommonJS loader: supports cyclic local dependencies without
# pulling browser globals or Node-only APIs into the chart worker.
chart_modules={}
def chart_collect(name):
    if name in chart_modules: return
    assert re.fullmatch(r'[a-z0-9-]+\.cjs',name),name
    text=(p/name).read_text(encoding='utf-8')
    chart_modules[name]=text
    for dep in re.findall(r"require\(['\"]\./([a-z0-9-]+\.cjs)['\"]\)",text):
        chart_collect(dep)
chart_collect('chart-preview-worker.cjs')
chart_worker="'use strict';\nconst factories=Object.create(null),cache=Object.create(null);\n"
for name,body in chart_modules.items():
    chart_worker+='factories['+json.dumps('./'+name)+']=function(require,module,exports){\n'+body+'\n};\n'
chart_worker+="""
function localRequire(name){
 if(cache[name])return cache[name].exports;
 if(!factories[name])throw Error('Unsupported chart worker module '+name);
 const module={exports:{}};cache[name]=module;
 try{factories[name](localRequire,module,module.exports);return module.exports}catch(e){delete cache[name];throw e}
}
const dispatch=localRequire('./chart-preview-worker.cjs').createChartPreviewProtocol();
self.onmessage=e=>{
 const {id}=e.data;
 try{
  const out=dispatch(e.data),p=out.preview,transfer=p?[p.rgba.buffer,p.pbr.atlas.buffer,p.pbr.sidecar.buffer]:[];
  self.postMessage({id,out},transfer);
 }catch(err){self.postMessage({id,error:String(err.message||err)})}
};
"""
scripts+='\nconst CHART_PREVIEW_WORKER_SOURCE='+json.dumps(chart_worker)+';\n'
scripts+='\nconst BAKE_WORKER_SOURCE='+json.dumps(worker)+';\n'+(p/'height16-color-review.js').read_text(encoding='utf-8')+'\n'+(p/'height16-pbr-view.js').read_text(encoding='utf-8')+'\n'+(p/'surface-reprojection-ui.js').read_text(encoding='utf-8')+'\n'+(p/'chart-preview-ui.js').read_text(encoding='utf-8')
assert '</script' not in scripts.lower()
(p/'surface-reprojection-lab.html').write_text(s.replace('<!--SCRIPTS-->','<script>'+scripts+'</script>'),encoding='utf-8')
print('Built standalone surface-reprojection-lab.html')
