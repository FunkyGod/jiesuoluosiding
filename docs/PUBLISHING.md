# 《结束螺丝钉》v5.0 发布记录（PUBLISHING）

> 主版本（`dist/index.html` + `src/` + `assets*/`，2.28 MiB 单文件离线 H5）保持不变；各平台适配产物由 `tools/` 脚本生成到 `publish/`（不入 Git）。发布账号：GitHub `FunkyGod`、TapTap 开发者平台 `588792`「猫咪不吃愚的taptap工作室」、TapTap Play「古妞妞」、小红书（redapp `thirdAgent`）、抖音小站 CLI、Cloudflare `funkygod.vip`。
> 按用户明确要求（2026-12-27）：**B站 Toy 本次不发布、不适配、不登录、不授权、不提审，也不为白名单打扰用户**。
> 记录时间：2026-12-27（北京时间）。

## TapTap 开发者平台 H5 可选激励视频接入（2026-12-29 22:10 北京时间）

> 范围：仅 TapTap 开发者平台 H5 包（app `1220569`）加入玩家主动点击的可选激励视频入口；TapTap Play 社区版、小红书、抖音及其它平台包保持原样（小红书 zip sha256 与抖音 zip sha256 未变，TapTap Play 包体大小未变）。主版本 `dist/index.html` 未改动（2,407,006 B，sha256 `808fa227a59c239aa0de84588e645529fb48e0d726aada56403cc3976ce47074`）。用户已全权授权签署 TapTap 激励计划（现金 100% · 激励点数 0%）并在 H5 接入自愿激励广告，游戏始终免费、无强制广告、不阻断游玩。

### 接入与验证

- 官方依据：`taptap-cli development docs --sources ads`、`taptap-cli development docs ads`、`taptap-cli development integrate ads --check --app-id 1220569 --dev-id 588792`、`taptap-cli development template ad-manager --app-id 1220569 --dev-id 588792`。
- 广告配置回读：`game-service ad-config get` → `status=active`、`selected_space_id=1065044`、`ad_spaces=[1065044(横), 1065042(竖)]`；`integrate ads --check` 通过，`can_generate_code=true`。
- 入包实现（`tools/build-adapters.mjs` 的 `TAPTAP_AD_SCRIPT`，仅构建 TapTap 开发者平台 H5 zip 时注入）：按官方模板调用 `tap.createRewardedVideoAd({ adUnitId: '1065044', orientation: 'portrait' })`，先 `load()` 再 `show()`；仅在 `onClose` 回调 `result.isEnded === true` 时发放奖励；每日 1 次，奖励 30 金币（写入现有 `jsls_save_v2` 存档并记录 `jsls_taptap_ad_reward_date`）；入口只出现在标题页底部，由玩家主动点击，进入关卡/地图自动隐藏；无 `tap` SDK 时入口隐藏且不影响主线；加载失败、展示失败、提前退出均只显示非阻断提示、不发奖；不自动弹广告。
- 真实广告代码确认进包：`publish/taptap-platform/jiesuoluosiding-h5.zip` 内 `jiesuoluosiding/index.html` 含 `tap.createRewardedVideoAd`、`adUnitId:'1065044'`、`onClose`、`isEnded`、`__JSL_TAPTAP_AD__`（同时更新设置页文案为「可选激励视频 · 无内购」，并同步更新商店简介/开发者的话如实披露可选激励视频）。
- 本地无头验证（mock `tap`，`publish/taptap-platform/index.html`）：无 SDK（入口隐藏、主线进入地图正常）、完整观看（+30 金币落盘且当日再次点击不发奖）、提前退出（不发奖并提示）、load 失败/ show 失败（不发奖、非阻断提示、无异常）全部 PASS。
- 产物：`publish/taptap-platform/jiesuoluosiding-h5.zip` 1,373,075 B，sha256 `c2af1145952e6ab44adc80f53470763a349507f961a55b6ea992ebcc147a4e40`；包内 HTML 2,413,604 B，sha256 `495b2c5ee15faa3b3948b1e92919219b256c19286156bbaca50c4871d06e2153`；预检 archive_preflight violations=[] / warnings=[]。

### 平台提交与回执

- 草稿：基于 `1610826` 创建 `V-20261229`（draft `version_id=1639194`）。
- H5 上传：`h5VersionId=1055603`、`h5PackageId=418622`、`artifactId=473991`、`packageSize=1373075`；`select-package` 绑定 main（`package_id=1055603`，expected 原值 `1016232` → 更新；回读 `current_bindings.main.package_id=1055603`）。
- 广告开关：`get-module package` 读得 `miniapp_ad_enabled=false` → `save-changes`（dry-run → `--yes`）改为 `true` → 回读 `current_value="true"`，同批更新 `description` / `developer_message`，`stale=[]`，`updated_fields` 三项。
- 预检：`prepare-review-snapshot` ready；`precheck-review`（immediate）→ `blockers=[]`、`preaudit_status=passed`、`preaudit_passed=true`；warnings 仅 `QUALIFICATION_FACTS_UNCONFIRMED`（历史沿用）。
- 提审：`submit-review --yes`（immediate）→ `status=reviewing`、`version_id=1639194`、`audit_id=1639194`；`list-versions` 回读 `V-20261229`「审核中」。
- 线上现状：截至记录时新版本仍在审核中，线上仍为 `V-20261227-1`（`1610826`，已上线），**尚未产生广告收益，不得对外宣称已生效或已有收益**；审核通过并自动上线后再回查确认。

