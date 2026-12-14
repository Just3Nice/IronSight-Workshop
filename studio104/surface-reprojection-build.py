from pathlib import Path
import json
p=Path(__file__).resolve().parent
s=(p/'surface-reprojection-template.html').read_text(encoding='utf-8')
assert s.count('<!--SCRIPTS-->')==1
scripts='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','surface-reprojection-fixture.cjs','semantic-transfer.cjs','grouped-transfer.cjs','texture-quality.cjs','material-transfer.cjs','bake-worker-client.js','anchor-picker.cjs','transfer-snapshot.cjs'])
worker='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','texture-quality.cjs','material-transfer.cjs','bake-worker.js'])
scripts+='\nconst BAKE_WORKER_SOURCE='+json.dumps(worker)+';\n'+(p/'surface-reprojection-ui.js').read_text(encoding='utf-8')
assert '</script' not in scripts.lower()
(p/'surface-reprojection-lab.html').write_text(s.replace('<!--SCRIPTS-->','<script>'+scripts+'</script>'),encoding='utf-8')
print('Built standalone surface-reprojection-lab.html')
