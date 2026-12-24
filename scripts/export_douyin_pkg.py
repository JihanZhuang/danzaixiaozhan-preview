#!/usr/bin/env python3
"""
Export any of the 15 games into a self-contained Douyin Xiaozhan package directory
under dist/<game-id>/ (bundles only the shared runtime, used assets, used SFX, and
local Three.js r160 if needed, rewriting ../../shared/ imports to ./shared/).
Ready for `douyin-interact-bridge-cli check dist/<game-id> --json`.
"""
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan")
GAMES_DIR = ROOT / "games"
DIST_DIR = ROOT / "dist"


def export_game(game_id: str):
    src = GAMES_DIR / game_id
    if not src.is_dir():
        raise SystemExit(f"Game not found: {src}")
    dst = DIST_DIR / game_id
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)

    # Rewrite ../../shared/ -> ./shared/ across html/js
    uses_three = False
    for fp in dst.rglob("*"):
        if fp.suffix in {".html", ".js", ".json"}:
            txt = fp.read_text(encoding="utf-8")
            if "vendor/three" in txt or "dy-three-runtime" in txt:
                uses_three = True
            new_txt = txt.replace("../../shared/", "./shared/").replace("../../../shared/", "../shared/")
            # Fix relative paths inside scenes/*.js where ../../shared/ was actually ../../../shared/
            if fp.parent.name == "scenes":
                new_txt = txt.replace("../../../shared/", "../shared/").replace("../../shared/", "../shared/")
            fp.write_text(new_txt, encoding="utf-8")

    # Copy shared core files
    sh_dst = dst / "shared"
    sh_dst.mkdir(exist_ok=True)
    for fname in ["dy-runtime.js", "audio.js", "assets.js", "canvas-ui.js"]:
        shutil.copy2(ROOT / "shared" / fname, sh_dst / fname)
    if uses_three:
        shutil.copy2(ROOT / "shared/dy-three-runtime.js", sh_dst / "dy-three-runtime.js")
        shutil.copytree(ROOT / "shared/vendor", sh_dst / "vendor")

    # Copy SFX (only 52 KB total!)
    shutil.copytree(ROOT / "shared/sfx", sh_dst / "sfx")
    # Copy optimized PNG assets (3.3 MB total for all 73 official PNGs!)
    shutil.copytree(ROOT / "shared/assets", sh_dst / "assets")

    # Ensure relative asset/sfx basePath inside shared/audio.js and shared/assets.js defaults to ./shared/
    for fname, old, new in [
        ("audio.js", "../../shared/sfx/", "./shared/sfx/"),
        ("assets.js", "../../shared/assets/", "./shared/assets/"),
    ]:
        p = sh_dst / fname
        p.write_text(p.read_text(encoding="utf-8").replace(old, new), encoding="utf-8")

    # Fix scenes/*.js base paths passed explicitly to createAudio/createAssetBank
    for fp in dst.rglob("*.js"):
        if fp.is_relative_to(sh_dst):
            continue
        t = fp.read_text(encoding="utf-8")
        t = t.replace("'../shared/sfx/'", "'./shared/sfx/'").replace('"../shared/sfx/"', '"./shared/sfx/"')
        t = t.replace("'../shared/assets/'", "'./shared/assets/'").replace('"../shared/assets/"', '"./shared/assets/"')
        fp.write_text(t, encoding="utf-8")

    total = sum(f.stat().st_size for f in dst.rglob("*") if f.is_file())
    print(f"Exported {game_id} -> {dst} ({total/1024/1024:.2f} MB)")


if __name__ == "__main__":
    targets = sys.argv[1:] if len(sys.argv) > 1 else sorted(p.name for p in GAMES_DIR.iterdir() if p.is_dir())
    for gid in targets:
        export_game(gid)
