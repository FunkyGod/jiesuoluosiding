# 《结束螺丝钉》V4 开发交接规格（关卡数据 · 生成器 · 页面流程 · 验收）

> 角色：游戏策划 / 交接规格｜文档：`docs/planning/dev_handoff_v4.md`
> 配套：`docs/planning/levels_design_v4.md`（60 关逐关设计）、`docs/planning/levels_meta_v4.json`（机读参数）、`docs/planning/shapes_v3.json`（12 形状轮廓）、`docs/planning/art_v3.md` + `docs/planning/art_manifest_v3.json`（V3 素材接入）、`docs/planning/planner.md` v0.4（规则）、`docs/planning/QA_PLAN.md`（验收方法）。
> 范围：只定义「数据长什么样、生成器要满足什么、每个页面给开发什么」；不改代码/素材。V4 关卡参数以 `levels_meta_v4.json` 为唯一来源，旧 `levels_meta.json`/`levels_design.md` 作废。

---

## 1. 交付物与总体流程

| 文件 / 产物 | 作用 | 状态 |
| --- | --- | --- |
| `docs/planning/levels_design_v4.md` | 60 关逐关设计表（参数/形状池/难度定位/目标时长/一次性提示/复杂度说明/自检） | 本次交付 |
| `docs/planning/levels_meta_v4.json` | 机读 60 关参数 + 5 章信息 + 形状分层 + 色名，生成器与 UI 直接读取 | 本次交付 |
| `docs/planning/shapes_v3.json` | 12 种形状的归一化多边形（与 V3 原画/游戏/3D 同源） | 已有 |
| `src/levels.json` | 生成器按 V4 参数重生成后的 60 关完整数据（含 components/screws/covers/solution） | **待生成器重生成** |
| `assets_v3/` + `art_manifest_v3.json` | V3 111 张素材（对局/盒/槽/螺丝/组件/道具/星/金币/节点等） | 已有 |
| `assets_v4/` + `art_manifest_v4.json` | V4 页面级素材 20 张（74KB：操作键/返回/章节页签/关卡卡/角标/引导手/气泡/礼花/胜利飘带等）+ 复用 V3 清单 | 已有 |
| `docs/planning/pages_v4/` | V4 页面稿 19 张（title / map×5 章 / play_easy / play_hard / win / fail / pause / toolbox / toolbox_limited / settings / reset / tutorial×4）+ overview.png | 已有 |
| `docs/planning/originals_v3/` | V3 原画（easy/medium/hard/shapes/title/win + 对照图） | 已有（页面级原画待补，见 §5） |

**数据流**：`levels_meta_v4.json` + `shapes_v3.json` → 生成器（布局/螺丝/遮挡/染色/队列/乱序/求解）→ `src/levels.json`（每关 `verified:true`、`peak≤3`）→ 游戏运行时只读 → UI/渲染按 `art_manifest_v3.json` 取素材。

---

## 2. 关卡数据结构规格（`src/levels.json` v2 结构，保持不变）

### 2.1 顶层

```json
{
  "version": 2,
  "board": { "w": 360, "h": 640 },
  "tempSlots": 5,
  "shelf": 2,
  "palette": ["green","cyan","yellow","pink","purple","orange"],
  "shapes": { "cloud": {"poly": [[x,y],...], "aspect": 0.72}, ... 12 种 },
  "levels": [ /* 60 个关卡对象，按 id 1..60 顺序 */ ]
}
```

- `shelf=2`：顶架 2 个激活收集盒；另 2 个「解锁盒子」占位只显示队列后 2 盒预告，不可点、不进数据逻辑。
- `tempSlots=5`：基础暂存槽（加孔位可本关 +1，上限 7）。
- `palette`：V3 色名（绿/青/黄/粉/紫/橙）；V4 关卡 C=6 时用到 green/cyan/yellow/orange/purple/blue，`pink` 保留兼容。**按色名寻址，不用数组下标**。
- `shapes`：与 `docs/planning/shapes_v3.json` 完全一致（12 种，key 区分大小写：`cloud, heart, L, teardrop, rounded_rect, pill, arch, petal, tri, hex, star, flower`）。

### 2.2 单关字段

| 字段 | 类型 | 含义 / 约束 |
| --- | --- | --- |
| `id` | int 1–60 | 关卡号；数组下标 = id−1 |
| `chapter` | int 1–5 | 章节号（每章 12 关） |
| `chapterName` | string | 章名：云朵初阶 / 糖果阶梯 / 枫林叠影 / 阁楼深处 / 星夜终章 |
| `name` | string | 关卡名（60 个不重名中文短名，见 `levels_meta_v4.json`） |
| `hint` | string | 该关首次进入的一次性提示，**≤10 字**（与 meta 一致） |
| `colors` | int 3–6 | 颜色数 C；与 `levels_meta_v4` 的 `C` 一致 |
| `layers` | int 2–6 | 层数 L（组件 z ∈ [0, L−1]，且 max z = L−1、min z = 0） |
| `componentCount` | int 6–22 | 组件数 N = `components.length` |
| `fourCount` | int 0–21 | 4 螺丝组件个数 k（= 统计 `components[].screwCount==4` 的数量，k % 3 == 0） |
| `screwCount` | int | 总螺丝 n = `screws.length` = 3N + k，必为 3 的倍数 |
| `shuffle` | int | 实际施加的队列乱序次数（应等于 `shuffleTarget`；不达需重试或记录） |
| `shuffleTarget` | int 0–11 | 目标乱序 D（与 meta 的 `D` 一致，单调非递减） |
| `components[]` | array | 组件列表，见 §2.3 |
| `screws[]` | array | 螺丝列表，见 §2.4 |
| `covers[]` | int[][] | `covers[a]` = 被组件 a 覆盖的下层组件 id 列表（z 序正确、与 `coveredBy` 双向一致、与精确多边形相交一致） |
| `coveredBy[]` | int[][] | `coveredBy[b]` = 覆盖 b 的上层组件 id 列表；初始 topmost = `coveredBy[i].length===0` 的组件 |
| `boxes[]` | int[] | 收集盒颜色序列（按队列顺序，颜色为 0..C−1 的调色板下标或色名，与生成器约定一致）；`boxes.length = n/3`；每色盒数 = 该色螺丝数/3 且 ≥1；前 2 个为初始激活盒且不同色 |
| `solution[]` | int[] | 求解器给出的合法解：螺丝 id 的排列（长度 = n），按此顺序点每步合法并最终过关 |
| `peak` | int | 该解重放时的暂存槽峰值（**必须 ≤3**） |
| `verified` | bool | 求解器 + 校验全部通过标记（60/60 必须为 true） |

