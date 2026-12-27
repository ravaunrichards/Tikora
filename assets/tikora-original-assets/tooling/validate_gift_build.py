#!/usr/bin/env python3
"""Validate generated TIKORA gift prototype packages without third-party dependencies."""
import json, pathlib, sys, hashlib
root=pathlib.Path(__file__).resolve().parents[1]
ids=["gift-abyssal-sovereign","gift-veloce-aether-gt","gift-embermane-crown","gift-astral-meridian","gift-tempest-regent"]
errors=[]
for aid in ids:
 d=root/"build"/"gifts"/aid
 if not d.is_dir(): errors.append(f"{aid}: output folder missing"); continue
 mf=d/"manifest.json"
 if not mf.is_file(): errors.append(f"{aid}: manifest missing"); continue
 try: m=json.loads(mf.read_text())
 except Exception as e: errors.append(f"{aid}: invalid manifest: {e}"); continue
 for fn in ("source.blend","model.glb","preview.png"):
  p=d/fn
  if not p.is_file() or p.stat().st_size<128: errors.append(f"{aid}: missing/empty {fn}"); continue
  actual=hashlib.sha256(p.read_bytes()).hexdigest()
  if m.get("deliverables",{}).get(fn,{}).get("sha256")!=actual: errors.append(f"{aid}: checksum mismatch {fn}")
 glb=d/"model.glb"
 if glb.exists():
  b=glb.read_bytes()
  if b[:4]!=b"glTF": errors.append(f"{aid}: invalid GLB magic")
  elif int.from_bytes(b[8:12],"little")!=len(b): errors.append(f"{aid}: GLB declared length mismatch")
 if m.get("status")!="prototype": errors.append(f"{aid}: must remain prototype until sign-off")
if errors:
 print("\n".join("FAIL "+e for e in errors)); sys.exit(1)
print(f"PASS: {len(ids)} TIKORA original 3D prototype packages, manifests, checksums and GLB headers validated.")
