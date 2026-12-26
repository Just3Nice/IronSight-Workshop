"""Sync the shared archive reader and embed Project Check inside Start.html."""
import pathlib
import sys
base = pathlib.Path(__file__).resolve().parents[1]
archive = (base/'dev/archive.js').read_text(encoding='utf-8').strip()
check_only = '--check' in sys.argv


def slot(data, name, body):
    start, end = f'<!-- {name} BEGIN -->', f'<!-- {name} END -->'
    if data.count(start) != 1 or data.count(end) != 1:
        raise ValueError(f'Missing or duplicate {name} slot')
    return data.split(start)[0] + start + '\n' + body + '\n' + end + data.split(end)[-1]


for page in ('ProjectCheck.html', 'Start.html'):
    p = base/page
    data = p.read_text(encoding='utf-8')
    new = slot(data, 'ARCHIVE', '<script>\n' + archive + '\n</script>')
    if page == 'ProjectCheck.html':
        start, end = '// MAP BEGIN', '// MAP END'
        assert new.count(start) == new.count(end) == 1
        code = [new.split(start)[0]+start]
        for relative in ('lab/schema.js', 'map-check.js', 'skin-check.js', 'series.js'):
            code.append((base/'dev'/relative).read_text(encoding='utf-8').strip())
        new = '\n'.join(code+[end+new.split(end)[1]])
        layout = '<style>' + new.split('<style>',1)[1].split('<!-- ARCHIVE BEGIN -->')[0].strip()
        layout = layout.replace('body{', ':host{display:block;',1)
        layout = layout.replace('padding:4vh 5vw', 'padding:0',1)
        code = new.split('<!-- ARCHIVE END -->')[1].split('<script>')[1].split('projectChecker(document);')[0]
        assert 'function projectChecker(root)' in code and '</script>' not in code
        template = '<template id="checkTemplate">\n' + layout + '\n</template>\n<script>' + code + '</script>'
    else:
        new = slot(new, 'CHECKER', template)
    if check_only and new != data:
        raise ValueError(f'{page}: run python dev/bundle.py')
    if new != data:
        p.write_text(new,encoding='utf-8')
