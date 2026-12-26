#!/usr/bin/env python3
"""
Export any game into a self-contained, ultra-lean Douyin Xiaozhan package
directory under dist/<game-id>/:
  - Rewrites ../../shared/ imports to ./shared/
  - Ensures <meta name="openplay-orientation" content="portrait">
  - Injects <script src="douyin-interact-bridge-sdk.js"></script>
  - Physically splits Feed-only vs Detail-only sprites and shared SFX between:
      * Feed main package:    ./shared/assets/... & ./shared/sfx/...
      * Detail subpackage:    ./detail/assets/... & ./detail/assets/sfx/...
    and prunes 100% of unused PNGs and MP3s!
  - Downscales oversized PNGs in dist/ to crisp DPR-2-oversampled dimensions
    (eggies <= 200px, hunters <= 240px, props <= 160px) with alpha-preserving
    256-color palette PNG compression, slashing both Feed ZIP bytes and
    decoded RGBA8 texture memory without any visible loss!
"""
import json
import pathlib
import re
import shutil
import sys
from PIL import Image

ROOT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan")
GAMES_DIR = ROOT / "games"
DIST_DIR = ROOT / "dist"

EGGY_POSE_MAP = {
    "yellow": {"std": "yellow_std", "pose": "yellow_pose", "sit": "yellow_sit", "look": "yellow_look", "walk": "yellow_walk"},
    "black":  {"std": "black_std",  "pose": "black_pose",  "sit": "black_sit",  "look": "black_look",  "walk": "black_walk"},
    "pink":   {"std": "pink_std",   "pose": "pink_pose",   "sit": "pink_sit",   "look": "pink_look",   "walk": "pink_walk"},
    "blue":   {"std": "blue_std",   "pose": "blue_pose",   "sit": "blue_sit",   "look": "blue_look",   "walk": "blue_walk"},
    "green":  {"std": "green_tpose", "pose": "green_pose", "sit": "green_sit", "look": "green_butterfly", "walk": "green_happy", "happy": "green_happy", "sleep": "green_sleep"},
    "red":    {"std": "red_std", "pose": "red_cheer", "cheer": "red_cheer", "sit": "red_sit", "look": "red_wink", "walk": "red_run1", "run1": "red_run1", "happy": "red_wave", "angry": "red_angry", "run2": "red_run2", "run3": "red_run3"},
}

KNOWN_SFX = (
    "alarm", "boing", "click", "coin", "combo", "crack", "fail",
    "firework", "fish_slap", "giggle", "heartbeat", "jump", "pop",
    "rocket", "slam", "slice", "squish", "win",
)

MAX_EDGE_BY_CAT = {
    "eggies": 200,
    "hunters": 240,
    "props": 160,
    "survivors": 200,
}


def resolve_eggy_slug(eggy_id: str, pose: str) -> str | None:
    info = EGGY_POSE_MAP.get(eggy_id)
    if not info:
        return None
    if pose in info:
        return info[pose]
    # Also accept raw file slug directly (e.g. 'red_run1')
    raw_file = ROOT / "shared/assets/eggies" / f"{pose}.png"
    if raw_file.is_file():
        return pose
    return info.get("std")


def extract_sfx_from_text(txt: str) -> set[str]:
    used: set[str] = set()
    play_re = re.compile(r"audio(?:\?)?\.play(?:Combo)?(?:\?)?\(\s*['\"]([a-zA-Z0-9_-]+)['\"]")
    used.update(play_re.findall(txt))
    # Catch ternaries inside audio.play(...) like audio.play(cond ? 'pop' : 'click')
    for call_args in re.findall(r"audio(?:\?)?\.play(?:Combo)?(?:\?)?\(([^)]+)\)", txt):
        for s in KNOWN_SFX:
            if f"'{s}'" in call_args or f'"{s}"' in call_args:
                used.add(s)
    if "createStandardFeed" in txt:
        used.update({"win", "pop"})
    return {s for s in used if (ROOT / "shared/sfx" / f"{s}.mp3").is_file()}


