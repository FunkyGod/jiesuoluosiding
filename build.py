#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《结束螺丝钉》单文件构建脚本
把 src/template.html + src/game.js + src/levels.json + assets/* 内联为 dist/index.html。
用法：python build.py
"""
import base64
import json
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist")
OUT = os.path.join(DIST, "index.html")
ASSETS_DIR = os.path.join(ROOT, "assets_v3") if os.path.isdir(os.path.join(ROOT, "assets_v3")) and any(os.scandir(os.path.join(ROOT, "assets_v3"))) else (os.path.join(ROOT, "assets_v2") if os.path.isdir(os.path.join(ROOT, "assets_v2")) and any(os.scandir(os.path.join(ROOT, "assets_v2"))) else os.path.join(ROOT, "assets"))


def read(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def escape_script(js):
    return re.sub(r"</script", r"<\\/script", js, flags=re.I)


def collect_assets(dir_path=None):
    assets = {}
    dir_path = dir_path or ASSETS_DIR
    if not os.path.isdir(dir_path):
        return assets
    exts = (".png", ".webp", ".jpg", ".jpeg")
    for name in sorted(os.listdir(dir_path)):
        low = name.lower()
        if not low.endswith(exts):
            continue
        if low in ("preview_sheet.png", "preview_sheet.webp", "preview.png", "icon_192.png", "icon_512.png") or low.startswith("_preview") or low.startswith("manifest"):
            continue
        key = os.path.splitext(name)[0]
        path = os.path.join(dir_path, name)
        data = open(path, "rb").read()
        if low.endswith(".png"):
            mime = "image/png"
        elif low.endswith(".webp"):
            mime = "image/webp"
        else:
            mime = "image/jpeg"
        assets[key] = "data:%s;base64,%s" % (mime, base64.b64encode(data).decode("ascii"))
    return assets


def main():
    tpl = read(os.path.join(ROOT, "src", "template.html"))
    game = read(os.path.join(ROOT, "src", "game.js"))
    levels_path = os.path.join(ROOT, "src", "levels.json")
    if not os.path.exists(levels_path):
        levels_path = os.path.join(ROOT, "docs", "planning", "levels.json")
    levels = json.loads(read(levels_path))
    assets = collect_assets()
    for _vdir in ("assets_v4", "assets_v5"):
        _d = os.path.join(ROOT, _vdir)
        if os.path.isdir(_d):
            assets.update(collect_assets(_d))

    # 缺失资产回退提示
    need = ["bg_light_v3"]
    for n in need:
        if n not in assets:
            print("[warn] missing asset:", n)

    # PWA 图标与 manifest（内联 data URI，保持单文件离线）
    import base64
    def _data_uri(path, mime):
        try:
            with open(path, "rb") as f:
                return "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode("ascii"))
        except Exception:
            return ""
    icon192 = _data_uri(os.path.join(ROOT, "assets_v5", "icon_192.png"), "image/png")
    icon512 = _data_uri(os.path.join(ROOT, "assets_v5", "icon_512.png"), "image/png")
    manifest = {
        "name": "结束螺丝钉", "short_name": "结束螺丝钉",
        "description": "竖屏单手离线解压拆螺丝游戏，60 关全开放，无广告无内购。",
        "start_url": ".", "display": "standalone", "orientation": "portrait",
        "background_color": "#9FD2F5", "theme_color": "#9FD2F5",
        "icons": [
            {"src": icon192, "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": icon512, "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
        ]
    }
    manifest_uri = "data:application/manifest+json;base64," + base64.b64encode(json.dumps(manifest, ensure_ascii=False).encode("utf-8")).decode("ascii")
    tpl = tpl.replace("__ICON192__", icon192 or "")
    tpl = tpl.replace("__MANIFEST__", manifest_uri)
    tpl = tpl.replace("/*__ASSETS__*/{}", json.dumps(assets, separators=(",", ":")))
    tpl = tpl.replace("/*__LEVELS__*/{\"levels\":[]}", json.dumps(levels, ensure_ascii=False, separators=(",", ":")))
    tpl = tpl.replace("/*__GAME__*/", escape_script(game))
    os.makedirs(DIST, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(tpl)
    size = os.path.getsize(OUT)
    print("built %s: %.1f KB, assets=%d, levels=%d" % (OUT, size / 1024.0, len(assets), len(levels.get("levels", []))))
    print("asset keys:", ", ".join(sorted(assets.keys())))


if __name__ == "__main__":
    main()