### 2.3 `components[i]`

```json
{ "id": 0, "shape": "cloud", "z": 0, "x": 180.0, "y": 400.0, "w": 120.0, "h": 86.0, "fill": 2, "screwCount": 3 }
```

- `shape`：12 种 key 之一，**必须属于该关 `levels_meta_v4.json` 的 `shapes` 白名单**（且 ⊆ 本章允许池）。
- `z`：0 = 最底层；`0 ≤ z < L`。
- `x,y`：组件中心逻辑坐标（360×640，y 向下）；`w,h`：轮廓外接盒尺寸（px）。
- `fill`：组件填充色索引（0..5，取 V3 糖果色板：pink/coral/mint/lilac/cream/sky，仅外观；同层相邻/上下层错色）。
- `screwCount`：3 或 4（= 该组件在 `screws[]` 中的螺丝数）。
- 轮廓多边形 = `shapes[shape].poly` 归一化坐标 × (w,h) + (x,y)；命中/遮挡/绘制都用同一份。

### 2.4 `screws[j]`

```json
{ "id": 0, "comp": 0, "x": 150.2, "y": 392.5, "color": 1 }
```

- `comp`：所属组件 id；`x,y`：逻辑坐标（必须在所属组件多边形内、组件内相邻螺丝间距 ≥34px、距轮廓边 ≥12px）。
- `color`：颜色下标 0..C−1（对应 `palette` 顺序）；**同一组件内颜色互不相同**。
- 约束：每色螺丝数 % 3 == 0；每色螺丝数 = 3 × 该色盒数；每色 ≥1 盒。

### 2.5 规则相关的读取约定（开发必读）

- **可点（topmost）**：组件存活 = 其任一螺丝未移除；组件 topmost = 存活且 `coveredBy` 中没有存活组件；只有 topmost 组件的螺丝可点。命中时**先只在 topmost 螺丝中找最近（≤24px）**，找不到再在 covered 螺丝中找最近做「被压住了」提示（修复旧版吞点击问题）。
- **盒/槽**：初始激活盒 = `boxes[0..1]`；点螺丝 → 同色且未满的激活盒（多盒同色取占用最高者）；否则进暂存槽；槽满 5 且无同色可清 → 爆槽失败；死局（槽满且无可清盒螺丝）自动失败。
- **清盒/补位**：盒子满 3 或 `cap≤0` → 清空并立即从 `boxes` 队列补入空位（跳过已清空）；随后把暂存槽同色螺丝自动补入架上盒子（按入槽先后，可连锁清盒）。
- **过关**：剩余螺丝 = 0 且暂存槽空且架上无盒（等价于全部组件掉落、盒全清）。
- **三星**：★通关；★★未用加孔位续命且未用熔玻璃；★★★未用任何道具（加孔位/续命/清空孔位/熔玻璃）且全程暂存槽峰值 ≤3。V4 全部关卡求解解峰值 ≤3，故 3★ 可达。

---

## 3. 生成器规格（重生成 `src/levels.json` 时必须满足）

### 3.1 输入

- 每关参数直接读 `docs/planning/levels_meta_v4.json`：`C/L/N/k/n/boxes/D`、`shapes`（白名单）、`hint`、`name`、`chapter`、`chapterName`。
- 轮廓读 `docs/planning/shapes_v3.json`（或 `src/levels.json.shapes` 同一份）。
- 固定种子：`seed = 20261227 + id × 1009 + attempt × 7919`（可调，但必须可复现）。

### 3.2 生成步骤（每关）

