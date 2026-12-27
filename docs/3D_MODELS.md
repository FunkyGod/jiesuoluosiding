# 《结束螺丝钉》3D 模型资产包（Sculta-Pipe）

> 依据用户要求：用 Sculta 等多种建模方式，对**游戏场景、具体物品**进行高水平 3D 建模，尽量与原画/运行素材一致。
> 建模工具：Sculta 3D 建模插件（Sculta-Pipe 0.4.7，watertight 严格检查）。
> 产物目录：`models/`（每个模型包含 `model.glb` / `model.stl` / `model.3mf` / `preview.png` / `blueprint.svg` / `recipe.sculta` / `report.json`）。

## 1. 模型清单

| 模型包 | 内容 | 对应原画 / 素材 | 零件数 | 水密通过 |
|---|---|---|---:|---:|
| `models/screws` | 6 色圆头十字螺丝（圆头倒角 + 十字槽 + 螺纹杆 + 银色金属杆） | `assets_v2/screw_*.png`、`original_shapes.png` | 12 | 12/12 |
| `models/boxes` | 6 色三孔收集盒（圆角盒体 + 提手 + 白内衬 + 三角排布 3 孔）+ 青绿「解锁盒子」（挂锁 + 锁孔 + 4 文字块） | `assets_v2/box_*.png`、`box_locked.png`、`original_easy.png` | 45 | 45/45 |
| `models/tools` | 暂存槽（金属环+内盘）、加孔位/清空孔位/熔玻璃 3 个道具按钮、进度纸箱、金币、金/灰星星 | `assets_v2/slot_empty.png`、`icon_*.png`、`progress_box.png`、`coin.png`、`star_*.png` | 29 | 29/29 |
| `models/components_a` | 6 种异形糖果组件：云朵、心形、L、水滴、圆角矩形、药丸（白描边 + 彩色面 + 斜向高光带 + 3 颗异色十字螺丝） | `original_shapes.png`、`levels.json` 形状数据 | 42 | 42/42 |
| `models/components_b` | 6 种异形糖果组件：拱形、花瓣、圆角三角、六边形、星形、花朵 + 2 个 4 螺丝变体（云朵 4 / 心形 4） | `original_shapes.png`、`levels.json` | 58 | 58/58 |
| `models/gameplay_scene` | 3D 版对局场景：浅蓝背景板 + 白色顶托 + 2 激活盒（青/黄）+ 2 解锁盒子 + 5 暂存槽 + 进度纸箱 + 6 个层叠组件（L/云朵/拱/心/水滴/药丸，各 3 螺丝）+ 底部 3 道具按钮 | `original_easy.png` 构图 | 107 | 107/107 |

总零件数 293，全部通过 Sculta 水密/封闭性检查（watertight=true、consistent_winding=true、non_manifold=0、boundary=0、degenerate=0、nan=0）。

## 2. 与原画/素材的一致性

- **色板**：所有颜色取自 `assets_v2` / 原画色值：粉 `#FF9EC4`、珊瑚 `#FF8E7A`、薄荷 `#9BE3BC`、淡紫 `#C7AAF7`、奶油黄 `#FFE08A`、天蓝 `#9AD9F8`；收集盒 6 色与螺丝 6 色一一对应；解锁盒青绿 `#5FD9BB`；道具蓝 `#2E7BD6`；纸箱棕 `#D9A15A`；金币金 `#FFD34E`。
- **造型**：螺丝圆头十字槽 + 螺纹；收集盒竖向圆角方盒 + 提手 + 3 孔（孔位采用 `art_manifest.json` 的 `holesUV` 比例）；异形组件形状直接取自 `src/levels.json` 的归一化多边形（与游戏运行期渲染同源），白底外扩 7.5% 形成白描边，彩色面突出 1mm，斜向白色半透明高光带与彩色面求交裁切，3 颗异色螺丝按轮廓内间距 ≥30mm 自动布点。
- **场景构图**：按 `original_easy.png` 布局：顶部 4 盒（2 激活 + 2 解锁）、5 灰槽 + 进度箱、中间 6 个层叠组件（L/云朵/拱/心/水滴/药丸，带前后深度错层）、底部 3 道具按钮。
- **人物**：原画/游戏内没有人物角色，因此没有虚构人物；如后续需要吉祥物/人物角色，可在此基础上追加。

## 3. 导出与验证

- 每个模型包均由 `sculta_build` 离线重建并通过严格检查；`preview.png` 为四视图（正/背/侧/等轴），`blueprint.svg` 为工程图。
- `screws`、`boxes` lint 0 findings（盒子所有零件均为 FlushContact 贴合，无穿插）。
- `tools`、`components_a/b`、`gameplay_scene` 的 lint 警告来自**多层材质叠加件**（白底/彩色面/高光带、图标与按钮底板等浮雕层）的有意贴合/嵌入；所有零件自身均水密、无破面。场景中组件前后叠压为玩法所需的层叠关系。
- 可重复生成：`python tools/gen_sculta_models.py` 生成配方到 `tools/sculta_recipes/`；各模型包内 `recipe.sculta` 为最终实际构建配方。

## 4. 交付文件

- 3D 模型包：`models/`（24 MB，GLB/STL/3MF/预览/工程图/配方/报告）
- 预览拼图：`models/preview_sheet_3d.png`
- 压缩包：`release/jiesuoluoding_3d_models.zip`
- 游戏本体保持可玩：`dist/index.html`，`tests/smoke.mjs` 14/14、`tests/e2e.mjs` 15/15 通过。
