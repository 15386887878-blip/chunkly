# CONTRIBUTING.md · 开发与提交流程

适用于 Codex、Qoder 及任何贡献者。共享规则见 [AGENTS.md](AGENTS.md)，架构见 [project-notes/ARCHITECTURE.md](project-notes/ARCHITECTURE.md)。

## 1. 运行环境

- 项目**无 `package.json`、无 npm 依赖、无构建框架**。[build.js](build.js) 与全部 Node 测试只用 Node 内置模块（`fs`/`vm`/`crypto`/`assert`/`path`）。
- Node：README 验证环境为 v24；接管检查在 v26.15.1 通过。CI 建议固定 Node 24（见 [project-notes/DECISIONS.md](project-notes/DECISIONS.md) CI 提案）。
- Python：3.14 x64 已验证（`D:\python\python.exe`）。基础 Python 测试只用标准库，无需 `pip install`。
- 本机 AI 实测另需 `.ai/lib` 运行库与模型（约 3 GB），仅在主工作区运行，Worktree/CI 不涉及。
- 浏览器实测用 Microsoft Edge（Playwright MCP）。

## 2. 分支与 Worktree

```bash
# 在主工作区确认状态（不要切换主工作区分支）
git status && git log --oneline -3 && git worktree list

# 基于最新 origin/main 创建任务分支与独立 worktree
git fetch origin
git worktree add -b qoder/<编号>-<简述> "D:/English-memory-worktrees/<分支名>" origin/main
```

- 分支命名：`codex/<编号>-<简述>` 或 `qoder/<编号>-<简述>`。
- 一个 Agent 一个 worktree，不共用、不并行改同一工作区。
- 不复制 `.ai/`、不建 junction、不下载模型到 worktree。

## 3. 测试矩阵

按改动范围选择测试。以下命令在对应工作区根目录运行。

| 测试 | 命令 | 覆盖 | 需要本机 AI |
| --- | --- | --- | --- |
| 核心 | `node tests/check.js` | 90 语块/434 组合音频/30 日组、单文件语法、四技能、FSRS、备份恢复 | 否 |
| 桌面 | `node tests/desktop.js` | 日历/计划/衰减/备份/反馈/课程 quiz、桌面首页/换词/评分/精改/续练/旧窗守卫 | 否 |
| 网站 | `node tests/pages.js` | Pages 子路径/manifest/离线/30 音频包/554 MP3/随身纠错 | 否 |
| 配对 | `node tests/pair.js` | 配对 UI/本机回退/RPC 限制/双向合并/并发稿/删除/污染拒绝 | 否 |
| 桌面备份 | `python -I -X utf8 tests/desktop_check.py` | 备份轮换/去重/恢复/非法数据/改稿重叠/习语检查 | 否 |
| AI 实测 | `python -I -X utf8 tests/ai_check.py` | 写作批改 + 发音评分 live 集成 | **是**（需运行中的服务 + `.ai/lib` + `session.js`） |

- 前五个测试只读安全（VM 沙箱 / 内存 localStorage / tempfile），不写产品文件，可在 worktree 与 CI 运行。
- `ai_check.py` 需本机服务与令牌，**不在 worktree/CI 运行**；加 `--long` 测十分钟音频。
- 只改电脑端跑：`check.js`、`desktop.js`、`pair.js`、`desktop_check.py`。
- 同时改网站跑：`check.js`、`pages.js`、`pair.js`。

## 4. 构建

```bash
node build.js --desktop   # 只更新桌面 index.html + assets/chunkly.ico，不重写 docs/
node build.js             # 同时打包桌面单文件版与 docs/ 随身版
node tools/pages-preview.js   # 本机预览 http://127.0.0.1:47981/chunkly/
```

- 生成文件 `index.html`、`docs/`、`assets/chunkly.ico` 被 Git 跟踪，提交时一并包含。
- 合并冲突：先解决源代码冲突，再统一重新构建，不手改生成产物（见 AGENTS.md 第 4 节）。
- 改功能/学习路径须同步 [src/wing.js](src/wing.js) 的 `chapters` 与 `guideVersion`。
- 改域名/仓库名先更新 [web/site.json](web/site.json)。
- 音频/图标/插画/vendored 包重生成流程见 README「项目维护」，仅在需要时运行。

## 5. 提交与 PR

- 小阶段稳定即本地提交，信息用中文说明该阶段做了什么（沿用现有提交风格）。
- 禁止直接 push `main`、禁止 force push。
- 推送任务分支后开 PR，使用 [.github/pull_request_template.md](.github/pull_request_template.md)。
- PR 须附：任务编号、改动范围、已跑测试与真实结果、构建命令、生成产物是否重建、HANDOFF 是否更新、隐私自查。
- 合并前：测试通过 + 另一 Agent 或用户审查 + 用户批准。

## 6. 发布与部署（须用户批准）

- GitHub Pages 发布源为 `main` 分支 `/docs`；合并到 main 后网站随之更新。
- Windows 发布 ZIP 由 `.work/pack-601.py` 等脚本打包（断言 HEAD==tag、工作树干净、二维码匹配），**只在主工作区运行**，经 gh CLI 上传 Releases。
- 打 tag、上传 ZIP、部署、补推历史标签均须用户明确批准。

## 7. 隐私自查（提交前必查）

不得提交：`.ai/`、`.work/`、`session.js` 及任何令牌/密钥、用户学习进度备份、录音、配对码、个人作文/笔记。这些已被 [.gitignore](.gitignore) 忽略；新增文档同样不得包含上述内容。