def extract_sprites_from_text(txt: str) -> tuple[set[tuple[str, str]], set[str]]:
    """
    Returns (exact_sprites, fallback_full_categories).
    If a file iterates generic EGGY_IDS / HUNTERS / SURVIVORS without static enumeration,
    we add that category to fallback_full_categories to stay 100% safe for legacy games.
    """
    sprites: set[tuple[str, str]] = set()
    fallback_cats: set[str] = set()

    # 1. Explicit ['eggies'|'hunters'|'props'|'survivors', 'slug'] pairs (preload / sprite lists)
    for cat, slug in re.findall(r"\[\s*['\"](eggies|hunters|props|survivors)['\"]\s*,\s*['\"]([a-zA-Z0-9_-]+)['\"]\s*\]", txt):
        sprites.add((cat, slug))

    # 2. Direct getEggy('id', 'pose') calls (including ternaries inside pose)
    for eid, pose in re.findall(r"getEggy\(\s*['\"]([a-z]+)['\"]\s*,\s*['\"]([a-z0-9_]+)['\"]\s*\)", txt):
        slug = resolve_eggy_slug(eid, pose)
        if slug:
            sprites.add(("eggies", slug))
    # Dynamic pose expression on fixed eggy id, e.g. getEggy('red', Math.floor(...) ? 'walk' : 'run2')
    for eid, expr in re.findall(r"getEggy\(\s*['\"]([a-z]+)['\"]\s*,\s*([^)]+)\)", txt):
        for p in re.findall(r"['\"]([a-z0-9_]+)['\"]", expr):
            slug = resolve_eggy_slug(eid, p)
            if slug:
                sprites.add(("eggies", slug))
    # Pattern like ['red', ['run1', 'run2', 'run3'][...]] or runKey = ['walk', 'run2', 'run3']
    if "['run1', 'run2', 'run3']" in txt or "['walk', 'run2', 'run3']" in txt:
        for slug in ("red_run1", "red_run2", "red_run3"):
            sprites.add(("eggies", slug))

    # 3. Direct getHunter('id') / getProp('id') / getSurvivor('id')
    for hid in re.findall(r"getHunter\(\s*['\"]([a-z0-9_]+)['\"]\s*\)", txt):
        sprites.add(("hunters", hid))
    for pid in re.findall(r"getProp\(\s*['\"]([a-z0-9_]+)['\"]\s*\)", txt):
        sprites.add(("props", pid))
    for sid in re.findall(r"getSurvivor\(\s*['\"]([a-z0-9_]+)['\"]\s*\)", txt):
        sprites.add(("survivors", sid))

    # 4. Dancer roster arrays ({ id: 'yellow', ..., runFrames: ['walk', 'std'], dancePose: 'pose' })
    for m in re.finditer(
        r"id\s*:\s*['\"]([a-z]+)['\"][^}\n]*runFrames\s*:\s*\[([^\]]+)\][^}\n]*dancePose\s*:\s*['\"]([a-z0-9_]+)['\"]",
        txt,
    ):
        eid = m.group(1)
        frames = re.findall(r"['\"]([a-z0-9_]+)['\"]", m.group(2))
        dance_pose = m.group(3)
        for p in frames + [dance_pose]:
            slug = resolve_eggy_slug(eid, p)
            if slug:
                sprites.add(("eggies", slug))

    # 5. HUNTER_ROSTER arrays
    for m in re.finditer(r"HUNTER_ROSTER\s*=\s*\[([\s\S]*?)\];", txt):
        for hid in re.findall(r"['\"]([a-z0-9_]+)['\"]", m.group(1)):
            if (ROOT / "shared/assets/hunters" / f"{hid}.png").is_file():
                sprites.add(("hunters", hid))

    # 6. Generic legacy fallbacks if a game imports EGGY_IDS / HUNTERS / SURVIVORS dynamically
    if "EGGY_IDS" in txt:
        fallback_cats.add("eggies")
    if re.search(r"\bHUNTERS\b", txt):
        fallback_cats.add("hunters")
    if re.search(r"\bSURVIVORS\b", txt):
        fallback_cats.add("survivors")

    # Keep only sprites that actually exist on disk
    valid_sprites = {
        (cat, slug)
        for (cat, slug) in sprites
        if (ROOT / "shared/assets" / cat / f"{slug}.png").is_file()
    }
    return valid_sprites, fallback_cats


