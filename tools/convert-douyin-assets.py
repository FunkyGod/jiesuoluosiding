#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把主版本内联素材转换为抖音小站可用的 PNG/JPG 文件（不使用 webp）。"""
import os, json, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'publish', 'douyin', 'assets', 'art')
os.makedirs(OUT, exist_ok=True)

SKIP = {'preview_sheet.png', 'preview_sheet.webp', 'preview.png', 'icon_192.png', 'icon_512.png'}
assets = {}
def collect(d):
    if not os.path.isdir(d): return
    for name in sorted(os.listdir(d)):
        low = name.lower()
        if not low.endswith(('.png', '.webp', '.jpg', '.jpeg')): continue
        if low in SKIP or low.startswith('_preview') or low.startswith('manifest'): continue
        key = os.path.splitext(name)[0]
        assets[key] = os.path.join(d, name)

dirs = ['assets_v3', 'assets_v2', 'assets']
for d in dirs:
    p = os.path.join(ROOT, d)
    if os.path.isdir(p) and os.listdir(p):
        collect(p); break
for d in ['assets_v4', 'assets_v5']:
    collect(os.path.join(ROOT, d))

mapping = {}
for key, src in assets.items():
    low = src.lower()
    if low.endswith('.webp'):
        im = Image.open(src)
        if im.mode not in ('RGBA', 'RGB'):
            im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
        dst = os.path.join(OUT, key + '.png')
        im.save(dst, format='PNG', optimize=True)
        mapping[key] = 'assets/art/' + key + '.png'
    else:
        ext = os.path.splitext(src)[1].lower()
        if ext == '.jpeg': ext = '.jpg'
        dst = os.path.join(OUT, key + ext)
        shutil.copyfile(src, dst)
        mapping[key] = 'assets/art/' + key + ext

json.dump(mapping, open(os.path.join(ROOT, 'publish', 'douyin-assets-map.json'), 'w', encoding='utf-8'), ensure_ascii=False)
total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print('douyin assets:', len(mapping), 'files,', round(total / 1024 / 1024, 2), 'MiB')
