from pathlib import Path
p=Path(__file__).resolve().parent
s=(p/'surface-reprojection-template.html').read_text(encoding='utf-8')
assert s.count('<!--SCRIPTS-->')==1
scripts='\n'.join((p/name).read_text(encoding='utf-8') for name in ['surface-reprojection.cjs','surface-reprojection-fixture.cjs','semantic-transfer.cjs','grouped-transfer.cjs','texture-quality.cjs','material-transfer.cjs','surface-reprojection-ui.js'])
assert '</script' not in scripts.lower()
(p/'surface-reprojection-lab.html').write_text(s.replace('<!--SCRIPTS-->','<script>'+scripts+'</script>'),encoding='utf-8')
print('Built standalone surface-reprojection-lab.html')