---

## v5.0.1 热修全平台更新（2026-12-27 22:30 北京时间）

> 基线提交：`2becdd8`（merge 6526c5f / b50ff9e / 3d19ef9），本轮新增发布提交 `a95672f`（版本标识改为 v5.0.1、新增 `docs/RELEASE_NOTES_v5.0.1.md`、刷新测试截图），已 push 到 GitHub `main`。
> 用户全权授权发布助理自主操作更新；本次未触碰 B站 Toy。

### 本轮平台结果

| 平台 | 结果 | 版本 / 编号 | 产物 / 回执 | 状态与备注 |
| --- | --- | --- | --- | --- |
| GitHub 开源仓库 | ✅ 已同步 | `main` = `a95672f`（`2becdd8` → `a95672f`） | https://github.com/FunkyGod/jiesuoluosiding | `git push origin main` 成功；远端 `ls-remote` 一致；新增 `docs/RELEASE_NOTES_v5.0.1.md` 与更新后的 `tests/v5_shots` |
| Cloudflare Pages | ✅ 已部署 | 部署 `e96b04f2`（commit `a95672f`） | https://jiesuoluosiding.funkygod.vip | GitHub push 自动触发；queued/initialize/clone/build/deploy 全部 success；Node 实测 HTTP 200、标题《结束螺丝钉 · 离线单文件解压拆螺丝》、文本含 `v5.0.1`、无头 Chrome 复测 exceptions 0 / console errors 0 |
| TapTap Play（社区版） | ✅ 已上线（新版） | game `u-6t6t2jj7wt`，code `x6xehm`，live snapshot `90669a2dd659e0a228b4` | https://play.taptap.com/p/x6xehm-jiesuoluosiding | `check` 通过（19 文件，2,448,859 B，0 block；3 warn 同前）；`publish_game(public:true)` 成功，`status=live`；页面 HTTP 200 |
| TapTap 开发者平台 | ✅ 已上线 | app `1220569`，新版本平台命名为 `V-20261227-1`（version_id / audit_id `1610826`）；商店页 https://www.taptap.cn/app/1220569 （HTTP 200） | H5 包 `publish/taptap-platform/jiesuoluosiding-h5.zip`（1,370,770 B，sha256 `3b0fcbb02ee68f92280cdb677c4645d991ec4ece18fd3f9d5ec0bbbedc0724f5`；h5VersionId `1016232`、h5PackageId `397175`、artifactId `450808`） | 基于线上 `V-20261227` 创建草稿 → 上传新 H5 → `select-package` 绑定 main → 刷新 6 张实机截图（asset 1836118/1836122/1836121/1836126/1836128/1836131）与实机录屏（videoId `6370420`，28.6s）→ 开发者的话写入 v5.0.1 热修说明 → `precheck-review` blockers=[]、preaudit_status=passed → `submit-review --yes` 回执 `status=reviewing`、`audit_id=1610826`；2026-12-27 22:36:47 审核通过并自动发布上线（`review_approved` + `published`，日志 updated_time 1798382207，`status=online`） |
| 小红书小工具 | ✅ 已发布 `1.0.1` | appId `6b30f8d78eb4360015123ab3`，v1.0.1 status `2`「已发布」 | 新 ZIP `publish/jiesuoluosiding-xhs-1.0.1.zip`（1,521,605 B，sha256 `07b4d320edcec5f6ddd3d2ac92075a20ca0b3f8e9dc0695c2bf14249ded3252b`，md5 `f94b4ff12e531a6a82382fd09005a552`，fileId `red_app/mZRscI0iOp6mkZPhiQ2mSwNJNpcPlZ5yyxQRgsBjVV9zkts.zip`） | `audit_artifact.py` 目录与 ZIP 均 PASS（170 文件，0 warning）；`upload` 新包 → `submit --dry-run` → 按用户授权直接 `submit --confirm`（无需再扫码）→ 审核通过；2026-12-28 07:35 回查 `status=2`「已发布」、`version=1.0.1`、rejectReason 为空；图标/封面沿用已上传 fileId |
| 抖音小站 | ✅ 已投稿·审核中（新作品任务） | task_id `7723964626492246784`，app_id `tt5e7528c8c15d550c21`，版本 `0.0.1` | 最终 ZIP `publish/douyin-interact.zip`（4,272,506 B，sha256 `b20371eb11b5214b4b06389cd0398db671c564a27af5eaf5bc9b877ae63eb57f`）；作品页 https://creator.douyin.com/doubridge/?task_id=7723964626492246784 | 旧任务 `7723898747419659008`（app `tt8f4bf9f61063badd21`）已投稿不可更新，按平台规则 `upload --new` 新建作品任务；`check` 0 error / 6 warning；ZIP 双 DPR 7 步操作用例全部 passed + 独立详情冷启动 passed（non_black_ratio=1，errors=[]）；门户勾选《抖音小站服务协议》并点击「发布到抖音」显示「提交成功」，CLI `status` 回读 `publish_status=2`「已投稿」、`published_at=2026-12-27T14:30:00.630Z` |
| B站 Toy | ⏭️ 按用户要求不发布 | - | - | 本次未适配、未登录、未授权、未提审 |

