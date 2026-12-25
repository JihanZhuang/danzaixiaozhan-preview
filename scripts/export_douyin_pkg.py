#!/usr/bin/env python3
"""
Export any of the 15 games into a self-contained, lean Douyin Xiaozhan package
directory under dist/<game-id>/:
  - Rewrites ../../shared/ imports to ./shared/
  - Ensures <meta name="openplay-orientation" content="portrait">
  - Injects <script src="douyin-interact-bridge-sdk.js"></script> + local stub
    (automatically replaced with the real platform SDK by `douyin-interact-bridge-cli check`)
  - Prunes unused MP3 SFX and unused PNG asset categories per game so packages
    stay ultra-lightweight (~0.7–1.8 MB) with zero `h5.unused-audio` warnings!
"""
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan")
GAMES_DIR = ROOT / "games"
DIST_DIR = ROOT / "dist"

BRIDGE_SHIM = """// Local browser-safe shim for douyin-interact-bridge-sdk.js.
// Replaced automatically by Douyin Xiaozhan CLI (`check` / `pack`) with the official host SDK.
if (typeof window !== 'undefined' && typeof window.dy === 'undefined') {
  window.dy = undefined;
}
"""


def collect_used_sfx(game_dir: pathlib.Path) -> set[str]:
    used: set[str] = set()
    play_re = re.compile(r"audio(?:\?)?\.play(?:\?)?\(\s*['\"]([a-zA-Z0-9_-]+)['\"]")
    for fp in game_dir.rglob("*.js"):
        txt = fp.read_text(encoding="utf-8")
        used.update(play_re.findall(txt))
        if "createStandardFeed" in txt:
            used.update({"win", "pop"})
        # Dynamic sound references via ternaries / maps
        for m in re.findall(r"['\"](alarm|boing|click|coin|combo|crack|fail|firework|fish_slap|giggle|heartbeat|jump|pop|rocket|slam|slice|squish|win)['\"]", txt):
            used.add(m)
    if not used:
        used.add("click")
    return used


def collect_used_asset_categories(game_dir: pathlib.Path) -> set[str]:
    cats: set[str] = set()
    for fp in game_dir.rglob("*.js"):
        txt = fp.read_text(encoding="utf-8")
        if "getEggy" in txt or "'eggies'" in txt or '"eggies"' in txt or "EGGY_IDS" in txt:
            cats.add("eggies")
        if "getProp" in txt or "'props'" in txt or '"props"' in txt:
            cats.add("props")
        if "getHunter" in txt or "'hunters'" in txt or '"hunters"' in txt or "HUNTERS" in txt:
            cats.add("hunters")
        if "getSurvivor" in txt or "'survivors'" in txt or '"survivors"' in txt or "SURVIVORS" in txt:
            cats.add("survivors")
    return cats