1. **布局**：在棋盘区（x 14–346、y 246–552，避开进度箱区域）按 `L` 层放置 `N` 个组件（每层 1–4 个）：从该关 `shapes` 白名单选形状与缩放（w 70–150、h 50–120），同层**任意相交即拒绝**（用精确多边形相交/扫描线，不再用 5px 采样），上层组件必须至少覆盖 1 个下层组件，初始 topmost ≥1 且两两不相交，全部组件不越界。
2. **螺丝**：按形状锚点表放 3 或 4 颗（k 个组件放 4 颗、其余 3 颗）；组件内颜色互异、间距 ≥34px、距边 ≥12px；螺丝必须在轮廓内。
3. **遮挡烘焙**：对每对 `zA > zB` 做精确多边形重叠（重叠面积 > 2px² 即算覆盖）→ `covers/coveredBy`；校验与几何一致（0 漏检、0 反向）。
4. **颜色分配**：按 §5.1 示例的每色螺丝数（3 的倍数、≤N）用 Havel-Hakimi 分配，保证每组件内颜色互异；4 螺丝组件优先；失败重试。
5. **保底队列**：按拓扑序轮转染色 + 队列按颜色轮次排列 → 保证 D=0 可解（峰值 ≤4）。
6. **乱序**：对队列做 D 次乱序（D = `shuffleTarget`）；优先用 target 求解（不通过再降 D，但**最终 `shuffle` 应尽量等于 `shuffleTarget`**；若降级需在数据中记录实际 `shuffle`）。
7. **求解器**：DFS/IDA* + 记忆化，剪枝 `峰值 > 3`（**V4 硬上限：peak_limit = 3**）；节点上限 300k、单关超时 3s；找到解后重放校验：解为 0..n−1 排列、每步 topmost、盒/槽规则合法、终局剩余 0/槽空/盒全清；记录 `peak`。
8. **落盘**：写 `id/chapter/chapterName/name/hint/colors/layers/componentCount/fourCount/screwCount/shuffle/shuffleTarget/components/screws/covers/coveredBy/boxes/solution/peak/verified`；`verified=true` 仅在 1–7 全部通过时写入。

### 3.3 构建期硬断言（任一失败不出包）

| # | 断言 | 值 |
| --- | --- | --- |
| 1 | 关卡数 / 章节 / 命名 | 60 关、5 章×12、60 关名不重名且与 `levels_meta_v4.json` 一致 |
| 2 | 逐关参数 | `colors/layers/componentCount/fourCount/screwCount/len(boxes)/shuffleTarget` 与 meta 完全一致 |
| 3 | 公式 | `n = 3N + k`、`n % 3 == 0`、`k % 3 == 0`、`0 ≤ k ≤ N`、`boxes = n/3` |
| 4 | 单调 | C/L/N/k/n/盒/D 全程非递减；L12→13、L24→25、L36→37、L48→49 的 N、n、D 严格递增 |
| 5 | 关键节点 | L1=3/2/6/0/18/6/0；L12=3/2/12/0/36/12/2；L13=4/2/13/0/39/13/3；L24=4/3/14/6/48/16/4；L25=5/3/15/6/51/17/5；L36=5/4/17/9/60/20/6；L37=5/4/18/12/66/22/7；L48=5/5/19/15/72/24/8；L49=6/5/20/15/75/25/9；L60=6/6/22/21/87/29/11（C/L/N/k/n/盒/D） |
| 6 | 形状 | 每关组件形状 ⊆ meta 的 `shapes` ⊆ 本章允许池；12 种形状按 L1/L2/L14/L17/L26/L29/L37/L40/L49/L52 首次登场 |
| 7 | 组件/螺丝 | 每组件 3 或 4 颗、组件内颜色互异、每色螺丝数 %3==0 且 ≥3、每色盒数 ≥1、前 2 激活盒不同色 |
| 8 | 几何 | 同层零相交；z≥1 组件覆盖 ≥1 下层；topmost ≥1 且两两不相交；`covers/coveredBy` 与精确几何一致；螺丝在轮廓内且间距达标 |
| 9 | 求解 | 60/60 `verified=true`、`solution` 合法可达过关、重放 `peak == field peak ≤ 3` |
| 10 | 提示 | 60 条 `hint` ≤10 字且与 meta 一致 |

### 3.4 与旧版（V3 数据）的差异（开发注意）

- 参数曲线全部换新：旧 `src/levels.json` 的 `C/L/N/k/n/D` 不再使用；新数据 L1 起就是 6 组件/18 螺丝（旧为 3 组件/9 螺丝），L60 为 22 组件/87 螺丝（旧 18/69）。
- 生成器需新增/保持：精确多边形重叠（替换 step=5 采样）、峰值上限 3、形状白名单按关读取、乱序达 target、`hint` 取 meta、`name/chapterName` 取 meta。
- 求解器/存档/UI 字段结构不变，前端无需改字段名，只需重生成数据并回归测试。

---

## 4. 页面流程与逐页交接规格

### 4.1 流程总览

```
[标题页 title] ──开始/继续──▶ [关卡选择页 select] ──点任意关卡节点──▶ [对局页 play]
     ▲                              ▲   ▲                                │
     │                              │   └──────── 返回/暂停/结算/失败 ────┤
     └──────── 返回标题 ────────────┘                                    ▼
                                                     ┌── 全部螺丝清零 ──▶ [过关结算 result] ──下一关/重玩/关卡──┐
                                                     ├── 爆槽/死局 ────▶ [失败面板 fail] ──重开/加孔位续命/返回关卡─┤
                                                     └── 暂停按钮 ─────▶ [暂停面板 pause] ──继续/重开/返回关卡/设置─┤
                                                                                                    [工具箱 toolbox] ◀──┘
                                                                                                    [设置 settings]
```

- 全流程无强制登录、无弹窗广告、无关卡锁；任意页面到任意关卡 ≤2 次点击（对局中 → 返回 → 目标关）。
- 所有页面共用 360×640 逻辑坐标、竖屏 9:16、安全区（顶部 44 / 底部 24 不放可点元素；右上平台胶囊区 x 268–348、y 12–44 避让）。

### 4.2 标题页 `title`