### 本轮素材与基线

- 刷新素材 `publish/materials/`：6 张实机截图（`shots/shot-01..06.png`，来自本轮 `tests/v5_shots` 重新实拍）、实机录屏 `gameplay-demo.mp4`（28.6s，780×1688，H.264，2,379,901 B，sha256 `462cde03aa7baa424dacbc9e56c0c6b37a40b19668193b801c9dd22e02975805`）；图标/横版/方图/封面同源重生成复用。
- 主版本 `dist/index.html`：2,407,006 B，sha256 `808fa227a59c239aa0de84588e645529fb48e0d726aada56403cc3976ce47074`；游戏内版本标识已更新为 `v5.0.1`。
- 测试复核：`node tests/smoke.mjs` 14/14、`node tests/e2e.mjs` 21/21、`node tests/responsive.mjs` 16/16、`node tests/interaction_audit.mjs` 29/29 全部通过；随机 fuzz 0 异常沿用来源任务（`2becdd8`）基线。
- TapTap 开发者平台：`V-20261227-1`（`1610826`）已审核通过并上线（2026-12-27 22:36:47）。
- 小红书 `1.0.1` 已审核通过并发布（2026-12-28 18:00 回查确认）。
- 抖音小站等待平台审核：新任务 `7723964626492246784` 已投稿，审核结果需在创作者中心「内容管理」查看；旧任务 `7723898747419659008` 保留。
- 本次无扫码/登录/刷脸阻塞；所有平台均使用现有登录态直接完成。

---

## 状态总览

