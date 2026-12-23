# ARCHITECTURE.md · 架构与技术栈

依据现有源码、[README.md](../README.md)、Git 历史与第一阶段接管报告整理。行号引用为接管检查时核实的位置，可能随后续提交变化，以实际代码为准。

## 1. 总览

语时句进 / 拾句 Chunkly 是一个**离线优先的英语听说读写学习工具**，核心方法是「语块学习」：先记具体句块，再识别可替换位置抽象出句型（如 *It's on me.* → *Drinks are on me.* → *Dinner's on the company.*）。

- 内容规模：30 课 / 90 语块 / 434 换词组合 / 249 故事音频段 / 554 MP3（由 [tests/check.js](../tests/check.js)、[tests/pages.js](../tests/pages.js) 断言校验）。
- 技术栈：原生 JavaScript（无框架、无 npm 依赖）+ Python 本机 AI 服务。
- 两个发行形态共用一套 `src/` 源码，由 [build.js](../build.js) 产出不同构建物（见第 3 节）。

## 2. 目录与模块

| 路径 | 职责 |
| --- | --- |
| [src/course.txt](../src/course.txt) | 语块数据（原句、变体、替换处） |
| [src/stories.txt](../src/stories.txt) | 故事、题目、原文依据句序号、写作任务；`@0/@1/@2` 引用本课三组原句 |
| [src/model.js](../src/model.js) | 课程解析与数据模型（`ChunkModel.parse`） |
| [src/app.js](../src/app.js) | 应用主逻辑、状态读写（`KEY='chunkly.learning.v1'`，:2、:20、:34-39） |
| [src/skills.js](../src/skills.js) / [src/skills.css](../src/skills.css) | 听说读写四技能入口 |
| [src/wing.js](../src/wing.js) / [src/wing.css](../src/wing.css) | 桌面 v6 学习档案/每日任务/能力 XP/复测/指引（`chapters`、`guideVersion`） |
| [src/desktop.js](../src/desktop.js) / [src/desktop.css](../src/desktop.css) | 桌面首页、本机备份读写（`read`:150、`saved`:227、`canWrite`:218、`unsaved`:210、恢复:275-283） |
| [src/progress.js](../src/progress.js) | 配对进度字段级向量合并（`pack/unpack/merge/capture/copy`，:108-141） |
| [src/pair.js](../src/pair.js) | 设备配对 UI 与 RPC |
| [src/tutor.js](../src/tutor.js) / [src/coach.js](../src/coach.js) | AI 写作批改 / 发音评分前端 |
| [src/player.js](../src/player.js) / [src/media.js](../src/media.js) | 音频播放与录音 |
| [src/portal.js](../src/portal.js) / [src/discover.js](../src/discover.js) | 入口/导航与语块库 |
| [src/scene.js](../src/scene.js) | 桌面节日节气动画（仅桌面注入） |
| [src/page.html](../src/page.html) | 单文件构建模板 |
| [web/](../web) | 随身版 PWA 资源：`site.json`、`manifest.webmanifest`、`sw.js`、`pocket.js`、`head.html`、`words.json` |
| [ai/](../ai) | 本机 AI 服务：`server.py`、`writing.py`、`pronunciation.py`、`history.py`、`fetch.py`、`requirements.txt` |
| [tools/](../tools) | 构建/音频/图标/日历/vendored 包/预览脚本 |
| [tests/](../tests) | 基础测试与 AI 实测 |
| [vendor/](../vendor) | 随包开源组件 + `manifest.json` 校验值 |
| [assets/](../assets) | 图标、插画、`desktop.json`（品牌/版本）、`calendar.json`、`voices.json`、`tracks.json` |

## 3. 构建管线与两个版本

[build.js](../build.js) 用 Node 内置模块把 `src/`、`vendor/`、`assets/` 内联进 [src/page.html](../src/page.html) 模板：