| 项 | 规格 |
| --- | --- |
| 目的 | 3 秒内让玩家点「开始/继续」，传达玩法与风格 |
| 展示 | 背景 `bg_light_v3.webp`（浅蓝斜光）；Logo `logo.png`（310×86，居中偏上 y≈120）；副标题「点螺丝 · 同色入盒 · 拆图案」；主按钮 `btn_primary.png`「开始 / 继续第 N 关」（有 `lastPlayed` 时显示关卡号，否则「开始游戏」）；次按钮 `btn_secondary.png`「选择关卡」；底部：本机星数 `x/180`、金币数（`coin.png` + 数字）、音效开关（小喇叭图标）；右上角留平台胶囊位 |
| 状态 | `lastPlayed`（0 表示未玩过）、`stars` 总数、`coins`、`settings.sound`、`flags.tutorialDone` |
| 交互 | 点主按钮 → 有进度则进入 `select` 并定位 `lastChapter`（或直接进入 `lastPlayed` 关卡，二选一：推荐进入 `select` 定位到 `lastChapter` 且「继续」按钮直达 `lastPlayed`）；点次按钮 → `select`；点音效 → 切换并持久化；点金币 → 打开 `toolbox` |
| 跳转 | → `select` / `play(lastPlayed)` / `toolbox` |
| 素材 | `bg_light_v3`、`logo`、`btn_primary`、`btn_secondary`、`coin`、`star_full`、`icon_settings`、`panel`（九宫格） |
| 验收 | 首屏 ≤1.5s 可点；主按钮热区 ≥44×44；无「开始游戏」以外的强制引导；断网可用 |

### 4.3 关卡选择页 `select`（5 章 60 关全部可点 · 无锁）

| 项 | 规格 |
| --- | --- |
| 目的 | 让玩家自由挑任意一关，同时看到星数/最佳分/关卡名/难度 |
| 展示 | 顶部标题「选择关卡」+ 返回标题按钮 + 金币数/工具箱入口；**章节页签** 5 个（第 1 章 云朵初阶 … 第 5 章 星夜终章，各显示本章星数 `x/36` 与章名，选中高亮）；**章节横幅**：章名 + 一句话主题 + 难度条（C/L/N/k/D 的 5 格或星级难度）；**12 个关卡节点**（3 列 × 4 行，`node_open` 未通关 / `node_clear` 已通关 / `node_current` 当前或最近游玩）：每个节点显示关卡号、**关卡名**（≤6 字，可两行或 11px 字）、3 颗小星（`star_full`/`star_empty`，已得金星）、最佳分（未通关显示「—」或隐藏）；节点下方小字标难度定位（教学/入门/…）可选；**「继续上次：第 N 关」**快捷按钮（定位 `lastPlayed`）；底部「工具箱」入口 |
| 状态 | `lastChapter`、`lastPlayed`、`stars[60]`、`best[60]`、`unlocked` 恒全开（无该字段）；**没有任何锁图标/灰锁/倒计时/前置条件** |
| 交互 | 点页签 / 左右滑动切章（0.2s 滑入）；点任意节点 → 立即进入该关（无确认框）；点「继续上次」→ 进入 `lastPlayed`；点金币/工具箱 → `toolbox`；点返回 → `title` |
| 跳转 | → `play(id)` / `title` / `toolbox` |
| 素材 | `bg_light_v3`、`node_open`/`node_clear`/`node_current`（60×60，2× 120×120）、`star_full`/`star_empty`（小尺寸 20–24px）、`chapter_tab`（可用 `panel` 九宫格 + 文字/色块，待美术补 5 章页签底图）、`btn_primary`/`btn_secondary`、`icon_settings`、`coin` |
| 验收 | 60/60 节点可点；锁节点 0；任意关 ≤1 次点击到达；切章 ≤1 次；节点显示星数与最佳分；L60 可直接进入；断网可用 |

### 4.4 对局页 `play`（核心页）

