#!/usr/bin/env python3
"""Convert guns/*.js catalog wrappers to the JSON files expected by Workshop 0.92."""
from __future__ import annotations
import argparse, json, re
from pathlib import Path

CATALOG_RE = re.compile(r"^\s*window\.workshopCatalogModel\((.*)\);\s*$", re.S)
CUSTOM_RE = re.compile(r'window\.WORKSHOP_CUSTOM_MODELS\["[^"]+"\]\s*=\s*(\{.*?\})\s*;', re.S)

def extract(path: Path) -> dict:
    source = path.read_text(encoding='utf-8')
    match = CUSTOM_RE.search(source) if path.name == 'custom-qbz95-ice-final.js' else CATALOG_RE.match(source)
    if not match: raise ValueError(f'Unknown wrapper: {path}')
    value = json.loads(match.group(1))
    if not isinstance(value, dict): raise ValueError(f'Expected object: {path}')
    return value

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('guns_dir', type=Path)
    ap.add_argument('-o', '--output-dir', type=Path, required=True)
    args = ap.parse_args()
    out = args.output_dir
    out.mkdir(parents=True, exist_ok=True)
    index = []
    count = 0
    for source in sorted(args.guns_dir.glob('*.js')):
        payload = extract(source)
        asset_id = payload.get('id') or source.stem
        if not re.fullmatch(r'[a-z0-9_-]{1,64}', asset_id):
            raise SystemExit(f'Unsafe asset id {asset_id!r} in {source}')
        target = out / f'{asset_id}.json'
        if target.exists(): raise SystemExit(f'Duplicate output path: {target}')
        target.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        index.append({'id': asset_id, 'name': payload.get('name') or source.stem,
                      'category': payload.get('cat'), 'base_id': payload.get('base_id'),
                      'variant': payload.get('variant'), 'source_file': source.name})
        count += 1
    (out / 'index.json').write_text(json.dumps({'v': 1, 'guns': index}, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Converted {count} catalog files into {out}; wrote index.json')

if __name__ == '__main__': main()