def export_game(game_id: str):
    src = GAMES_DIR / game_id
    if not src.is_dir():
        raise SystemExit(f"Game not found: {src}")
    dst = DIST_DIR / game_id
    saved_state = None
    state_fp = dst / ".douyin-interact-bridge-cli" / "state.json"
    if state_fp.is_file():
        saved_state = state_fp.read_bytes()
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)
    if saved_state is not None:
        state_fp.parent.mkdir(parents=True, exist_ok=True)
        state_fp.write_bytes(saved_state)

    used_sfx = collect_used_sfx(src)
    used_cats = collect_used_asset_categories(src)

    # Rewrite ../../shared/ -> ./shared/ across html/js
    uses_three = False
    for fp in dst.rglob("*"):
        if fp.suffix in {".html", ".js", ".json"}:
            txt = fp.read_text(encoding="utf-8")
            if "vendor/three" in txt or "dy-three-runtime" in txt:
                uses_three = True
            new_txt = txt.replace("../../shared/", "./shared/").replace("../../../shared/", "../shared/")
            if fp.parent.name == "scenes":
                new_txt = txt.replace("../../../shared/", "../shared/").replace("../../shared/", "../shared/")
            fp.write_text(new_txt, encoding="utf-8")

    # Ensure index.html includes portrait orientation meta & douyin-interact-bridge-sdk.js
    idx_path = dst / "index.html"
    idx_html = idx_path.read_text(encoding="utf-8")
    if 'name="openplay-orientation"' not in idx_html:
        idx_html = idx_html.replace(
            "</head>",
            '  <meta name="openplay-orientation" content="portrait">\n</head>',
        )
    if "douyin-interact-bridge-sdk.js" not in idx_html:
        idx_html = idx_html.replace(
            "</head>",
            '  <script src="douyin-interact-bridge-sdk.js"></script>\n</head>',
        )
    idx_path.write_text(idx_html, encoding="utf-8")
    shutil.copy2(ROOT / "shared/douyin-interact-bridge-sdk.js", dst / "douyin-interact-bridge-sdk.js")
    (dst / "openplay.json").write_text(
        '{\n  "detailEntry": "scenes/detail.js",\n  "orientation": "portrait",\n  "feedOrientation": "portrait",\n  "customDetailEntryButton": true\n}\n',
        encoding="utf-8",
    )

    # Copy shared core files (omit 2D dy-runtime.js in Three.js games to prevent h5.canvas-context-conflict)
    sh_dst = dst / "shared"
    sh_dst.mkdir(exist_ok=True)
    for fname in ["audio.js", "assets.js", "canvas-ui.js"]:
        shutil.copy2(ROOT / "shared" / fname, sh_dst / fname)
    rt_name = "dy-three-runtime.js" if uses_three else "dy-runtime.js"
    rt_txt = (ROOT / "shared" / rt_name).read_text(encoding="utf-8")
    rt_txt = re.sub(
        r"const readyFn = [\s\S]*?: \(\) => \{\}\);",
        "const readyFn = dy.deferFeedReady();",
        rt_txt,
        count=1,
    )
    rt_txt = rt_txt.replace("try { readyFn(); } catch (_) {}", "readyFn();")
    rt_txt = rt_txt.replace("window.dy.", "dy.")
    (sh_dst / rt_name).write_text(rt_txt, encoding="utf-8")
    if uses_three:
        shutil.copytree(ROOT / "shared/vendor", sh_dst / "vendor")

    # Copy ONLY used MP3 SFX (prevents h5.unused-audio warnings!)
    sfx_dst = sh_dst / "sfx"
    sfx_dst.mkdir(exist_ok=True)
    for name in sorted(used_sfx):
        src_mp3 = ROOT / "shared/sfx" / f"{name}.mp3"
        if src_mp3.is_file():
            shutil.copy2(src_mp3, sfx_dst / f"{name}.mp3")

    # Trim audio.js SFX_LIST & PRIORITY_SFX to only bundled SFX so preload never 404s
    audio_js = sh_dst / "audio.js"
    a_txt = audio_js.read_text(encoding="utf-8")
    a_txt = a_txt.replace("../../shared/sfx/", "./shared/sfx/")
    bundled_list = ", ".join(f"'{s}'" for s in sorted(used_sfx))
    a_txt = re.sub(r"const SFX_LIST = \[[\s\S]*?\];", f"const SFX_LIST = [{bundled_list}];", a_txt, count=1)
    a_txt = re.sub(r"const PRIORITY_SFX = \[[\s\S]*?\];", f"const PRIORITY_SFX = [{bundled_list}];", a_txt, count=1)
    audio_js.write_text(a_txt, encoding="utf-8")

    # Copy ONLY used PNG asset categories
    assets_dst = sh_dst / "assets"
    assets_dst.mkdir(exist_ok=True)
    for cat in sorted(used_cats):
        src_cat = ROOT / "shared/assets" / cat
        if src_cat.is_dir():
            shutil.copytree(src_cat, assets_dst / cat)

    assets_js = sh_dst / "assets.js"
    assets_js.write_text(
        assets_js.read_text(encoding="utf-8").replace("../../shared/assets/", "./shared/assets/"),
        encoding="utf-8",
    )

    # Fix scenes/*.js explicit basePath overrides
    for fp in dst.rglob("*.js"):
        if fp.is_relative_to(sh_dst):
            continue
        t = fp.read_text(encoding="utf-8")
        t = t.replace("'../shared/sfx/'", "'./shared/sfx/'").replace('"../shared/sfx/"', '"./shared/sfx/"')
        t = t.replace("'../shared/assets/'", "'./shared/assets/'").replace('"../shared/assets/"', '"./shared/assets/"')
        fp.write_text(t, encoding="utf-8")

    total = sum(f.stat().st_size for f in dst.rglob("*") if f.is_file())
    print(f"Exported {game_id:28s} -> {total/1024/1024:.2f} MB  (cats={sorted(used_cats)}, sfx={len(used_sfx)})")


if __name__ == "__main__":
    targets = sys.argv[1:] if len(sys.argv) > 1 else sorted(p.name for p in GAMES_DIR.iterdir() if p.is_dir())
    for gid in targets:
        export_game(gid)
