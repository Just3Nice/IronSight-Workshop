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
    guns = []
    variants = []
    count = 0
    for source in sorted(args.guns_dir.glob('*.js')):
        payload = extract(source)
        asset_id = payload.get('id') or source.stem
        if not re.fullmatch(r'[a-z0-9_-]{1,64}', asset_id):
            raise SystemExit(f'Unsafe asset id {asset_id!r} in {source}')
        target = out / f'{asset_id}.json'
        if target.exists(): raise SystemExit(f'Duplicate output path: {target}')
        target.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        entry = {'id': asset_id, 'name': payload.get('name') or source.stem,
                 'cat': payload.get('cat') or 'Other', 'base_id': payload.get('base_id'),
                 'variant': payload.get('variant'), 'maskless': payload.get('maskless') is True,
                 'source_file': source.name}
        (variants if payload.get('base_id') or payload.get('base') or payload.get('variant') else guns).append(entry)
        count += 1
    index = {'v': 1, 'guns': guns, 'variants': variants}
    (out / 'index.json').write_text(json.dumps(index, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Converted {count} catalog files into {out}; wrote {len(guns)} guns and {len(variants)} variants to index.json')

if __name__ == '__main__': main()