def copy_optimized_png(src_png: pathlib.Path, dst_png: pathlib.Path, max_edge: int):
    """
    Downscales oversized PNGs cleanly with LANCZOS and writes an alpha-preserving
    256-color palette PNG (FASTOCTREE) whenever smaller than RGBA.
    """
    dst_png.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src_png) as im:
        rgba = im.convert("RGBA")
        w, h = rgba.size
        longest = max(w, h)
        if longest > max_edge:
            scale = max_edge / float(longest)
            nw = max(1, int(round(w * scale)))
            nh = max(1, int(round(h * scale)))
            rgba = rgba.resize((nw, nh), Image.Resampling.LANCZOS)

        # Quantize with FASTOCTREE (preserves smooth 8-bit alpha via tRNS table in PNG!)
        pal = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        tmp_pal = dst_png.with_suffix(".pal.png")
        pal.save(tmp_pal, format="PNG", optimize=True)

        # If original file wasn't resized and is already smaller, keep original bytes
        if longest <= max_edge and src_png.stat().st_size <= tmp_pal.stat().st_size:
            tmp_pal.unlink(missing_ok=True)
            shutil.copy2(src_png, dst_png)
        else:
            tmp_pal.replace(dst_png)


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

    # Separate Feed-stage files from Detail-stage files for true physical subpackage splitting!
    feed_files = [fp for fp in src.rglob("*.js") if fp.name != "detail.js" and "detail/" not in fp.as_posix()]
    detail_files = [fp for fp in src.rglob("*.js") if fp.name == "detail.js" or "detail/" in fp.as_posix()]

    feed_sfx: set[str] = set()
    detail_sfx: set[str] = set()
    feed_sprites: set[tuple[str, str]] = set()
    detail_sprites: set[tuple[str, str]] = set()
    feed_fallback_cats: set[str] = set()
    detail_fallback_cats: set[str] = set()

    for fp in feed_files:
        txt = fp.read_text(encoding="utf-8")
        feed_sfx.update(extract_sfx_from_text(txt))
        sp, fc = extract_sprites_from_text(txt)
        feed_sprites.update(sp)
        feed_fallback_cats.update(fc)

    for fp in detail_files:
        txt = fp.read_text(encoding="utf-8")
        detail_sfx.update(extract_sfx_from_text(txt))
        sp, fc = extract_sprites_from_text(txt)
        detail_sprites.update(sp)
        detail_fallback_cats.update(fc)

    # Expand fallback categories only for legacy games that iterate EGGY_IDS / HUNTERS / SURVIVORS
    for cat in feed_fallback_cats:
        cat_dir = ROOT / "shared/assets" / cat
        if cat_dir.is_dir():
            for png in cat_dir.glob("*.png"):
                feed_sprites.add((cat, png.stem))
    for cat in detail_fallback_cats:
        cat_dir = ROOT / "shared/assets" / cat
        if cat_dir.is_dir():
            for png in cat_dir.glob("*.png"):
                detail_sprites.add((cat, png.stem))

    detail_only_sprites = detail_sprites - feed_sprites
    detail_only_sfx = detail_sfx - feed_sfx
    all_used_sfx = feed_sfx | detail_sfx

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
    idx_html = re.sub(r"^[ \t]*<link\s+rel=\"(?:modulepreload|preload)\"[^>]*>\r?\n", "", idx_html, flags=re.MULTILINE)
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

    # 1. Split shared MP3 SFX: Feed SFX -> ./shared/sfx/, Detail-only SFX -> ./detail/assets/sfx/
    detail_sfx_map: dict[str, str] = {}
    if feed_sfx:
        sfx_dst = sh_dst / "sfx"
        sfx_dst.mkdir(exist_ok=True)
        for name in sorted(feed_sfx):
            src_mp3 = ROOT / "shared/sfx" / f"{name}.mp3"
            if src_mp3.is_file():
                shutil.copy2(src_mp3, sfx_dst / f"{name}.mp3")
    if detail_only_sfx:
        det_sfx_dst = dst / "detail/assets/sfx"
        det_sfx_dst.mkdir(parents=True, exist_ok=True)
        for name in sorted(detail_only_sfx):
            src_mp3 = ROOT / "shared/sfx" / f"{name}.mp3"
            if src_mp3.is_file():
                shutil.copy2(src_mp3, det_sfx_dst / f"{name}.mp3")
                detail_sfx_map[name] = f"./detail/assets/sfx/{name}.mp3"

    # Patch dist/shared/audio.js with exact FEED_SFX_LIST, SFX_LIST, and DETAIL_SFX_MAP
    audio_js = sh_dst / "audio.js"
    a_txt = audio_js.read_text(encoding="utf-8")
    a_txt = a_txt.replace("../../shared/sfx/", "./shared/sfx/")
    all_sfx_lit = ", ".join(f"'{s}'" for s in sorted(all_used_sfx))
    feed_sfx_lit = ", ".join(f"'{s}'" for s in sorted(feed_sfx))
    detail_sfx_lit = ", ".join(f"'{s}'" for s in sorted(detail_only_sfx))
    a_txt = re.sub(r"const SFX_LIST = \[[\s\S]*?\];", f"const SFX_LIST = [{all_sfx_lit}];", a_txt, count=1)
    a_txt = re.sub(r"const FEED_SFX_LIST = \[[\s\S]*?\];", f"const FEED_SFX_LIST = [{feed_sfx_lit}];", a_txt, count=1)
    a_txt = re.sub(r"const DETAIL_SFX_LIST = \[[\s\S]*?\];", f"const DETAIL_SFX_LIST = [{detail_sfx_lit}];", a_txt, count=1)
    a_txt = re.sub(
        r"const DETAIL_SFX_MAP = \{[\s\S]*?\};",
        f"const DETAIL_SFX_MAP = {json.dumps(detail_sfx_map, ensure_ascii=False)};",
        a_txt,
        count=1,
    )
    audio_js.write_text(a_txt, encoding="utf-8")

    # 2. Split & optimize PNG sprites:
    #    - Feed sprites -> ./shared/assets/<cat>/<slug>.png (Main package)
    #    - Detail-only sprites -> ./detail/assets/<cat>/<slug>.png (Detail subpackage!)
    #    - Unused sprites -> NOT copied at all!
    detail_asset_map: dict[str, str] = {}
    for cat, slug in sorted(feed_sprites):
        src_png = ROOT / "shared/assets" / cat / f"{slug}.png"
        dst_png = sh_dst / "assets" / cat / f"{slug}.png"
        copy_optimized_png(src_png, dst_png, MAX_EDGE_BY_CAT.get(cat, 220))

    for cat, slug in sorted(detail_only_sprites):
        src_png = ROOT / "shared/assets" / cat / f"{slug}.png"
        dst_png = dst / "detail/assets" / cat / f"{slug}.png"
        copy_optimized_png(src_png, dst_png, MAX_EDGE_BY_CAT.get(cat, 220))
        detail_asset_map[f"{cat}/{slug}"] = f"./detail/assets/{cat}/{slug}.png"

    assets_js = sh_dst / "assets.js"
    ast_txt = assets_js.read_text(encoding="utf-8").replace("../../shared/assets/", "./shared/assets/")
    ast_txt = re.sub(
        r"const DETAIL_ASSET_MAP = \{[\s\S]*?\};",
        f"const DETAIL_ASSET_MAP = {json.dumps(detail_asset_map, ensure_ascii=False)};",
        ast_txt,
        count=1,
    )
    assets_js.write_text(ast_txt, encoding="utf-8")

    # Fix scenes/*.js explicit basePath overrides
    for fp in dst.rglob("*.js"):
        if fp.is_relative_to(sh_dst):
            continue
        t = fp.read_text(encoding="utf-8")
        t = t.replace("'../shared/sfx/'", "'./shared/sfx/'").replace('"../shared/sfx/"', '"./shared/sfx/"')
        t = t.replace("'../shared/assets/'", "'./shared/assets/'").replace('"../shared/assets/"', '"./shared/assets/"')
        fp.write_text(t, encoding="utf-8")

    main_bytes = sum(
        f.stat().st_size
        for f in dst.rglob("*")
        if f.is_file() and not f.is_relative_to(dst / "detail") and ".douyin-interact-bridge-cli" not in f.parts
    )
    det_bytes = sum(
        f.stat().st_size
        for f in (dst / "detail").rglob("*")
        if f.is_file()
    ) if (dst / "detail").is_dir() else 0
    print(
        f"Exported {game_id:28s} -> main={main_bytes/1024:.1f} KB, detail={det_bytes/1024:.1f} KB "
        f"(feedPng={len(feed_sprites)}, detailPng={len(detail_only_sprites)}, feedSfx={len(feed_sfx)}, detailSfx={len(detail_only_sfx)})"
    )


if __name__ == "__main__":
    targets = sys.argv[1:] if len(sys.argv) > 1 else sorted(p.name for p in GAMES_DIR.iterdir() if p.is_dir())
    for gid in targets:
        export_game(gid)