| 平台 | 状态 | 链接 / 编号 | 产物 | 备注 |
| --- | --- | --- | --- | --- |
| TapTap Play（社区版） | ✅ 已上线 | https://play.taptap.com/p/x6xehm-jiesuoluosiding （game id `u-6t6t2jj7wt`，code `x6xehm`，快照 `b42898b3c649eb526420`） | `publish/taptap-play/`（19 文件，2,437,188 B） | `check` ok，0 block；3 warn（`config.no_demo`、`code.local_storage`、`load.initial_transfer` 1.3 MiB < 1.5 MiB）；注入 `tap-host-bridge.js` + 安全区 CSS；14 语言 `locales/*.json`；无头 390×844 / 320×568 全流程通过（0 异常/0 控制台错误）；`publish_game(public:true)` 成功，`status=live`，公开页 HTTP 200 |
| TapTap 开发者平台 | ✅ 已上线 | app_id `1220569`，版本 `V-20261227`（version_id / audit_id `1608001`）；商店页 https://www.taptap.cn/app/1220569 （HTTP 200）；资料页 https://developer.taptap.cn/v3/588792/app/1220569/store/update | H5 包 `publish/taptap-platform/jiesuoluosiding-h5.zip`（1,367,295 B，根目录 `jiesuoluosiding/index.html`，package id `1012009`，h5PackageId `394833`，artifactId `448223`） | 创建 → 上传 H5 → 绑定 main → 填写资料/素材 → 隐私/AI/适龄资质提审 → 预检通过 → 提审。`precheck-review`：`blockers=[]`、`preaudit_status=passed`；`submit-review --yes` 回执 `status=reviewing`、`audit_id=1608001`。隐私声明「不处理个人信息」audit `49456` 审核中；AI 接入声明 `provide_aigc_service=false`（audit `544126`）审核中；适龄 8+（audit `544126`）审核中；小游戏广告关闭（`miniapp_ad_enabled=false`）；分发 Android 4 / iOS 0（正式上线） |
| 小红书小工具 | ✅ 已发布 v1.0.0；新版本 1.0.1 审核中 | appId `6b30f8d78eb4360015123ab3`，v1.0.0 已发布；v1.0.1 status `1`「审核中」，rejectReason 为空；预览 appId `6b30f043fae1a5001592c614`，二维码 `publish/xiaohongshu-publish/preview-qr.png`（副本 `publish/qr.png`） | `publish/jiesuoluosiding-xhs-1.0.0.zip`（1,522,714 B，170 文件，根目录 `index.html`，md5 `70fe1e99bc1ea48a05e5a7d7ac616386`，sha256 `5cef8a98ec2cc36053442199c856af7efdcb610082dd38dd8807f8cbdbbc3547`）；适配目录 `publish/xiaohongshu/` | `audit_artifact.py` PASS（170 文件，0 error / 0 warning）；无头 390×844 / 320×568 全流程通过；zip/图标/封面已上传；`preview --confirm` 生成二维码并回传主对话，用户扫码确认「小红书预览通过 可以送审」后已执行 `redapp submit --confirm` 送审，回执 `status: submitted`、appId `6b30f8d78eb4360015123ab3`、version `1.0.0`、status `1`「审核中」；`redapp status` 回查 `status=1`、`rejectReason=""` |
| 抖音小站 | ✅ 已投稿·审核中 | task_id `7723898747419659008`，app_id `tt8f4bf9f61063badd21`，版本 `0.0.1`；作品页 https://creator.douyin.com/doubridge/?task_id=7723898747419659008 | 工程 `publish/douyin/`（193 文件）；最终 ZIP `publish/douyin-interact.zip`（4,270,173 B，sha256 `412e84fe56b51ebc69faf6527945da8321511ac35492fe2422d0fd63467d8a0b`）；封面 `publish/materials/cover-900x1200.jpg`；首屏 `publish/douyin-verify/actions-final/dpr-1-feed-first-screen.png` | `check` ok、errors 0 / warnings 6（渐变透明继承、未池化 new Audio、每帧渐变、静态绑定追踪等提示）；容器探针 passed；最终 ZIP 双 DPR 操作用例 + 独立详情冷启动全部 passed（Feed 点击自绘入口 → 详情开始 → L1 → 跳过教学 → 点击螺丝 → 暂停 → 继续）；首屏样式校验 stage 3「校验通过」；门户确认《抖音小站服务协议》并点击「发布到抖音」，CLI `status` 回读 `publish_status=2`「已投稿」，`published_at=2026-12-27T11:11:39.769Z`；审核结果需在创作者中心「内容管理」查看（不以 `published` 字段推断审核通过） |
| Cloudflare Pages | ✅ 已部署 | https://jiesuoluosiding.funkygod.vip （自定义域）＋ https://jiesuoluosiding.pages.dev （默认域） | 由 GitHub `FunkyGod/jiesuoluosiding` main 自动构建（`node tools/build-pages.mjs` → `dist`） | 项目 `jiesuoluosiding`（账户 `10be1d93655424fcd323ee3b7b65da2c`）；部署 `29f08a33` 与 `7a0816c1` 等 build/deploy success；CNAME `jiesuoluosiding.funkygod.vip` → `jiesuoluosiding.pages.dev`（proxied）；Node fetch 实测 HTTP 200、标题《结束螺丝钉 · 离线单文件解压拆螺丝》、2,385,127 B、无控制台报错 |
| GitHub | ✅ 已开源 | https://github.com/FunkyGod/jiesuoluosiding （MIT） | 仓库根（`main`，MIT，提交历史见 `git log`） | 已脱敏（无本机用户路径/邮箱/凭据；工具脚本内的本机绝对路径已改为相对路径/环境变量；`.gitignore` 排除 `dist/`、`publish/`、`sculta-output/`、`release/*.zip`、日志）；含源码、构建脚本、测试、设计/上架文档、素材、营销图与发布记录 |
| B站 Toy | ⏭️ 按用户要求不发布 | - | - | 2026-12-27 用户明确「B站 Toy 暂不发布任何游戏」；本次未适配、未登录、未授权、未提审，也未为白名单打扰用户 |

## 基线验收

- 主版本 `dist/index.html`：2,395,335 B，sha256 `f89c764d601ae4ed3ad5aa97144503495089ad8ed9c0212f53e83a5964e5bb6f`，与发布前一致，未改动。
- `node tests/smoke.mjs`：14/14 通过。
- `node tests/e2e.mjs`：21/21 通过。
- `node tests/responsive.mjs`：16/16 通过。

## 通用构建与验收

```bash
python build.py                                  # 主版本单文件（未改动）
python tools/build-materials.py                  # 生成 publish/materials（图标/横版/方图/封面/6 张实机截图）
node tools/build-adapters.mjs                    # TapTap 开发者平台 H5 zip、TapTap Play、小红书小工具 zip
node tools/record-gameplay.mjs 60 26             # 真实 L60 玩法录屏 26.67s（780×1688 H.264）
node tools/render-douyin-audio.mjs               # 离线渲染程序化音效/BGM 为 44.1kHz MP3
node tools/build-douyin.mjs                      # 抖音小站 Canvas 2D 适配工程（publish/douyin）
```

