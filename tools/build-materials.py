#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成《结束螺丝钉》各平台发布素材到 publish/materials/（不改主版本与 release/marketing_v5）。"""
import os
import shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MKT = os.path.join(ROOT, 'release', 'marketing_v5')
OUT = os.path.join(ROOT, 'publish', 'materials')
SHOTS = os.path.join(OUT, 'shots')
os.makedirs(SHOTS, exist_ok=True)

def save(im, name, **kw):
    p = os.path.join(OUT, name)
    im.save(p, **kw)
    print(name, im.size, os.path.getsize(p))

# 图标：1024 -> 512 RGB PNG（不预切圆角）
icon = Image.open(os.path.join(MKT, 'icon_1024.png')).convert('RGB')
save(icon.resize((512, 512), Image.LANCZOS), 'icon-512.png', format='PNG', optimize=True)
# 方图宣传图：1024 -> 1440 RGB PNG
save(icon.resize((1440, 1440), Image.LANCZOS), 'square-1440x1440.png', format='PNG', optimize=True)
# 横版宣传图：直接使用官方成图
shutil.copyfile(os.path.join(MKT, 'banner_1920x1080.png'), os.path.join(OUT, 'banner-1920x1080.png'))
print('banner-1920x1080.png', os.path.getsize(os.path.join(OUT, 'banner-1920x1080.png')))

cover = Image.open(os.path.join(MKT, 'cover_1080x1920.png')).convert('RGB')
# TapTap Play 封面 600x800（仅主视觉组件，无文字）：cover 裁剪 (240,560)-(840,1360)
clean = cover.crop((240, 560, 840, 1360))
save(clean, 'cover-600x800.webp', format='WEBP', quality=86, method=6)
save(clean, 'cover-600x800.jpg', format='JPEG', quality=88, optimize=True)
# 小红书封面 600x800（3:4，保留标题与主视觉）
xhs = cover.crop((0, 150, 1080, 1590)).resize((600, 800), Image.LANCZOS)
save(xhs, 'cover-600x800-xhs.jpg', format='JPEG', quality=90, optimize=True)
# 抖音封面 900x1200（3:4，标题 + 主视觉 + 副标题）
dy = cover.crop((0, 150, 1080, 1590)).resize((900, 1200), Image.LANCZOS)
save(dy, 'cover-900x1200.jpg', format='JPEG', quality=90, optimize=True)

# TapTap 开发者平台实机截图：6 张真实实机画面 780x1688
shot_map = [
    ('01_title.png', 'shot-01-title.png'),
    ('02_map.png', 'shot-02-map.png'),
    ('03_play_L1.png', 'shot-03-play-L1.png'),
    ('06_play_L60.png', 'shot-04-play-L60.png'),
    ('09_win.png', 'shot-05-win.png'),
    ('08_toolbox.png', 'shot-06-toolbox.png'),
]
for src, dst in shot_map:
    shutil.copyfile(os.path.join(ROOT, 'tests', 'v5_shots', src), os.path.join(SHOTS, dst))
    im = Image.open(os.path.join(SHOTS, dst))
    print('shots/' + dst, im.size, os.path.getsize(os.path.join(SHOTS, dst)))

print('materials done ->', OUT)
