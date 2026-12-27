# V3 立体组件与界面交付

[原画对照](originals_v3/compare_v3.png) · [立体精灵与参考图对照](originals_v3/3d_style_preview.png) · [全部素材预览](../../assets_v3/preview_sheet.png) · [机器清单](art_manifest_v3.json)

## 视觉与造型

对局沿用浅蓝斜光背景与白托板。右侧开口箱换成浅灰金属色，百分比单独渲染。四瓣花 petal 有四个对角圆瓣和四个独立固定点，六瓣花 flower 的花瓣沿上下轴对称，心形 heart 的下端仍保留尖角。对局、形状集和精灵直接共用 originals_v3/draw.cjs 的曲线。shapes_v3.json 和离线轮廓提取工具中的旧花瓣已同步修正。

以正面为基准，将厚度 14 个逻辑单位按约 22° 倾角投影到画面，底侧向下露出约 5。最下沿用冷色压暗，向上过渡到同色侧壁。正面与侧壁之间保留约 3 个逻辑单位的白色包边，按 2× 输出约 6 像素。上沿亮、下沿暗，斜向高光与轮廓同裁切。左上入光，阴影向下，螺丝选高饱和圆顶和深十字槽。全套为已烘焙深度与光照的透明 2.5D 图片，不能旋转相机。独立三维模型和游戏接入不在本次导出中。

## 接入

- 逻辑画布 360×640，实图为 2×。清单 path 相对项目根，anchor 相对整图归一化，背景左上，其他居中。九宫格 slice 顺序为左、上、右、下，源图取样时乘 2。只打包清单 assets 数组，排除 preview_sheet.png。
- 组件用 comp_{shape}_{tone}.webp。shape 按 cloud、heart、L、teardrop、rounded_rect、pill、arch、petal、tri、hex、star、flower 区分大小写。tone 顺序为 pink、coral、mint、lilac、cream、sky。72 张均为独立带透明度的 WebP。螺丝只在校样中叠加，文件内无螺丝、无字。
- 顶面矩形 face 为 [10,10,顶面宽,顶面高]，单位为逻辑像素。需将其对准组件实例的可点轮廓。设实例中心 x、y，顶面宽 W、高 H，则整图目标宽为 W × logicalW / face[2]，目标高为 H × logicalH / face[3]，整图中心仍落在 x、y。sockets 是相对于整张左上角的示范点，使用关卡数据时以实例螺丝为准。阴影与底侧不参加命中判定。
- 建议组件按底到顶绘制，每片后紧接该片螺丝。顶层若需透出下一层，可将整片合成透明度降至 0.86–0.92。被压层降低饱和度和不透明度，螺丝换 screw_gray。解除遮挡时用 120 ms 恢复。阴影已在图片中，避免重复重投影。
- 螺丝与盒子按色名关联，绿、青、黄、橙、紫、蓝对应 green、cyan、yellow、orange、purple、blue。另含 pink 兼容旧关卡。请按色名寻址，避免沿用数组下标。螺丝逻辑图 40×40，金属外缘占约 80%，目标半径 r 时绘制边长 2.5r。金属边与槽纹不随背景调色。
- 盒子 80×90。holesUV 从整图左上起依次为 (0.5,0.32)、(0.28,0.692)、(0.72,0.692)。在每个孔心叠加边长 30 的同色帽。box_locked 含两行“解锁盒子”和视频标记，仅作盒位预告。关卡节点 node_open、node_clear、node_current 全部可点，无锁。
- 底部可直接绘制 tool_slot、tool_clear、tool_melt（90×68，带名称与绿色加号），或用 btn_tool 和 icon_slot、icon_clear、icon_melt 组合动态文字、角标。两套方案择一，避免重字。进度箱为 progress_box，百分比需另画。star_glow 已包含星体，在 104×104 画布上与 80×80 的普通星对齐。
- 背景键为 bg_light_v3，旧游戏若只识别 bg_light 需要接入时指定新键。构建目录切换、关卡重算、实际手机性能与交互验证由游戏集成阶段完成。

## 复现与验收

Windows 微软雅黑粗体，Node.js + @napi-rs/canvas 1.2.1，Python 3 + Pillow（含 WebP 支持）。将 Node 模块安装到标准检索路径或设置 NODE_PATH。先运行 node docs/planning/originals_v3/draw.cjs 生成六张原画。原画对比用 compare.py，依次传入两张用户参考图路径和一个临时预览 PNG 的路径。执行 python docs/planning/art_sources_v3/export.py "第二张参考图.jpg" 后，将自动运行 render.cjs、输出运行图、清单、精灵总览和立体自检图。参考图只用于对比，不打入游戏。

本次运行资源共 111 张，1,113,188 字节。组件部分 72 张共 727,372 字节。逐文件 Base64 后共 1,484,404 字节，不含 URI 头。已逐张检查尺寸、边缘透明度、示范螺丝孔在顶面内、盒孔颜色与清单坐标，并抽看中文和手机缩放效果。对照两张主参考，V3 比 V2 更接近它们的低平云朵、L 形和四角重叠结构。为了呈现厚度，底边阴影与螺丝金属边比参考图明显；参考图没有给出全部 12 种造型，补充轮廓按同一设计语言延展。