- 适配包验收（无头 Chrome，file:// 加载）：`publish/taptap-play` 与 `publish/xiaohongshu` 均通过 390×844 / 320×568 全流程（标题 → 地图 → L1 → 解完过关），0 异常 / 0 控制台错误。
- 小红书审计：`python <skill-dir>/scripts/audit_artifact.py publish/xiaohongshu` 与 zip 均 PASS（170 文件，0 warning）。

## 平台适配明细

### 1. TapTap Play（社区版）
- 构建：`node tools/build-adapters.mjs` → `publish/taptap-play/`。
- 入口 `index.html`：原单文件移除 PWA manifest / 大图标 data URI，注入 `tap-host-bridge.js`（feedStore localStorage shim、安全区 CSS 变量 `--tap-t/b/r/l`、等待 `__JSL` 后上报 `ready`、每秒 `state` 心跳）与 `#safe` 安全区覆盖 CSS。
- `game.json`：标题「结束螺丝钉」、slug `jiesuoluosiding`、category `puzzle`、`inputs:["tap","mouse"]`、`orientation:"portrait"`、`cover:"cover.webp"`、`poster:"#9FD2F5"`、`ai:false`、`devModel:"undisclosed"`、14 语言 `locales/*.json`。
- 封面 `cover.webp` 600×800（36,878 B，主视觉组件无文字裁剪）。
- `check`：`ok:true`，3 warnings（无自动演示、localStorage 静态扫描（桥接层已 shim）、首屏估算 1.3 MiB 略高于 1.0 MiB 流畅目标但低于 1.5 MiB 上限）；包体 2,437,188 B。
- 发布：`publish_game(public:true)` 成功，`status=live`，公开链接 https://play.taptap.com/p/x6xehm-jiesuoluosiding （HTTP 200）。

### 2. TapTap 开发者平台
- 新游戏：`app create` → app_id `1220569`（类别 `puzzle`，包体方向 `h5`，`is_level:false`，适龄 8，开发商 FunkyGod）。
- H5 包：`publish/taptap-platform/jiesuoluosiding-h5.zip`（1,367,295 B，根目录唯一文件夹 `jiesuoluosiding/`，入口 `jiesuoluosiding/index.html`，预检 violations=[] warnings=[]）；上传回执 `h5VersionId/h5PackageId=1012009`、`h5PackageId=394833`、`artifactId=448223`；`select-package` 绑定 `main` 槽位成功（revision/version_id `1608001`）。
- 素材（`publish/materials/`）：
  - 图标 `icon-512.png`（512×512 PNG，192,084 B，asset `1824412`）
  - 横版宣传图 `banner-1920x1080-clean.png`（1920×1080，1,739,880 B，asset `1824616`）：从原营销横图去除「60 关自由选，离线玩，无广告」多余文案，仅保留完整标题「结束螺丝钉」+ 糖果组件主视觉（首次 precheck 因多余文案被拒，已修复）
  - 方图宣传图 `square-1440x1440.png`（1440×1440，852,958 B，asset `1824417`）
  - 实机截图 6 张 `shots/shot-01..06.png`（780×1688 真实实机：标题/地图/L1/L60/过关/工具箱，asset `1824421/1824423/1824425/1824437/1824443/1824445`）
  - 实机录屏 `gameplay-demo.mp4`（780×1688，26.67s，30fps，H.264，5,518,740 B，videoId `6368057`）：直接进入 L60 对局，全程真实点击拆螺丝/同色清盒/连清加分，无菜单/结算/设备 UI，首帧即核心玩法，核心玩法持续 >10s
- 资料：简介（长描述 309 字）、开发者的话、开发商/发行商 FunkyGod、首页推荐素材 `BANNER_4`、推荐语「点一下拧螺丝，同色入盒，拆光图案就掉落！」、小游戏广告关闭、Android 发布状态 4「正式上线」、iOS 发布状态 0「正式上线」。
- 资质：
  - 隐私声明：用户口径为不处理个人信息；`save-mini-app-no-processing-draft` 保存（audit `49456`，快照 `94e7a346…`），`prepare-privacy-scan` 扫描包体 1012009（report_key `e6f4405f…`，state_analyzed，绑定匹配），`submit-privacy-review` 成功，状态 `reviewing`。
  - AI 接入声明：`provide_aigc_service=false`，`package_types:["h5"]`，同时保存 `app_features`（不联网/无内购/无 IP 授权/发布意图 launch）；`save-draft` + `submit` 成功（audit `544126`，review_outcome reviewing）。
  - 适龄分级：8+，`save-age-grade` + `submit-age-grade` 成功（audit `544126`，reviewing）。
  - 预检与提审：`prepare-review-snapshot` ready；`precheck-review` → `blockers=[]`、`preaudit_passed=true`、`preaudit_status=passed`；`submit-review --yes` → `audit_id/version_id=1608001`、`status=reviewing`；`list-versions` 回读 `V-20261227`「审核中」。