| 项 | 规格 |
| --- | --- |
| 目的 | 单手完成「点螺丝 → 同色入盒 → 满 3 清空 → 组件掉落」循环，10 秒看懂 |
| 顶部 HUD（y 0–56） | 左：暂停按钮 `icon_pause`（44×44 热区，圆蓝底）；中：「第 N 关」胶囊标题（可用 `panel` 九宫格）；右：平台胶囊区（x 268–348 避让） |
| 顶架盒（y 60–152） | 4 个盒位（每个 80×90）：前 2 个激活收集盒 `box_{color}.png`（颜色=队列前 2 盒，孔位 `holesUV`：(0.5,0.32)、(0.28,0.692)、(0.72,0.692)，已填孔叠加边长 30 的同色帽 `screw_{color}` 或小圆帽）；后 2 个「解锁盒子」`box_locked.png`（显示队列后 2 盒颜色剪影/色点，不可点） |
| 暂存槽（y 160–206） | 5 个 `slot_empty.png`（42×42，间距 10，居中）；已占用显示对应色螺丝帽（边长 30）；加孔位后最多 7 个（缩径 34） |
| 进度箱（y 168–200 右） | `progress_box.png`（52×40，中心约 (302,184)）+ 另画「进度 N%」文字（N = 已拧螺丝/总螺丝 四舍五入，0–100%）；不遮挡棋盘 |
| 棋盘（y 246–552，x 14–346） | 组件按 `z` 从底到顶绘制 `comp_{shape}_{tone}.webp`（`face` 矩形对齐可点轮廓；顶层饱和、被压层降饱和+透明度 0.86–0.92、螺丝换 `screw_gray`；解除遮挡 120ms 恢复；不重复投影）；每片后紧接该片螺丝：`screw_{color}.png`（逻辑 40×40，目标半径 r 时边长 2.5r，视觉 r≈14–15，命中半径 24）；被覆盖螺丝用 `screw_gray` 且不可点（点它 → 抖动 + 气泡「被上面的图案压住了」） |
| 底部道具栏（y 556–624） | 3 个按钮：`tool_slot`（加孔位）/`tool_clear`（清空孔位）/`tool_melt`（熔玻璃），90×68，间距 8–10，居中；右上角绿色「+」角标显示库存数字（数字由 2D 层画，或用 `icon_*` + `btn_tool` 组合并避免重字）；库存 0 置灰，点击弹来源提示 |
| 2D 覆盖层 | HUD 文字、关卡名（可选）、进度%、道具数量角标、引导手指/气泡、toast（一次性提示/被压住/槽满）、暂停/失败/结算面板、飞入/清盒/掉落的粒子与飘字（「+30」「+10」「连清 ×2」） |
| 状态 | `remaining`、`removed[]`、`compDropped[]`、`shelf[]`、`boxes[]`、`temp[color]`、`tempSlots`（5+加孔位）、`score`、`coinsEarned`、`chainCount`、`peakTemp`、`usedSlot/usedClear/usedMelt/usedRevive`、`meltMode`、`paused`、`overlay` |
| 交互 | 单指点按（≤300ms、位移≤14px）：先 UI 按钮 → 再棋盘命中（topmost 螺丝优先，≤24px 最近；否则 covered 螺丝提示；否则无反应）；道具点击进入对应模式（清空孔位立即执行需有槽内容；熔玻璃进入选螺丝模式，点空白取消）；切后台自动暂停 |
| 动画 | 螺丝按下 90ms → 飞入盒 240ms / 入槽 180ms；入盒落位 80ms；清盒 360ms；新盒上架 200ms；自动补盒 80ms/颗；组件掉落 120ms 蓄力 + 520ms 下落旋转淡出；露出 120ms；结算 ≤600ms 可点 |
| 跳转 | 全部螺丝清零 → `result`；爆槽/死局 → `fail`；暂停按钮/切后台 → `pause`；返回 → `select`（已操作 ≥3 步时轻确认一次「退出本关？进度不保存」） |
| 素材 | `bg_light_v3`、`comp_{shape}_{tone}`（72 张）、`screw_{color}`+`screw_gray`、`box_{color}`+`box_locked`、`slot_empty`、`tool_slot/clear/melt`、`progress_box`、`icon_pause`、`star_*`、`coin`、`panel` |
| 验收 | 60 关可通；L1 25–40s；点击反馈 ≤120ms；命中与判定一致；无锁；断网可玩；见 §5 |

### 4.5 过关结算页 `result`

| 项 | 规格 |
| --- | --- |
| 目的 | 给足成就感（三星 + 礼花 + 金币）并引导「下一关」 |
| 展示 | 暗场（深色半透明覆盖，参考图 3 黑底感）；三颗大星 `star_empty`→`star_full` 逐颗弹出（间隔 180ms，带弹跳 + `star_glow` 星芒）；评语：1★「过关啦」/ 2★「不错哦」/ 3★「干得漂亮，再下一城！」；金币行：`coin.png` + 「+N」（清盒×2 + 基础 30 + 星×10 + 首通 20）；本关最佳分（新纪录标记）；3★ 未达成原因逐条列出（如「用过续命」「暂存峰值 4 > 3」「用过熔玻璃」）；连清/盒数/步数摘要可选；按钮：主「下一关」（L60 改为「回关卡」）、次「重玩」「关卡」；若本关首次通关且解锁道具奖励（L 为 3/4/5 的倍数）显示奖励行「+1 加孔位 / 清空孔位 / 熔玻璃」 |
| 状态 | `stars`（1–3）、`score`、`coinsEarned`、`best`、`isNewBest`、`firstClear`、`starReasons[]`、`rewardItems[]` |
| 交互 | 点按钮（≤600ms 可点）；点遮罩不关闭；点「下一关」→ `play(id+1)`（id<60）或 `select`（id=60）；「重玩」→ `play(id)`；「关卡」→ `select` |
| 素材 | `panel`（九宫格暗底）、`star_full`/`star_empty`/`star_glow`、`coin`、`btn_primary`/`btn_secondary`、彩带礼花（代码绘制 40–60 片，6 形状×6 色） |
| 验收 | 三星逐颗动画；金币入账正确；下一关 1 次点击；L60 回关卡；不强制分享 |

### 4.6 失败面板 `fail`

| 项 | 规格 |
| --- | --- |
| 目的 | 说清败因、给最低成本继续（重开/续命/换关） |
| 展示 | 底部滑入半屏面板（≤250ms，保留棋盘上半部可见）；标题「暂存槽满啦」（爆槽）或「没有能清盒的螺丝了」（死局）；副文案「先清掉同色盒，或加一个孔位继续」；三按钮：**加孔位续命**（主按钮；每关首次免费，之后消耗 1 个加孔位；无库存灰显并注来源）、**重开本关**、**返回关卡**；小字「也可以先跳过这关，去关卡页选别的」；显示本关已用道具/峰值（可选） |
| 状态 | `failReason`（`temp_full` / `deadlock`）、`freeReviveAvailable`、`items.slot` |
| 交互 | 续命：`tempSlots+1`（≤7），面板收起立即继续当前局面；重开：重置本关到初始（≤300ms，无二次确认，道具不返还也不额外扣）；返回：`select`；不扣星、不扣金币 |
| 素材 | `panel`、`btn_primary`/`btn_secondary`、`icon_slot`、`slot_empty` |
| 验收 | 失败面板 ≤250ms；重开 ≤300ms 可操作；每关至少 1 次免费续命；用过续命本关不可 3★ 并在结算说明 |

