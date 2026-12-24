#!/usr/bin/env python3
"""
Optimize the 73 official Eggy Party assets into lightweight, Douyin Xiaozhan compliant PNGs.
- Keeps .png format (Douyin Xiaozhan strips .webp on build).
- Tightly trims wasted transparent margin with small safety padding.
- Fixes 炼金师.jpg (actually RGBA PNG) to .png.
- Compresses with pngquant (preserving crisp alpha transparency).
- Emits shared/assets/manifest.json for all 15 games.
"""
import json
import pathlib
import subprocess
from PIL import Image

ROOT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan")
SRC = ROOT / "official_assets/extracted"
OUT = ROOT / "shared/assets"

SIX_MAP = {
    "粉蛋 标准": ("pink_std", "蛋小粉", "pink", "std"),
    "粉蛋-pose": ("pink_pose", "蛋小粉", "pink", "pose"),
    "粉蛋-坐": ("pink_sit", "蛋小粉", "pink", "sit"),
    "粉蛋-看": ("pink_look", "蛋小粉", "pink", "look"),
    "粉蛋-走": ("pink_walk", "蛋小粉", "pink", "walk"),
    "绿蛋-TPOSS": ("green_tpose", "蛋小绿", "green", "std"),
    "绿蛋-poss": ("green_pose", "蛋小绿", "green", "pose"),
    "绿蛋-坐": ("green_sit", "蛋小绿", "green", "sit"),
    "绿蛋-开心": ("green_happy", "蛋小绿", "green", "happy"),
    "绿蛋-看蝴蝶": ("green_butterfly", "蛋小绿", "green", "look"),
    "绿蛋-睡觉": ("green_sleep", "蛋小绿", "green", "sleep"),
    "蓝蛋标准1": ("blue_std", "蛋小蓝", "blue", "std"),
    "蓝蛋-pose": ("blue_pose", "蛋小蓝", "blue", "pose"),
    "蓝蛋-坐": ("blue_sit", "蛋小蓝", "blue", "sit"),
    "蓝蛋-看": ("blue_look", "蛋小蓝", "blue", "look"),
    "蓝蛋-走": ("blue_walk", "蛋小蓝", "blue", "walk"),
    "蓝蛋道具": ("prop_headphones", "蓝蛋耳机", "prop", "headphones"),
    "蛋小红_01": ("red_run1", "蛋小红", "red", "walk"),
    "蛋小红_02": ("red_sit", "蛋小红", "red", "sit"),
    "蛋小红_03": ("red_std", "蛋小红", "red", "std"),
    "蛋小红_04": ("red_cheer", "蛋小红", "red", "pose"),
    "蛋小红_05": ("red_wave", "蛋小红", "red", "happy"),
    "蛋小红_06": ("red_wink", "蛋小红", "red", "look"),
    "蛋小红_07": ("red_angry", "蛋小红", "red", "angry"),
    "蛋小红_08": ("red_run2", "蛋小红", "red", "run2"),
    "蛋小红_09": ("red_run3", "蛋小红", "red", "run3"),
    "黄蛋标准": ("yellow_std", "蛋小黄", "yellow", "std"),
    "黄蛋-pose": ("yellow_pose", "蛋小黄", "yellow", "pose"),
    "黄蛋-坐": ("yellow_sit", "蛋小黄", "yellow", "sit"),
    "黄蛋-看": ("yellow_look", "蛋小黄", "yellow", "look"),
    "黄蛋-走路": ("yellow_walk", "蛋小黄", "yellow", "walk"),
    "黄蛋咸鱼": ("prop_fish", "咸鱼", "prop", "fish"),
    "黑蛋标准2": ("black_std", "蛋小黑", "black", "std"),
    "黑蛋-pose": ("black_pose", "蛋小黑", "black", "pose"),
    "黑蛋-坐": ("black_sit", "蛋小黑", "black", "sit"),
    "黑蛋-看": ("black_look", "蛋小黑", "black", "look"),
    "黑蛋-走": ("black_walk", "蛋小黑", "black", "walk"),
}

HUNTER_MAP = {
    "哑女": ("stella", "哑女·斯黛拉", "#38bdf8"),
    "艾琳": ("eileen", "魔警·艾琳", "#60a5fa"),
    "猫女": ("catgirl", "影爪·梵蒂娅", "#f43f5e"),
    "画中女郎": ("belinda", "画中女郎·贝琳达", "#a855f7"),
    "桃乐丝": ("dorothy", "转校生·桃乐丝", "#ef4444"),
    "海瑟": ("heather", "丧心护士·海瑟", "#ec4899"),
    "佩姬": ("peggy", "冥蛇·佩姬", "#10b981"),
    "沈昭": ("shenzhao", "沈昭", "#f97316"),
    "小丑": ("clown", "惊魂小丑", "#e11d48"),
    "疯象 (2)": ("elephant", "疯象·莫比", "#64748b"),
    "礼温": ("liwen", "礼温", "#dc2626"),
    "雷蒙德": ("raymond", "雷蒙德", "#22d3ee"),
}