- 审核中提醒：隐私/AI/适龄资质与资料版本均在审核中；审核通过后自动发布上线（立即上线档期）。

### 3. 小红书小工具
- 适配构建：`node tools/build-adapters.mjs` → `publish/xiaohongshu/`（170 文件，zip 1,522,714 B）。
- 关键改动：经典脚本外置（`js/levels-data.js`、`js/assets-data.js`、`js/game.js`、`js/boot.js`，无内联脚本/`type=module`）；165 项素材改为包内独立文件 `assets/<key>.<ext>`（不再内嵌大 Base64）；移除 manifest/apple-touch-icon/大图标 data URI，仅保留 `data:,` favicon；CSS 增加 Chrome 61 回退（`inset` 展开为 top/right/bottom/left、`100dvh` 前补 `100vh`、`env()` 前补 padding:0、flex gap 改 margin）；新增 JS 执行前静态首屏 `#bootSplash`，启动完成后淡出；无 fetch/XHR/外链/eval/new Function。
- 审计：`audit_artifact.py publish/xiaohongshu` PASS（170 文件，0 warning）；zip PASS（0 warning）。
- 无头验收：390×844 / 320×568 全流程通过，0 异常 / 0 控制台错误。
- 素材与上传：图标 `icon-512.png` 512×512（192,084 B，fileId `red_skill_tool_image/GVsq0urnGhq2RZj9oD9vhpfftZY_RNIkAiQd7h_4vAvk8ns.png`）；封面 `cover-600x800-xhs.jpg` 600×800（108,559 B，fileId `red_skill_tool_image/bFKC3Fvfu8R3E_2sR0qXcEUbmXnKj5W-s26JqY7ubz2kKck.jpg`）；zip fileId `red_app/l4WprpeZJD5z0zfsFvYrhpj4W6XjIQw3BKNbjt1ThRvTsfQ.zip`（md5 `70fe1e99bc1ea48a05e5a7d7ac616386`）。
- 预览：`redapp preview --confirm` 成功，appId `6b30f043fae1a5001592c614`，二维码 `publish/xiaohongshu-publish/preview-qr.png`（180×180 PNG），预览链接 `xhsdiscover://miniTool/6b30f043fae1a5001592c614_develop?xhsMpScreenMode=full`；已回传主对话请用户扫码确认「预览通过，可以送审」。
- 送审：`publish/xiaohongshu-publish/submit.json`（名称「结束螺丝钉」5/14，简介「离线解压拆螺丝」7/14，类目 `casual_game`，无额外权限，版本 1.0.0）；`submit --dry-run` 通过（planHash `8c4d110d10fcb3cfcb068d0364d6ea6a7635861d48dc8bde6242f628ddd66e43`）；用户扫码确认预览通过并回复「小红书预览通过 可以送审」后，已执行 `redapp submit --source thirdAgent --agent --file "publish/xiaohongshu-publish/submit.json" --confirm "8c4d110d10fcb3cfcb068d0364d6ea6a7635861d48dc8bde6242f628ddd66e43"`，回执 `status: submitted`、appId `6b30f8d78eb4360015123ab3`、version `1.0.0`、status `1`「审核中」；`redapp status` 回查 `status=1`「审核中」、`rejectReason=""`（预览 appId `6b30f043fae1a5001592c614` 仅用于预览，提交后生成正式 appId）。

### 4. 抖音小站
- 适配工程 `tools/douyin/` → `node tools/build-douyin.mjs` → `publish/douyin/`（193 文件，4,498 KB 源目录；最终 ZIP 4,270,173 B）。
  - 单入口 `index.html`（仅 `<canvas id="game">` + SDK + `main.js` ES module），`openplay.json` 声明 `detailEntry:"scenes/detail.js"`、`customDetailEntryButton:true`、竖屏。
  - `scenes/feed.js`：Feed 沉浸流，全幅糖果色背景 + 自绘组件/螺丝 + 自绘主入口「拧螺丝，开始挑战」，仅支持独立单击（按钮进详情；点空白有即时波纹反馈）；按 `safeArea`/`avoidAreas` 对称收窄居中避让右侧互动列；`dy.deferFeedReady()` 在首帧可交互后调用一次。
  - `scenes/detail.js` + `game/engine.js`：直接由原 `src/game.js` 迁移生成（保留全部 60 关/规则/渲染/UI/道具/教学/设置），仅替换宿主接口：`save` 改为宿主共享 store + 云存档、WebAudio 程序化音效替换为离线预渲染 MP3、DOM 尺寸/事件替换为宿主 Canvas 布局与指针坐标、移除 `shadowBlur`/`ctx.clip` 与 `window.__JSL` 调试钩子、渲染使用宿主布局变换（背景铺满全屏，游戏画面在安全区内居中）。
  - 云存档：`dy.loadArchive()` / `dy.saveArchive()` 读写完整存档快照（3 秒合并节流），合并已有关卡星/最佳分/金币/道具/设置/教学标记等。
  - 生命周期：`dy.watchSafeArea`、`dy.onLifecycleChange` 处理 Feed/详情切换与前后台暂停恢复；`pagehide/pageshow` 释放与恢复。
  - 音频：`tools/render-douyin-audio.mjs` 离线渲染 17 个 MP3（tap/ding0-2/clear1-6/temp/drop/fail/win1/win3/buy/music 循环，44.1kHz 单声道），运行时 `new Audio()` 播放，无运行时合成；`DouyinAudio` 随设置音效/音乐开关同步。
  - 素材：165 项素材转为 PNG/JPG 文件（`assets/art/`，3.79 MiB，无 webp），关卡数据 `game/levels.js`。