### 4.7 暂停面板 `pause`

| 项 | 规格 |
| --- | --- |
| 展示 | 半透明遮罩 + 面板「歇口气」+ 按钮：继续、重开本关、返回关卡、设置（音效开关/重置进度）；可选显示当前进度% 与已用道具 |
| 交互 | 切后台自动打开（不消耗时间/不计失败）；继续无惩罚；重开/返回同上 |
| 素材 | `panel`、`btn_primary`/`btn_secondary`、`icon_settings` |
| 验收 | 切后台恢复不丢状态；暂停期间不响应棋盘点击 |

### 4.8 工具箱 `toolbox`

| 项 | 规格 |
| --- | --- |
| 目的 | 用金币购买 3 种道具（不卖关卡/数值/体力，无内购无广告） |
| 展示 | 弹层：金币余额；3 行商品：加孔位 60 金币（上限 3）、清空孔位 80 金币（上限 3）、熔玻璃 120 金币（上限 2）；每行：`icon_*` + 名称 + 当前库存/上限 + 价格 + 「购买」按钮（金币不足/达上限灰显）；下方说明「金币靠通关获得，每关首次失败免费续命」；关闭按钮 |
| 状态 | `coins`、`items{slot,clear,melt}` |
| 交互 | 点购买 → 扣金币、库存 +1、按钮回弹 + 「叮」；不足/上限只提示不扣；点遮罩/关闭返回来源页 |
| 素材 | `panel`、`coin`、`icon_slot`/`icon_clear`/`icon_melt`、`btn_primary`/`btn_secondary` |
| 验收 | 价格/上限正确；无内购/广告入口；金币不足不扣款 |

### 4.9 设置 `settings`

| 项 | 规格 |
| --- | --- |
| 展示 | 弹层：音效开关（默认开，存 `settings.sound`）、重置进度（二次确认，清星/金币/道具/进度，60 关仍全部可点）、版本号、调试信息仅 `window.__JSL` 可读不展示 |
| 交互 | 切换音效即时生效；重置需确认；关闭返回 |
| 素材 | `panel`、`icon_settings`、`btn_primary`/`btn_secondary` |
| 验收 | 设置持久化；重置后 60 关仍全开 |

### 4.10 引导与一次性提示（覆盖层）

| 项 | 规格 |
| --- | --- |
| L1 分步引导 | 手指图标（代码绘制或待补 `guide_finger.png`）+ ≤10 字文案，4 步：点螺丝→同色盒→满 3 清空→拆光掉落；不锁输入，L1 右上「跳过引导」；`flags.tutorialDone` 只触发一次 |
| 一次性规则提示 | 胶囊 toast（宽 ≤300、高 44、3s 淡出，不遮棋盘、点任意处消失）：被压住/暂存槽/槽将满/预告/新颜色/4 螺丝/多层/高难关；每条全存档只出现一次（`flags.hints`/`flags.jumpHints`） |
| 每关 hint | 进入关卡时按 `levels.json` 的 `hint`（≤10 字）显示一次 toast（若 `flags.jumpHints[level]` 未记录）；跳关进入高难关再叠加 §5.2 通用提示（按首次元素） |
| 提示文案 | 以 `levels_meta_v4.json` 的 `hint` 为准（60 条全部 ≤10 字，见 `levels_design_v4.md` §4） |
| 素材 | `toast` 可用 `panel` 九宫格；手指/气泡待美术补（P1 可补 2–3 张引导图） |
| 验收 | 提示只出现一次、不阻断点击；文案 ≤10 字；L1 首点跟手指必入盒 |

---

## 5. 验收清单（给开发自测 / 测试 / Lead）

### 5.1 数据与关卡（生成后跑脚本）

- [ ] ★60 关全部生成，`verified=true`；`solution` 重放合法、可达过关、`peak == field peak ≤ 3`（60/60）。
- [ ] ★逐关 `colors/layers/componentCount/fourCount/screwCount/len(boxes)/shuffleTarget/name/hint/chapterName` 与 `levels_meta_v4.json` 完全一致；`shuffle == shuffleTarget`（或差异有记录且 ≤1）。
- [ ] ★单调：C/L/N/k/n/盒/D 非递减；跨章边界 L12→13、L24→25、L36→37、L48→49 的 N、n、D 严格递增；关键节点 10/10 与 `levels_design_v4.md` §3 一致。
- [ ] ★结构：每组件 3~4 螺丝、组件内颜色互异、每色螺丝数 %3==0 且每色盒数≥1、前 2 激活盒不同色、`n=3N+k`、`boxes=n/3`。
- [ ] ★几何：同层零相交；topmost ≥1 且两两不相交；`covers/coveredBy` 与精确多边形重叠一致（0 漏检/0 反向）；每组件 z≥1 至少覆盖 1 个下层；螺丝在轮廓内且间距 ≥34px、距边 ≥12px。
- [ ] ★形状：每关形状 ⊆ 该关白名单 ⊆ 本章允许池；12 形状按 L1/L2/L14/L17/L26/L29/L37/L40/L49/L52 首次登场。
- [ ] ★提示：60 条 hint ≤10 字且与 meta 一致；关卡名 60 个不重名。
- [ ] 难度体感：L1 25–40s；L1–L12 中位 ≤65s；全 60 关中位 60–110s；L57–L60 约 90–130s；无单关 >180s。
- [ ] 三星可达：求解解峰值 ≤3 且零道具可通 60/60；3★ 条件「零道具 + 峰值 ≤3」；结算逐条说明未达成原因。
- [ ] 抽查关卡：L1（教学）、L2（强制暂存槽）、L15（首个 4 螺丝组件）、L17（三角）、L29（首个 L 形）、L37（首个 5 色/拱形）、L40（首个 5 层/花瓣）、L49（首个 6 色/星形）、L52（花朵）、L54（首个 6 层）、L60（终章 87 螺丝/29 盒/D11）逐关手玩通过。

