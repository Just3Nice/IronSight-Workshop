#!/usr/bin/env python3
"""Build a metadata-only Asset Library manifest from IronSight guns/*.js files."""
from __future__ import annotations
import argparse, json, re
from pathlib import Path

CATALOG_RE = re.compile(r"^\s*window\.workshopCatalogModel\((.*)\);\s*$", re.S)
CUSTOM_RE = re.compile(r'window\\.WORKSHOP_CUSTOM_MODELS\\["[^"]+"\\]\\s*=\\s*(\\{.*?\\})\\s*;', re.S)

def extract_payload(path: Path) -> dict:
    text = path.read_text(encoding='utf-8')
    match = CUSTOM_RE.search(text) if path.name == 'custom-qbz95-ice-final.js' else CATALOG_RE.match(text)
    if not match: raise ValueError(f'Unsupported catalog wrapper: {path}')
    value = json.loads(match.group(1))
    if not isinstance(value, dict): raise ValueError(f'Expected JSON object: {path}')
    return value

def mime_of_data_url(value):
    if not isinstance(value, str): return None
    match = re.match(r'data:([^;,]+)', value)
    return match.group(1) if match else None

def make_record(path: Path, root: Path) -> dict:
    data = extract_payload(path)
    parts = data.get('parts') or []
    is_variant = bool(data.get('base_id') or data.get('base') or data.get('variant'))
    return {
        'id': data.get('id') or path.stem, 'name': data.get('name') or path.stem,
        'source_file': path.relative_to(root).as_posix(),
        'record_type': 'variant' if is_variant else 'base_model',
        'base_id': data.get('base_id'), 'base_name': data.get('base'),
        'variant': data.get('variant'), 'category': data.get('cat'),
        'part_count': len(parts),
        'vertex_count': parts[0].get('n') if parts and isinstance(parts[0], dict) else None,
        'piece_count': len(data.get('pieces') or []),
        'has_diffuse': bool(data.get('d')), 'diffuse_mime': mime_of_data_url(data.get('d')),
        'has_mask': bool(data.get('m')), 'mask_mime': mime_of_data_url(data.get('m')),
        'has_edge': bool(data.get('edge')), 'edge_mime': mime_of_data_url(data.get('edge')),
        'has_normal_map': bool(data.get('nm')), 'has_geo': bool(data.get('geo')),
        'nebula': bool(data.get('nebula', False)),
    }

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('guns_dir', type=Path)
    parser.add_argument('-o', '--output', type=Path, default=Path('assets/weapon-manifest.json'))
    args = parser.parse_args()
    root = args.guns_dir.parent
    records = [make_record(p, root) for p in sorted(args.guns_dir.glob('*.js'))]
    ids = [r['id'] for r in records]
    duplicates = sorted({x for x in ids if ids.count(x) > 1})
    if duplicates: raise SystemExit(f'Duplicate asset IDs: {duplicates}')
    base_ids = {r['id'] for r in records if r['record_type'] == 'base_model'}
    unresolved = sorted({r['base_id'] for r in records if r['record_type'] == 'variant' and r['base_id'] not in base_ids})
    manifest = {'schema_version': 1, 'generated_by': 'tools/build_weapon_manifest.py',
        'source': 'guns/*.js', 'asset_count': len(records),
        'summary': {'base_models': sum(r['record_type']=='base_model' for r in records),
                    'variants': sum(r['record_type']=='variant' for r in records),
                    'unresolved_base_ids': unresolved}, 'assets': records}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Wrote {len(records)} records to {args.output}')
    print(f"Base models: {manifest['summary']['base_models']}; variants: {manifest['summary']['variants']}")
    if unresolved: print('WARNING: unresolved base IDs: '+', '.join(unresolved))

if __name__ == '__main__': main()