- 校验：`check publish/douyin --json` → `ok:true`、`errors:0`；warnings 6（渐变透明继承、`perf.audio-unpooled-new`、`perf.canvas2d-per-frame-gradient`、`api.budget` 静态绑定追踪 50,000 节点等，均为提示，不阻断）。最终 ZIP `check` 同样 0 errors。
- 无头自检（CLI 内置真实触摸链路）：
  - `preview publish/douyin-interact.zip --scene feed --dpr both --actions publish/douyin-verify/actions.json --evidence publish/douyin-verify/actions-final`：DPR1 与 DPR2 的 `startup/round_trip/actions` 全部 passed，7 步用例（Feed 点击入口 → 详情开始游戏 → 地图进第 1 关 → 跳过教学 → 点击第一颗螺丝 → 暂停 → 继续游戏）全部 passed，所有阶段 `non_black_ratio=1`、`errors=[]`。
  - `preview publish/douyin-interact.zip --scene detail --dpr 1 --evidence publish/douyin-verify/detail-final`：独立详情冷启动 `startup=passed`、`non_black_ratio=1`。
  - 视觉复核：Feed 首屏、详情标题/对局/暂停截图目检布局正常、无缺图/黑边/裁切。
- 上传与投稿：`upload publish/douyin --title 结束螺丝钉 --cover publish/materials/cover-900x1200.jpg --first-screen publish/douyin-verify/actions-final/dpr-1-feed-first-screen.png` → task_id `7723898747419659008`、app_id `tt8f4bf9f61063badd21`、版本 `0.0.1`、平台处理「处理成功」、首屏样式校验 stage 3「校验通过」；在门户（Cindy 浏览器，用户本人登录态）勾选同意《抖音小站服务协议》并点击「发布到抖音」，CLI `status` 回读 `publish_status=2`「已投稿」、`published_at=2026-12-27T11:11:39.769Z`。

### 5. Cloudflare Pages
- 项目 `jiesuoluosiding`（账户 `10be1d93655424fcd323ee3b7b65da2c`），连接 GitHub `FunkyGod/jiesuoluosiding` 的 `main` 分支自动构建：构建命令 `node tools/build-pages.mjs`，输出目录 `dist`，`NODE_VERSION=22`，build_image_major_version 3。
- `tools/build-pages.mjs` 为 `build.py` 的 Node 等价实现（内联关卡与 165 项素材，生成单文件 `dist/index.html`；Git 不提交 `dist/`，由 Cloudflare 构建时生成）。
- 自定义域：`jiesuoluosiding.funkygod.vip` CNAME → `jiesuoluosiding.pages.dev`（proxied），Pages 项目已绑定域名；`https://jiesuoluosiding.funkygod.vip/` 与 `https://jiesuoluosiding.pages.dev/` 均 HTTP 200，标题《结束螺丝钉 · 离线单文件解压拆螺丝》，2,385,127 B。
- 部署记录：首次部署 `29f08a33` 与 `7a0816c1` 等各阶段 success；后续文档提交自动重建。

### 6. GitHub 开源
- 仓库：https://github.com/FunkyGod/jiesuoluosiding （public，MIT，作者 FunkyGod）；`main` 分支。
- 内容：`src/`、`assets/`、`assets_v2/`、`assets_v3/`、`assets_v4/`、`assets_v5/`、`build.py`、`tools/`（关卡生成、发布构建、素材生成、录屏、音频渲染、抖音适配工程模板）、`tests/`、`docs/`（GDD、关卡/美术/UI/QA/上架文档、发布记录）、`models/`、`release/marketing_v5/`、`README.md`、`LICENSE`。
- 脱敏：已扫描确认无本机用户目录路径、邮箱或凭据；5 个工具脚本中的本机绝对路径已改为相对项目根路径；`.gitignore` 排除 `dist/`、`publish/`、`sculta-output/`、`release/*.zip`、日志与临时文件；不包含 `dist/` 与 `publish/` 中的本机发布产物。
- 提交：`main` 分支包含 v5.0.0 源码/素材/测试/文档/发布工具与完整发布记录；后续提交记录见 `git log`。