- `:32` 读取 [assets/desktop.json](../assets/desktop.json)（`{"name":"语时句进","version":"6.0.1"}`）。
- `:52` 组装 `EDITION={...settings,...desktop,title:desktopTitle,web:false,qr}`。
- `:55` 桌面注入 `GUIDE_ID`+`ALMANAC`+[src/scene.js](../src/scene.js)。
- `:57-63` 名称替换（保留「拾句随身版」字样）。
- `:65` 写根 [index.html](../index.html)（桌面单文件版，约 29 MB，`EDITION.web:false`、name 语时句进、version 6.0.1）。
- `:67` 写 [assets/chunkly.ico](../assets/chunkly.ico)。
- `:69` 若**未**带 `--desktop`，调用 [tools/pages.js](../tools/pages.js) 生成 `docs/` 随身版 PWA。

| 维度 | Windows 桌面版 | 网页随身版 |
| --- | --- | --- |
| 品牌 | 语时句进 | 拾句 Chunkly |
| 版本 | 6.0.1（`assets/desktop.json`） | `docs/index.html` 的 `EDITION` 无 version 字段 |
| 入口 | 根 `index.html`（双击离线可用） | `docs/index.html`（需经网站访问） |
| `EDITION.web` | `false` | `true` |
| 构建 | `node build.js --desktop` | `node build.js`（含 pages.js） |
| 线上 | 不直接上线，经 Releases ZIP 分发 | GitHub Pages `main` `/docs` |
| 写作 | 本机 Qwen 批改（需服务） | 规则逐句检查；配对电脑后可用完整 AI |
| 发音 | OpenGOP 逐词逐音评分 | 节奏图/时长/停顿；配对电脑后可用完整评分 |
| v6 独有 | 学习档案、每日任务、四项 XP/衰减/复测、ELLLO 真人会话、剑桥 A2/B1 考试听力、节日节气动画、六步指引、意见箱 | **不含**（`Edition.web` 分支排除） |

**重要**：当前线上 https://15386887878-blip.github.io/chunkly/ 是**手机随身版**（`web:true`、拾句品牌），桌面 v6.0.1 独有功能不在线上。随身版与桌面共用 `src/`，桌面独有部分通过 `Edition.web` 判断隔离。

## 4. 数据存储与备份