SURVIVOR_MAP = {
    "乞丐-头像": ("beggar", "乞丐"),
    "伊拉拉": ("yila", "学生会长·伊拉拉"),
    "医生": ("doctor", "医生"),
    "士兵": ("soldier", "士兵"),
    "报童": ("newsboy", "报童"),
    "歌女-头像": ("singer", "歌女"),
    "比努斯": ("binus", "比努斯"),
    "水鬼": ("waterghost", "水鬼"),
    "灵媒": ("medium", "灵媒"),
    "炼金师": ("alchemist", "炼金师"),
    "爆破师": ("bomber", "爆破师"),
    "猎人": ("hunter_s", "猎人"),
    "矿工": ("miner", "矿工"),
    "科学家": ("scientist", "科学家"),
    "管家": ("butler", "管家"),
    "舞女": ("dancer", "舞女"),
    "船长": ("captain", "船长"),
    "蓝慈": ("lanci", "蓝慈"),
    "贵族": ("noble", "贵族"),
    "赌徒-头像": ("gambler", "赌徒"),
    "车夫-头像": ("coachman", "车夫"),
    "驯兽师": ("tamer", "驯兽师"),
    "魔术师": ("magician", "魔术师"),
    "黑拳": ("boxer", "黑拳"),
}


def process_png(src_path: pathlib.Path, dst_path: pathlib.Path, max_dim: int, trim: bool = True):
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src_path) as im:
        im = im.convert("RGBA")
        if trim:
            bbox = im.getbbox()
            if bbox:
                pad = 6
                x0 = max(0, bbox[0] - pad)
                y0 = max(0, bbox[1] - pad)
                x1 = min(im.width, bbox[2] + pad)
                y1 = min(im.height, bbox[3] + pad)
                im = im.crop((x0, y0, x1, y1))
        w, h = im.size
        if max(w, h) > max_dim:
            scale = max_dim / float(max(w, h))
            im = im.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)
        tmp_path = dst_path.with_suffix(".tmp.png")
        im.save(tmp_path, format="PNG", optimize=True)
        final_w, final_h = im.size

    res = subprocess.run(
        ["pngquant", "--force", "--quality=72-92", "--speed=2", "--output", str(dst_path), str(tmp_path)],
        capture_output=True,
    )
    if res.returncode != 0 or not dst_path.exists():
        tmp_path.replace(dst_path)
    else:
        tmp_path.unlink(missing_ok=True)
    return final_w, final_h, dst_path.stat().st_size


def main():
    manifest = {"eggies": {}, "props": {}, "hunters": {}, "survivors": {}}
    total_src = 0
    total_dst = 0

    for fp in sorted((SRC / "six_eggies").rglob("*")):
        if not fp.is_file():
            continue
        stem = fp.stem
        if stem not in SIX_MAP:
            print("WARN unmapped six_eggies:", stem)
            continue
        slug, cn, group, pose = SIX_MAP[stem]
        is_prop = group == "prop"
        max_dim = 320 if is_prop else 420
        sub = "props" if is_prop else "eggies"
        dst = OUT / sub / f"{slug}.png"
        total_src += fp.stat().st_size
        w, h, sz = process_png(fp, dst, max_dim=max_dim, trim=True)
        total_dst += sz
        entry = {"id": slug, "name": cn, "group": group, "pose": pose, "src": f"shared/assets/{sub}/{slug}.png", "w": w, "h": h, "bytes": sz}
        manifest[sub][slug] = entry

    for fp in sorted((SRC / "hunters").rglob("*")):
        if not fp.is_file():
            continue
        stem = fp.stem
        if stem not in HUNTER_MAP:
            print("WARN unmapped hunter:", stem)
            continue
        slug, cn, color = HUNTER_MAP[stem]
        dst = OUT / "hunters" / f"{slug}.png"
        total_src += fp.stat().st_size
        w, h, sz = process_png(fp, dst, max_dim=680, trim=True)
        total_dst += sz
        manifest["hunters"][slug] = {"id": slug, "name": cn, "color": color, "src": f"shared/assets/hunters/{slug}.png", "w": w, "h": h, "bytes": sz}

    for fp in sorted((SRC / "survivors").rglob("*")):
        if not fp.is_file():
            continue
        stem = fp.stem
        if stem not in SURVIVOR_MAP:
            print("WARN unmapped survivor:", stem)
            continue
        slug, cn = SURVIVOR_MAP[stem]
        dst = OUT / "survivors" / f"{slug}.png"
        total_src += fp.stat().st_size
        w, h, sz = process_png(fp, dst, max_dim=220, trim=True)
        total_dst += sz
        manifest["survivors"][slug] = {"id": slug, "name": cn, "src": f"shared/assets/survivors/{slug}.png", "w": w, "h": h, "bytes": sz}

    manifest_path = OUT / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Optimized 73 assets: {total_src/1024/1024:.2f} MB -> {total_dst/1024/1024:.2f} MB ({100*(1-total_dst/total_src):.1f}% saved)")
    print(f"Counts: eggies={len(manifest['eggies'])}, props={len(manifest['props'])}, hunters={len(manifest['hunters'])}, survivors={len(manifest['survivors'])}")


if __name__ == "__main__":
    main()
