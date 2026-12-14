#!/usr/bin/env python3
"""Writes site data manifests: data/assets.json and data/experiments.json (under the given site dir)."""
import json, struct, sys, datetime
from pathlib import Path

root = Path(__file__).resolve().parent.parent
site = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "build" / "site"
root = Path(sys.argv[2]) if len(sys.argv) > 2 else root   # checkout holding assets/
KINDS = {"model": {".glb", ".gltf"}, "image": {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"},
         "audio": {".ogg", ".wav", ".mp3"}}

def kind(ext):
    return next((k for k, v in KINDS.items() if ext in v), "other")

def meta_of(p):
    m = Path(str(p) + ".meta.json")
    return json.loads(m.read_text()) if m.exists() else {}

def clips_of(p):
    """Animation clips (name, duration in seconds) read from a .glb/.gltf header, without loading the model."""
    try:
        if p.suffix.lower() == ".glb":
            b = p.read_bytes()
            n = struct.unpack("<I", b[12:16])[0]
            j = json.loads(b[20:20 + n])
        elif p.suffix.lower() == ".gltf":
            j = json.loads(p.read_text())
        else:
            return []
        out = []
        for i, a in enumerate(j.get("animations", [])):
            ends = [j["accessors"][sm["input"]].get("max", [0])[0] for sm in a.get("samplers", [])]
            out.append({"name": a.get("name") or f"clip {i}", "duration": round(max(ends or [0]), 3)})
        return out
    except Exception:
        return []

assets = []
adir = root / "assets"
for p in sorted(adir.rglob("*")):
    if not p.is_file() or p.name.endswith(".meta.json") or p.name.lower() == "readme.md":
        continue
    rel = p.relative_to(adir)
    parts = rel.parts
    m = meta_of(p)
    tags = list(dict.fromkeys(m.get("tags", [])))
    assets.append({
        "name": m.get("title") or p.stem.replace("-", " ").replace("_", " ").title(),
        "file": "files/" + rel.as_posix(),
        "path": rel.as_posix(),
        "clips": clips_of(p),
        "category": parts[0] if len(parts) > 1 else "uncategorised",
        "kind": kind(p.suffix.lower()),
        "ext": p.suffix.lower().lstrip("."),
        "size": p.stat().st_size,
        "tags": tags,
        "description": m.get("description", ""),
    })

experiments = []
edir = site / "experiments"
for d in sorted(edir.iterdir()) if edir.exists() else []:
    if d.is_dir() and (d / "index.html").exists():
        m = json.loads((d / "meta.json").read_text()) if (d / "meta.json").exists() else {}
        experiments.append({"slug": d.name, "path": f"experiments/{d.name}/", "title": m.get("title", d.name),
                            "description": m.get("description", ""), "tags": m.get("tags", []), "date": m.get("date", "")})

data = site / "data"
data.mkdir(parents=True, exist_ok=True)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
(data / "assets.json").write_text(json.dumps({"generated": stamp, "assets": assets}, indent=1))
(data / "experiments.json").write_text(json.dumps({"generated": stamp, "experiments": experiments}, indent=1))
print(f"{len(assets)} assets, {len(experiments)} experiments")