### 5.2 无锁跳关与存档

- [ ] ★关卡页 60/60 节点可点，无锁图标、无 `unlocked` 字段；任意关从任意页 ≤2 次点击到达；随机切关 20 次不崩溃、无残留状态。
- [ ] ★跳关首次提示：按新元素触发一次性 toast，不遮棋盘、不锁输入、只出现 1 次；失败面板三出口（重开/免费续命/返回关卡）。
- [ ] ★存档：星/最佳分/金币/道具/`lastPlayed`/`lastChapter`/`flags` 在刷新/杀进程后保留；旧档（含 `unlocked` 或旧 items 字段）正常加载并迁移；localStorage 不可用时降级内存不崩溃。

### 5.3 页面与交互

- [ ] ★标题页 → 关卡页 → 对局 → 结算 → 下一关/重玩/关卡 全链路可走通；L60 结算按钮为「回关卡」。
- [ ] ★关卡页：5 章页签 + 12 节点/章；节点显示关卡名、3 星、最佳分；切章/滑动/继续上次可用。
- [ ] ★对局页：HUD/顶架（2 激活 + 2 解锁盒占位）/5 暂存槽/进度箱 + %/棋盘/3 道具栏位置正确，互不重叠、点击不穿透；右上平台胶囊避让。
- [ ] ★命中：topmost 螺丝优先（≤24px 最近）；被覆盖螺丝只提示「被压住了」不穿透；熔玻璃可点任意螺丝；命中与 2D 版 100% 一致（同关 100 次点击对拍）。
- [ ] ★道具：加孔位（槽 +1，上限 7，续命同款）、清空孔位（移除槽内螺丝并同步扣该色队尾盒孔位，槽空不可用）、熔玻璃（移除任意螺丝并扣孔位，限 2 次/关）；库存 0 灰显不扣；无内购/广告。
- [ ] ★三星/金币：★通关、★★未用续命/熔玻璃、★★★未用任何道具且峰值 ≤3；清盒 +2、过关 +30、星 +10、首通 +20；连清 +20/+40/…；结算页动画/评语/原因/奖励行正确。
- [ ] ★失败：爆槽与死局都能触发；面板 ≤250ms；重开 ≤300ms；免费续命 1 次/关；失败不扣星/金币。
- [ ] 暂停/切后台：自动暂停、继续无惩罚、暂停菜单四按钮可用。
- [ ] 工具箱/设置：购买/上限/余额校验；重置进度二次确认；音效开关持久化。
- [ ] 引导：L1 四步 + 跳过；一次性提示不重复；hint ≤10 字。

### 5.4 移动端、离线与性能

- [ ] ★竖屏 9:16–20:9 无裁切/无拉伸；刘海与底部手势区避让；360×640 逻辑坐标等比缩放居中。
- [ ] ★触控：单指点按（≤300ms、位移≤14px）；滑动/长按/双击/第二指无效；飞行动画期间预输入 1 次生效；按钮热区 ≥44×44。
- [ ] ★离线单文件：断网/飞行模式打开可完整玩 60 关；无 http(s) 外链、无网络请求、无外部字体/CDN；单文件 ≤3MB（目标 ≤1.8MB）。
- [ ] ★性能：中端机 60fps、低端 ≥45fps；L60（22 组件/87 螺丝/6 层）连玩 60 秒无明显掉帧；首屏可交互 ≤1.5s；无 console error；连玩 10 关内存不持续上涨。
- [ ] 真机浏览器：Android Chrome / iOS Safari / 微信内置浏览器各跑 L1、L15、L37、L54、L60 各 1 局。
- [ ] 音效：首次点击激活；静音生效并持久化；切后台恢复不叠音。

---

## 6. 美术页面稿与素材对照（美术已交付 V4 页面稿，开发照此接入）

> **V4 页面稿已由美术交付**：`docs/planning/pages_v4/*.png`（19 张，含 5 章关卡页、对局易/难、结算、失败、暂停、工具箱、设置、重置、4 步引导）+ `assets_v4/`（20 张页面级素材，74KB）+ `art_manifest_v4.json`（`pages[].assets` 给出每页用到的素材名，`assets` 为 V4 新增素材及九宫格切边 `slice`，`reuse` 为复用的 V3 素材清单）。**开发以 `art_manifest_v4.json` 为素材索引，以本文 §4 为交互/状态规格**；页面稿与 §4 有出入时以 §4 为准并回报 Lead。

