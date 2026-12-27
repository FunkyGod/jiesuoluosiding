# 《结束螺丝钉》V5 商店宣传物料

交付目录为 [release/marketing_v5](../../release/marketing_v5/)。[总览](../../release/marketing_v5/preview_sheet.png) 用于选图，商店展示请取各自的原尺寸 PNG。共 9 张发布成图和 1 张总览，均为不透明 RGB。

## 主视觉

| 文件 | 像素尺寸 | 用途与画面文案 |
|---|---|---|
| [icon_1024.png](../../release/marketing_v5/icon_1024.png) | 1024 × 1024 | 应用图标。沿用 `assets_v5/icon_512.png` 的字标、粉云与薄荷心形构图，用矢量路径重绘。正方形满底，圆角由分发端裁切。 |
| [cover_1080x1920.png](../../release/marketing_v5/cover_1080x1920.png) | 1080 × 1920 | 竖版封面。主标题「结束螺丝钉」，副标题「拧下螺丝，层层拆开」，卖点「60 关 · 离线单文件 · 无广告」。 |
| [banner_1920x1080.png](../../release/marketing_v5/banner_1920x1080.png) | 1920 × 1080 | 横幅。左侧「结束螺丝钉」「60 关自由选，离线玩，无广告」，右侧为叠放的云朵、水滴和心形组件。 |
| [preview_sheet.png](../../release/marketing_v5/preview_sheet.png) | 2160 × 1580 | 内部选图与校对。上排为图标、横幅和封面，下排按推荐顺序展示六张商店图。 |

## 商店截图

六张均为 **1080 × 1920**。手机框内从左上角 **(150, 196)** 起完整放入 **780 × 1688** 的实机截图。保留游戏自身上下留边、关卡状态及数值。标题、装饰和边框均在截图区域外。不同截图来自独立测试场景，金币和存档进度互不关联。

| 成图 | 标题 | 副标题 | 来源（相对项目根目录） |
|---|---|---|---|
| [store_01_title.png](../../release/marketing_v5/store_01_title.png) | 离线也能玩 | 单文件打开，专心解谜无广告 | `tests/v5_shots/01_title.png` |
| [store_02_map.png](../../release/marketing_v5/store_02_map.png) | 60 关自由选择 | 五个章节，想从哪关开始都行 | `tests/v5_shots/02_map.png` |
| [store_03_play_L1.png](../../release/marketing_v5/store_03_play_L1.png) | 拧开糖果色组件 | 拆光一片的螺丝，露出下一层 | `tests/v5_shots/03_play_L1.png` |
| [store_04_play_L60.png](../../release/marketing_v5/store_04_play_L60.png) | 看预告，排顺序 | 同色入盒，给暂存槽留点空间 | `tests/v5_shots/06_play_L60.png` |
| [store_05_win.png](../../release/marketing_v5/store_05_win.png) | 挑战三星通关 | 不用道具和续命，暂存不超过四颗 | `tests/v5_shots/09_win.png` |
| [store_06_toolbox.png](../../release/marketing_v5/store_06_toolbox.png) | 通关攒金币 | 加孔位、清空孔位、熔玻璃 | `tests/shots/08_toolbox.png` |

第 5 张的三星条件按 `src/game.js` 中的 `computeStars()` 校对。暂存数量指整局峰值。离线和无广告文案适用于本次交付的单文件版。若渠道要求纯实机截图，可直接取上表来源文件。

## 重新导出

在项目根目录运行以下命令。绘图依赖 Windows 微软雅黑粗体、Node.js 可解析的 `@napi-rs/canvas@1.2.1`、项目内的 `docs/planning/originals_v3/draw.cjs`，以及带 Pillow 的 Python 环境。

```powershell
node docs/planning/marketing_sources_v5/marketing.cjs
python docs/planning/marketing_sources_v5/compose.py
```

第一步输出主视觉与六个空框。第二步按原尺寸放入截图并重新打开成图，逐像素比对框内 RGB 与原图，检查主视觉尺寸与不透明度，最后生成总览。两步会重写本目录的同名营销图。更新实机截图时应保留相同分辨率，或同步调整边框和校验区域。