- 浏览器 `localStorage` 键 `chunkly.learning.v1`（[src/app.js:2](../src/app.js#L2)）。`getStored()`：非 web 走 `Desktop.read()`，web 走 `localStorage`（:20）；`save()` 写 localStorage，非 web 时再 `Desktop.saved(raw)`（:34-39）。
- 随身版 state 顶层键：`version/start/days/favorites/own/entries/rate/plans/talk/clips/learn`；day 键 `queue/done/active/practice/unit/work/visited/screen`；**无 `wing`**（wing 为桌面独有）。
- 桌面文字备份：停止编辑约 2 秒自动存到 `.ai/progress/`（[src/desktop.js:238](../src/desktop.js#L238) `Tutor.localHistory('save',...)`）。轮转：自动最近 3 份 + 最近 7 个日期各 1 份 + 手动 5 份；相同内容不重复保存。恢复前先备份当前进度，备份失败则取消恢复（:275-283）。
- 录音存浏览器 **IndexedDB**，独立于文字备份；导出文字备份不含录音与配对凭据。
- 无账号、无云端备份；进度保存在设备上，配对后直接同步。

## 5. 设备配对与同步

- [Trystero 0.27.0](https://github.com/dmotz/trystero) Nostr 信令 + WebRTC 数据通道；[noble-secp256k1](https://github.com/paulmillr/noble-secp256k1) 签署信令；[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 本地生成二维码。均 MIT，随包打包（[vendor/pair.LICENSE](../vendor/pair.LICENSE)）。
- 26 位配对码放扫码链接片段，5 分钟内确认，读取后清除片段；两端核对 6 位识别码后才允许连接。
- 学习数据 WebRTC 加密直传；电脑仅向确认过的设备提供进度同步、模型状态、写作/发音分析。
- 进度合并：[src/progress.js](../src/progress.js) 字段级版本向量（`version[side]++`、`version[2]=at`，:108-109；`merge(a,b,side)`:113）；按变动时间选版本，重叠修改保留最近 12 处冲突副本（:134）；每次配对前两端各存一份本机文字快照。

## 6. 本机 AI 服务

- [ai/server.py](../ai/server.py)：仅 `127.0.0.1:48681`（:15-16），校验 Host/Origin（:43）+ 本机 session key（`.ai/session.js`，:20、:71，仅 same-origin，不入 Git）。
- API：`/api/status`(:84)、`/api/save|list|load`(:86)、`/api/quit`(:96)、`/api/writing`、`/api/speech`(:100-101)。
- 写作：Qwen3-4B-Instruct-2507 Q4_K_M GGUF + llama.cpp b13598 Vulkan（Apache-2.0 / MIT）。
- 发音：OpenGOP + HuBERT 英语 INT8 + ONNX Runtime；长录音分段提取特征再合并，单句额外检查录音与英文是否大致相符。
- 运行库经 `pip --target .ai/lib` 安装（[ai/requirements.txt](../ai/requirements.txt)：onnxruntime 1.32.0 / numpy 2.5.5 / scipy 1.18.1 / soundfile 0.14.0）；模型经 [ai/fetch.py](../ai/fetch.py) SHA-256 校验断点续传下载（约 3 GB）。
- 写作模型约 5 分钟不用释放内存，服务约 2 小时空闲退出。

## 7. 部署

- GitHub Pages 发布源 = `main` 分支 `/docs`。`node build.js` 重建 `docs/`（sha256 缓存指纹音频包 `media/NN.bin` 共 30 包、manifest、`sw.js`、`.nojekyll`）。
- URL/仓库/标题配置在 [web/site.json](../web/site.json)（url、repo、title「拾句 Chunkly · 英语听说读写」）。
- Windows 发布 ZIP 经 `.work/pack-601.py` 打包、gh CLI 上传 Releases（最新 v6.0.1）。
- 无 CI workflows（`.github/` 仅 `ISSUE_TEMPLATE/feedback.md`）。CI 提案见 [DECISIONS.md](DECISIONS.md)，本阶段未启用。

## 8. 开源组件与许可

| 组件 | 版本 | 许可 | 用途 |
| --- | --- | --- | --- |
| ts-fsrs | 5.4.2 | MIT | 间隔复习排期 |
| jsdiff | 9.0.0 | BSD-3-Clause | 听写按词核对、作文版本比较 |
| Trystero | 0.27.0 | MIT | Nostr 信令 + WebRTC 配对 |
| noble-secp256k1 | 随包 | MIT | 信令签名 |
| qrcode-generator | 随包 | MIT | 本地二维码 |
| Qwen3-4B-Instruct-2507 | Q4_K_M | Apache-2.0 | 本机写作批改 |
| llama.cpp | b13598 | MIT | 本机推理 |
| OpenGOP / HuBERT | INT8 | Apache-2.0 | 发音分析 |
| ONNX Runtime | 1.32.0 | MIT | 发音推理 |

[ vendor/manifest.json](../vendor/manifest.json) 记录版本与校验值；重获取用 [tools/vendor.py](../tools/vendor.py)、[tools/pair_vendor.py](../tools/pair_vendor.py)（核对 SHA-512）。CMU 词典许可见 [docs/CMUDICT_LICENSE.txt](../docs/CMUDICT_LICENSE.txt)。

## 9. 测试体系

无框架，纯 `assert`。详见 [CONTRIBUTING.md](../CONTRIBUTING.md) 测试矩阵。前五个测试只读安全；`ai_check.py` 为 live 集成测试需本机服务。

## 10. Git 协作要点

- [.gitattributes](../.gitattributes)：`*.bin/*.webp/*.png/*.ico` binary；`*.cmd` text eol=crlf；`docs/*.js|html|webmanifest` text eol=lf。
- 生成文件 `index.html`、`docs/index.html`、`assets/chunkly.ico` 被跟踪 → 并行分支易合并冲突，应合并源码后统一重建。
- Worktree 不含被忽略的 `.ai`（约 2.9 GB）/`.work`（约 202 MB）；不建 junction、不复制。
- `.work/pack-601.py` 断言 HEAD==tag 且树干净 → 只能在主工作区运行。
- 本地有 `v6.0.0` tag，远程缺失（远程 tags：v1.0.0–v5.1.0 + v6.0.1）；补推须用户批准。