#!/usr/bin/env python3
"""Convert IronSight guns.zip into JSON assets expected by Workshop 0.92."""
from __future__ import annotations
import argparse, hashlib, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path, PurePosixPath

STD=re.compile(r"^\s*window\.workshopCatalogModel\((.*)\);\s*$",re.S)
CUSTOM=re.compile(r'window\.WORKSHOP_CUSTOM_MODELS\["[^"]+"\]\s*=\s*(\{.*?\})\s*;',re.S)
GUN_INDEX=re.compile(r"const\s+GUN_INDEX\s*=\s*(\{.*?\})\s*;",re.S)
SAFE=re.compile(r"^[a-z0-9_-]{1,64}$")
GEO_KEYS=("parts","pieces","edge")

def write_json(path,obj,overwrite):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists() and not overwrite: raise FileExistsError(str(path)+" exists; use --overwrite")
    tmp=path.with_suffix(path.suffix+".tmp")
    tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    tmp.replace(path)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source-zip",type=Path,required=True)
    ap.add_argument("--output-root",type=Path,required=True)
    ap.add_argument("--editor-html",type=Path)
    ap.add_argument("--overwrite",action="store_true")
    a=ap.parse_args()

    editor={}
    if a.editor_html:
        text=a.editor_html.read_text(encoding="utf-8")
        m=GUN_INDEX.search(text)
        if not m: raise ValueError("GUN_INDEX not found in editor HTML")
        editor={g["id"]:{"name":g["name"],"cat":g.get("cat") or "Other"} for g in json.loads(m.group(1)).get("guns",[]) if g.get("id")}

    items=[]; ids=set(); geos=defaultdict(list)
    with zipfile.ZipFile(a.source_zip) as z:
        bad=z.testzip()
        if bad: raise ValueError("Corrupt ZIP entry: "+bad)
        for info in z.infolist():
            name=info.filename.replace("\\","/")
            p=PurePosixPath(name)
            if info.is_dir() or not name.startswith("guns/") or not name.lower().endswith(".js"): continue
            if ".." in p.parts or p.is_absolute(): raise ValueError("Unsafe archive path: "+name)
            raw=z.read(info)
            text=raw.decode("utf-8-sig")
            m=CUSTOM.search(text) or STD.match(text)
            if not m: raise ValueError("Unsupported JS wrapper: "+name)
            obj=json.loads(m.group(1))
            asset_id=obj.get("id") or p.stem
            if not isinstance(asset_id,str) or not SAFE.fullmatch(asset_id): raise ValueError("Invalid ID in "+name)
            if asset_id in ids: raise ValueError("Duplicate ID: "+asset_id)
            ids.add(asset_id)
            label=obj.get("name") or asset_id
            base_id=obj.get("base_id");base_name=obj.get("base");variant=obj.get("variant")
            relation="explicit" if (base_id or base_name or variant) else "base-model"
            if not (base_id or base_name or variant):
                for candidate,meta in sorted(editor.items(),key=lambda x:len(x[1]["name"]),reverse=True):
                    bn=meta["name"]
                    if label.startswith(bn+" · "):
                        base_id,base_name,variant,relation=candidate,bn,label[len(bn)+3:].strip(),"name-inferred";break
                    prefix=bn+" ("
                    if label.startswith(prefix) and label.endswith(")"):
                        base_id,base_name,variant,relation=candidate,bn,label[len(prefix):-1].strip(),"name-inferred";break
            is_variant=bool(base_id or base_name or variant)
            cat=obj.get("cat") or editor.get(base_id or asset_id,{}).get("cat") or "Other"
            if isinstance(obj.get("geo"),str):
                if not re.fullmatch(r"geo-[a-z0-9]{6,32}",obj["geo"]): raise ValueError("Bad geo ref in "+name)
                geos[obj["geo"]].append((name,obj))
            parts=obj.get("parts") or []
            record={"id":asset_id,"name":label,"type":"weapon-skin" if is_variant else "weapon-model",
                "category":"skins" if is_variant else "weapons","sourceGame":"ironsight",
                "source":{"file":name,"baseId":base_id,"baseName":base_name,"variantName":variant,"relationship":relation,"permission":"review-required"},
                "files":{"payload":"guns/"+asset_id+".json","preview":None},"format":"workshop-catalog-json",
                "parts":len(parts),"vertices":sum(int(x.get("n") or 0) for x in parts if isinstance(x,dict)),
                "pieces":len(obj.get("pieces") or []),
                "textures":{"diffuse":bool(obj.get("d")),"mask":bool(obj.get("m")),"edge":bool(obj.get("edge")),"normal":bool(obj.get("nm"))},
                "dependencies":[obj["geo"]] if isinstance(obj.get("geo"),str) else [],
                "status":"parsed-not-browser-verified","sourceSha256":hashlib.sha256(raw).hexdigest()}
            items.append((obj,record,is_variant,cat))

    shapes={}
    for geo_id,members in geos.items():
        first=members[0][1]
        for src,obj in members[1:]:
            for key in GEO_KEYS:
                if json.dumps(obj.get(key),sort_keys=True,separators=(",",":")) != json.dumps(first.get(key),sort_keys=True,separators=(",",":")):
                    raise ValueError("Conflicting "+key+" for "+geo_id+" in "+src)
        if any(not first.get(key) for key in GEO_KEYS): raise ValueError("Incomplete geometry "+geo_id)
        shapes[geo_id]={"name":geo_id,"parts":first["parts"],"pieces":first["pieces"],"edge":first["edge"],"sourceGeometry":True}

    base=[];variants=[];base_ids={r["id"] for _,r,v,_ in items if not v}
    for obj,record,is_variant,cat in items:
        payload=dict(obj)
        if isinstance(payload.get("geo"),str):
            for key in GEO_KEYS: payload.pop(key,None)
        write_json(a.output_root/record["files"]["payload"],payload,a.overwrite)
        if is_variant:
            variants.append({"id":record["id"],"name":record["name"],"cat":cat,"base_id":record["source"]["baseId"],
                "variant":record["source"]["variantName"] or record["name"],"maskless":obj.get("maskless") is True})
        else: base.append({"id":record["id"],"name":record["name"],"cat":cat,"builtin":False})
    for geo_id,shape in shapes.items(): write_json(a.output_root/"guns"/(geo_id+".json"),shape,a.overwrite)

    unresolved=sorted({r["source"]["baseId"] for _,r,v,_ in items if v and r["source"]["baseId"]
        and r["source"]["baseId"] not in base_ids and r["source"]["baseId"] not in editor})
    index={"v":1,"guns":sorted(base,key=lambda x:(x["cat"].casefold(),x["name"].casefold())),
        "variants":sorted(variants,key=lambda x:(x["cat"].casefold(),x["name"].casefold())),"geometryCount":len(shapes)}
    manifest={"schemaVersion":1,"generatedBy":"tools/convert_gun_catalog.py","assetCount":len(items),"geometryCount":len(shapes),
        "summary":{"baseModels":len(base),"variants":len(variants),"geometryPayloads":len(shapes),"unresolvedBaseIds":unresolved},
        "assets":[r for _,r,_,_ in items]}
    write_json(a.output_root/"guns/index.json",index,a.overwrite)
    write_json(a.output_root/"asset-library/weapon-manifest.json",manifest,a.overwrite)
    print("Converted %d records: %d base models, %d variants, %d geo payloads."%(len(items),len(base),len(variants),len(shapes)))
    if unresolved: print("WARNING unresolved base IDs: "+", ".join(unresolved))
    print("Index:",a.output_root/"guns/index.json")
    print("Manifest:",a.output_root/"asset-library/weapon-manifest.json")

if __name__=="__main__":
    try: main()
    except Exception as e:
        print("ERROR:",e,file=sys.stderr);raise SystemExit(1)