| 页面 | V4 页面稿（`pages_v4/`） | V4 新增素材（`assets_v4/`） | 复用 V3 素材（`assets_v3/`） | 开发要点 |
| --- | --- | --- | --- | --- |
| 标题页 | `page_title.png` | `action_green`、`nav_back`、`chapter_*`（如需） | `bg_light_v3`、`logo`、`icon_settings`、`star_full`、`comp_*`/`screw_*`（装饰） | 主按钮用 `action_green` 九宫格 + 代码文字「开始/继续第 N 关」；装饰组件仅展示不参与逻辑 |
| 关卡选择页 | `page_map.png`、`page_map_ch2..ch5.png` | `nav_back`、`case_icon`、`chapter_on`/`chapter_off`、`card_level`、`count_badge` | `bg_light_v3`、`node_open`/`node_clear`/`node_current`、`star_full`/`star_empty` | 5 章页签 + 12 节点/章；节点 60/60 全可点无锁；序号/关卡名/最佳分由代码文字叠加在 `card_level`/节点上；已得星叠小星 |
| 对局页 | `page_play_easy.png`、`page_play_hard.png` | `tutorial_hand`、`tutorial_bubble`、`advice_slot`、`count_badge`、`party_0..2` | `bg_light_v3`、`comp_{shape}_{tone}`（72）、`screw_{color}`+`screw_gray`、`box_{color}`+`box_locked`、`slot_empty`、`progress_box`、`tool_slot/clear/melt`（或 `btn_tool`+`icon_*`）、`icon_pause`、`coin` | 组件 `face` 对齐可点轮廓、`holesUV` 定盒孔、螺丝按色名寻址（40×40 图按 2.5r 绘制）、被压层降饱和+透明、不重投影阴影；`tool_*` 整张显示含文字与加号（勿再叠文字/加号），角标数字用 `count_badge` 或代码 |
| 过关结算页 | `page_win.png` | `victory_ribbon`、`party_0..2`、`action_green`/`action_pale`、`count_badge` | `panel`、`star_full`/`star_empty`/`star_glow`、`coin` | 三星逐颗 + 礼花；评语/金币/原因/奖励行代码文字；主按钮「下一关」（L60「回关卡」） |
| 失败面板 | `page_fail.png` | `action_green`（续命）、`action_pale`（重开/返回）、`nav_close` | `panel`、`slot_empty`、`icon_slot` | 标题/副文案代码文字；三按钮：加孔位续命（首次免费）/重开本关/返回关卡 |
| 暂停 | `page_pause.png` | `action_green`、`action_pale`、`nav_close` | `panel`、`icon_pause` | 继续/重开/返回关卡/设置 |
| 工具箱 | `page_toolbox.png`、`page_toolbox_limited.png` | `action_green`/`action_muted`、`case_icon`、`count_badge`、`nav_close` | `panel`、`coin`、`icon_slot`/`icon_clear`/`icon_melt` | 3 商品行：图标+名称+库存/上限+价格+购买；金币不足/达上限用 `action_muted` 置灰 |
| 设置/重置 | `page_settings.png`、`page_reset.png` | `sound_on`/`sound_off`、`action_green`/`action_danger`、`nav_back`、`nav_close` | `panel`、`icon_settings` | 音效开关；重置进度二次确认（`action_danger`） |
| 引导 | `page_tutorial.png`、`page_tutorial_2..4.png` | `tutorial_hand`、`tutorial_bubble`、`advice_slot` | `panel` | 手指图标 + 气泡文案（代码文字 ≤10 字）；不锁输入、可跳过 |

**美术/素材接入规则（以 `art_v3.md` 为准）**：① 组件 `comp_{shape}_{tone}.webp` 用 `face` 矩形对齐实例可点轮廓，整图目标宽 `W × logicalW / face[2]`、高 `H × logicalH / face[3]`，中心落在实例 (x,y)；② `sockets` 只是原画示范点，实际螺丝位置用关卡数据；③ 组件按底到顶绘制，每片后紧接该片螺丝，顶层可 0.86–0.92 透明度透出下层，被压层降饱和+透明、螺丝换 `screw_gray`，解除遮挡 120ms 恢复，阴影已烘焙不重投影；④ 螺丝 40×40 图按目标半径 r 绘制边长 2.5r，金属边与槽纹不调色；⑤ 盒 80×90，孔心 `holesUV` = (0.5,0.32)、(0.28,0.692)、(0.72,0.692)，已填孔叠边长 30 同色帽；`box_locked` 已印「解锁盒子」仅作预告不可点；⑥ `node_open/clear/current` 全部可点无锁；⑦ `tool_*` 整张含名称与加号，若改用 `btn_tool`+`icon_*` 需代码画文字与角标，两套择一避免重字；⑧ 进度百分比、星级、关卡名、按钮文字、金币数字全部由代码绘制（清晰可改）；⑨ 背景键 `bg_light_v3`（旧 `bg_light` 不再用）；⑩ 只打包 `art_manifest_v4.json` 的 `assets`+`reuse`，排除 `preview_sheet.png`。

---

## 7. 给 Lead 的放行顺序

1. 开发按 `levels_meta_v4.json` + `shapes_v3.json` 改生成器（精确重叠、峰值 ≤3、形状白名单、乱序达 target、hint/name 取 meta）→ 重生成 `src/levels.json` → 跑 §5.1 数据断言。
2. 前端接入 V3 素材（`art_v3.md` 规则）+ 按 §4 页面规格补/改页面（重点：关卡选择页 60 节点全开 + 关卡名/星/最佳分；对局页 V3 组件/盒/槽/进度；结算/失败/暂停/工具箱）。
3. 跑 §5.2–5.4 验收；真机回归 L1、L2、L15、L17、L29、L37、L40、L49、L52、L54、L60。
4. 美术按 §6 补页面级素材（章节页签、引导手指、结算/失败可选插画），每张先给用户确认。
