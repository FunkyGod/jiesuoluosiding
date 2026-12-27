# 《结束螺丝钉》v5.0 · 3D 立体异形组件版（正式上架精品版）

拆螺丝解谜（解压向）：一堆糖果色异形图案层层压着，每个图案钉着 3～4 颗不同颜色的十字螺丝；点一下拧下来，同色飞进顶部收集盒（3 孔满清空）；图案上的螺丝拧光，整个图案掉落并露出下层图案——所有图案掉落、所有螺丝清零过关。

- **形态**：竖屏 9:16 · 单手触屏 · 离线单文件 H5（原生 Canvas 2D，零依赖、无外链，约 2.3 MB）
- **关卡**：60 关（5 章 × 12 关）按 V4 重新设计，全部开放、任意切换、无关卡锁；颜色 3→6、层数 2→6、组件 6→22、4 螺丝组件 0→21、螺丝 18→87、队列乱序 D 0→11 严格递增；60/60 求解器验证，全部可三星（暂存峰值 ≤4）
- **美术**：V3 原画确认后加工 111 项 V3 运行素材（`assets_v3/`）+ V4 页面设计稿与切图 + V5 20 张页面稿、36 项精品化切图（`docs/planning/pages_v5/`、`assets_v5/`，共 165 项内联素材）
- **上架材料**：应用图标 1024/512/192、商店封面 1080×1920、横幅 1920×1080、6 张真实实机商店截图（`release/marketing_v5/`）；`docs/RELEASE_NOTES_v5.md`、`docs/PRIVACY.md`、`docs/planning/store_listing_v5.md`、`docs/planning/launch_readiness_v5.md`
- **精品化与上架能力**：V5 页面/九宫格面板/五态按钮；首关四步可跳过教学；自定义重置弹窗；过关金币滚动/新纪录/三星条件 chip/里程碑奖励提示；程序化背景音乐 + 音效 + 震动反馈；地图 3×4 大卡 + 左右滑动切章；PWA 图标/清单、横屏竖屏提示、版本号
- **团队**：游戏策划（V4 60 关重设计 + 开发交接 + QA 清单）、美术（V3 原画/素材 + V4 全页面设计稿/切图）、Lead（V4 关卡生成、游戏实现、页面接入、测试与整合）

## 快速开始

```bash
python build.py              # 生成 dist/index.html（内联关卡 + assets_v3/v4/v5）
python tools/gen_all_parallel.py 10   # 并行重生成 60 关（含求解器验证 + 关卡名/提示合并）
node tests/smoke.mjs         # 冒烟测试（需系统 Chrome）
node tests/e2e.mjs           # 端到端验收（60 关回放、暂停/设置/重置、道具、失败续命、存档）
node tests/responsive.mjs    # 6 种视口 + 横屏提示 + L60 FPS + 教学跳过 + 地图滑动切章
node tests/interaction_audit.mjs # 交互动效回归：螺丝飞入/组件掉落/暂存槽顺序/预告盒/存档继续
node tests/mobile_shots.mjs  # 手机视口截图（tests/mobile_shots/）
```

本地预览：直接打开 `dist/index.html`（离线单文件），或：

```bash
python -m http.server 8787 --directory dist
# 本机 http://127.0.0.1:8787/ ；同 Wi-Fi 手机 http://<本机IP>:8787/
```

## 玩法

| 元素 | 规则 |
|---|---|
| 异形组件 | 云朵/心形/L/水滴/圆角矩形/药丸/拱形/花瓣/圆角三角/六边形/星形/花朵；每个钉 3~4 颗异色十字螺丝 |
| 层叠遮挡 | 上层组件覆盖下层组件；被压住的组件整体灰化、螺丝不可点（点击提示「被上面的图案压住了」） |
| 掉落 | 组件螺丝全拧光 → 组件掉落 → 露出下层组件与螺丝 |
| 收集盒 | 顶部 2 个彩色三孔激活盒 + 2 个「解锁盒子」预告位；满 3 孔清空 +30 分 +2 金币，下一盒补入 |
| 暂存槽 | 架上无同色盒进 5 个暂存槽；新盒上架/清盒后同色自动补入 |
| 失败 | 槽满且无同色盒可接（或死局自动判负）；可免费加孔位续命（每关首次）、重开本关、返回关卡 |
| 过关 | 所有组件掉落、所有螺丝清零 → 三星结算 + 金币 |
| 道具 | 加孔位 / 清空孔位 / 熔玻璃（初始各 1，通关赠送 + 金币购买，无内购无广告） |

## 目录结构

```
docs/GDD.md                      最终设计定案 v2.0
docs/planning/planner.md         策划案 v0.4（异形组件版）
docs/planning/levels_design_v4.md  V4 60 关逐关设计表
docs/planning/levels_meta_v4.json  V4 关卡名/提示/参数机读数据
docs/planning/dev_handoff_v4.md    V4 开发交接与验收清单
docs/planning/art_pages_v4.md     V4 全页面美术设计规范
docs/planning/pages_v4/           V4 14 张页面设计稿
assets_v4/                        V4 页面切图（20 项）
docs/planning/ui_art_review_v5.md V5 美术/UI 评审与改进方案
docs/planning/ui_ux_v5_spec.md    V5 UI/UX 规格与动效/验收清单
docs/planning/art_pages_v5.md     V5 页面美术规范（九宫格/坐标）
docs/planning/pages_v5/           V5 20 张页面设计稿
assets_v5/                        V5 精品化切图 + 应用图标
release/marketing_v5/             商店封面/横幅/图标/6 张实机截图
release/jiesuoluoding_v5_final.zip V5 完整发布包
docs/RELEASE_NOTES_v5.md          v5.0 更新说明
docs/PRIVACY.md                   离线隐私说明
docs/planning/store_listing_v5.md 商店文案
docs/planning/launch_readiness_v5.md 上架 QA 与真机测试矩阵
docs/planning/QA_PLAN.md         策划数据验收与最终 QA 清单
docs/planning/art.md             美术规范 V2
docs/planning/art_manifest.json  素材清单（assets_v2）
docs/planning/originals_v2/      9 张确认原画 + 提示词
assets_v2/                       46 项运行素材 + preview_sheet.png
src/game.js                      游戏逻辑 / 渲染 / 输入 / 音效 / 存档
src/levels.json                  60 关数据（含 solution / covers / verified）
src/template.html                单文件模板
build.py                         单文件构建（优先 assets_v2）
tools/gen_levels.py              关卡生成器 + DFS 求解器
tools/gen_all_parallel.py        并行生成 60 关 + 合并关卡名
tests/                           冒烟 / 端到端 / 手机截图测试
dist/index.html                  最终可玩单文件
```

## 已验证

- 60/60 关求解器解按运行时规则回放全部通关、0 非法步、峰值 0–3；全部 verified
- 难度参数（C/L/N/k/n/D）单调不回退、跨章边界严格递增；关键节点与策划表一致
- UI：标题 → 关卡页（5 章任意章节/任意关可点，含 L60）→ 对局 → 结算/失败/续命 → 工具箱购买 → 存档刷新保留
- 道具：加孔位 / 熔玻璃 / 清空孔位；被压住螺丝点击不改变状态
- 移动端 390×844 2× 视口适配；0 console error / 0 页面异常 / 无外链请求