### 7. B站 Toy
- 按用户 2026-12-27 明确要求「B站 Toy 暂不发布任何游戏」：本次未做适配、未登录/授权、未提审，也未为白名单打扰用户。

## 阻塞与用户需操作

1. **小红书小工具（已发布）**：appId `6b30f8d78eb4360015123ab3` 新版本 `1.0.1` 已审核通过并发布（2026-12-28 07:35 回查 `status=2`「已发布」）。
2. **TapTap 开发者平台（已上线）**：app `1220569` 版本 `V-20261227`（audit `1608001`）已审核通过并自动发布上线（2026-12-27 19:20:22 北京时间，日志 `review_approved` + `published`，`status=online`），商店页 https://www.taptap.cn/app/1220569 HTTP 200。
3. **抖音小站（等待平台审核）**：已投稿（`publish_status=2`），审核结果需在创作者中心「内容管理」查看；模拟器结果不代表真机，真机安全区/音频/性能仍需真机验证。
4. **B站 Toy**：按用户要求不发布，无需任何操作。
5. **TapTap Play / Cloudflare Pages / GitHub**：均已上线/可访问；TapTap Play 仅保留非阻断提示（无自动演示、首屏估算 1.3 MiB、localStorage 桥接层已 shim）。

### 2026-12-27 21:00（北京时间）回查：TapTap 开发者平台已上线

- TapTap 开发者平台：`get-version` 回读 app `1220569` 版本 `V-20261227`（version_id `1608001`）`status=online`「已上线」，日志 `review_approved` + `published` 时间 1798370422（北京时间 2026-12-27 19:20:22）；商店页 https://www.taptap.cn/app/1220569 HTTP 200。
- 小红书小工具：appId `6b30f8d78eb4360015123ab3` 仍 v1.0.0 status=1「审核中」，rejectReason 为空。
- 抖音小站：task `7723898747419659008` 仍处理成功/已投稿（0.0.1），无新增驳回或异常。
- TapTap Play、Cloudflare Pages（jiesuoluosiding.funkygod.vip）、GitHub 均 HTTP 200。
- B站 Toy：按用户要求不发布。
- 至此《结束螺丝钉》v5.0 除小红书/抖音审核中（B站 Toy 不发布）外，TapTap 双端、Cloudflare Pages、GitHub 均已上线/发布。

### 2026-12-28 00:00（北京时间）回查：TapTap 开发者平台 v5.0.1 新版本已上线

- TapTap 开发者平台：`get-version` 回读 app `1220569` 新版本 `V-20261227-1`（version_id `1610826`）`status=online`「已上线」，日志 `review_approved` + `published` 时间 1798382207（北京时间 2026-12-27 22:36:47）；商店页 https://www.taptap.cn/app/1220569 HTTP 200。
- 小红书小工具：v1.0.0 已发布；新版本 `1.0.1`（appId `6b30f8d78eb4360015123ab3`）仍 status=1「审核中」，rejectReason 为空（后续 07:35 回查已发布，见下）。
- 抖音小站：task `7723964626492246784` 仍处理成功/已投稿（0.0.1），无新增驳回或异常。
- TapTap Play、Cloudflare Pages（jiesuoluosiding.funkygod.vip）、GitHub 均 HTTP 200；B站 Toy 不发布。

### 2026-12-28 07:35（北京时间）回查：小红书 1.0.1 已发布

- 小红书小工具：`redapp status` 回查 appId `6b30f8d78eb4360015123ab3` 版本 `1.0.1`，`status=2`「已发布」，`rejectReason` 为空；v5.0.1 全量修复版已上线。
- 抖音小站：task `7723964626492246784`（app `tt5e7528c8c15d550c21`）仍处理成功/已投稿（0.0.1），无新增驳回或异常，等待平台审核结果。
- TapTap 开发平台 `V-20261227-1`、TapTap Play、Cloudflare Pages（`jiesuoluosiding.funkygod.vip`）、GitHub 均在线；B站 Toy 按约定不发布。


### 2026-12-28 18:00（北京时间）回查：小红书 1.0.1 已发布

- 小红书小工具：appId `6b30f8d78eb4360015123ab3` 新版本 `1.0.1` 已发布（status=2，rejectReason 为空）。
- 抖音小站：task `7723964626492246784` 仍处理成功/已投稿（0.0.1），无新增驳回或异常。
- TapTap 开发者平台 app `1220569` `V-20261227-1` 仍在线；TapTap Play、Cloudflare Pages、GitHub 均 HTTP 200。


### 2026-12-30 07:35（北京时间）回查

- 《结束螺丝钉》TapTap 开发者平台 V-20261229（audit 1639194，含激励视频广告）已上线（线上从 V-20261227-1 更新）；TapTap Play 已上线；小红书已发布；抖音仍已投稿；站点正常。
