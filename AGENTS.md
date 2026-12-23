# AGENTS.md · Codex 与 Qoder 协作规则

本文件是两个开发 Agent（Codex、Qoder）在本仓库长期协作的共享规则。所有结论以现有代码、[README.md](README.md)、Git 历史和接管报告为依据。开始任何任务前，先读本文件、[CONTRIBUTING.md](CONTRIBUTING.md) 与 `project-notes/` 下的共享文档，并检查 Git 状态。

## 1. 角色与审批

- **用户**是产品负责人和最终发布审批人。未来产品需求由用户决定，Agent 不得自行新增或假定产品需求。
- **Codex** 默认负责核心架构、复杂功能和关键技术决策。
- **Qoder** 默认负责独立功能开发、任务接力、测试和错误修复。
- 双方职责可按任务与额度情况调整，调整须记录在 [project-notes/TASKS.md](project-notes/TASKS.md) 与 [project-notes/HANDOFF.md](project-notes/HANDOFF.md)。
- 合并、发布、部署、仓库/账户设置变更、补推历史标签，均须用户明确批准。

## 2. 工作区隔离

- 两个 Agent **不得同时修改同一工作区**。每个 Agent 在自己的 Git Worktree 中工作。
- 主工作区 `D:\English memory` 保持在 `main`，**不得切换或修改其分支**。
- 任务分支命名：`codex/<任务编号>-<简述>`、`qoder/<任务编号>-<简述>`。
- Worktree 建议放在 `D:\English-memory-worktrees\<分支名>`，与主工作区分离。
- **不重复下载本机 AI 模型，不复制/公开本机令牌，不建立共享 `.ai` 目录的 junction。** Worktree 默认不含被忽略的 `.ai/`、`.work/`；需要本机 AI 的实测只在主工作区进行。
- 开始任务前先 `git status`、`git log`、`git worktree list`，确认无其他 Agent 的未提交修改。

## 3. 任务与交接

- 每项任务有独立编号、分支、负责人、修改范围、验收标准，登记在 [project-notes/TASKS.md](project-notes/TASKS.md)。
- **每个可独立完成的小阶段结束时**主动更新任务状态与 [project-notes/HANDOFF.md](project-notes/HANDOFF.md)，不要只在整个任务结束后记录。
- 状态稳定时进行小规模本地 Git 提交，提交信息说明该阶段做了什么。
- 交接记录字段见 [project-notes/HANDOFF.md](project-notes/HANDOFF.md) 模板（任务编号/目标、负责 Agent、分支与提交哈希、已完成、未完成、已改文件、已跑测试与真实结果、问题与风险、下一步、是否可立即接管）。
- 额度耗尽、中断或切换 Agent 时，接管方应能凭共享文档 + Git 状态 + 提交记录恢复工作，无需重新分析整个项目。
- **突然中断后接管，必须先检查已有修改（`git status`/`git diff`/`git log`/HANDOFF），不得直接重写或覆盖。**

## 4. Git 与合并纪律

- 禁止覆盖、删除或擅自撤销其他 Agent 的工作。
- 禁止直接推送 `main`，禁止强制推送（force push）。
- 合并前必须经过：测试通过 + 代码审查 + 用户批准。
- **生成产物冲突**：优先解决源代码冲突，再统一重新构建生成文件，不手工编辑生成产物。
- 最终构建产物必须经过测试后才能合并和部署。
- 不擅自补推历史标签（例如本地 `v6.0.0` 未推远程，是否补推由用户决定）。

## 5. 技术与数据保护

保留现有架构与技术栈（详见 [project-notes/ARCHITECTURE.md](project-notes/ARCHITECTURE.md)）。重点保护，不得提交、公开或破坏：

- `.ai/`（模型、运行库、进度备份、`session.js` 本机令牌）
- `.work/`（历史发布脚本、ZIP、笔记、旧快捷方式备份）
- `session.js` 本机令牌及其他密钥
- 用户学习进度（`localStorage` 键 `chunkly.learning.v1`、`.ai/progress/` 文字备份）
- IndexedDB 录音数据
- FSRS 复习记录
- 设备配对及同步逻辑（[src/progress.js](src/progress.js)、[src/pair.js](src/pair.js)）
- GitHub Pages 部署配置（[web/site.json](web/site.json)、`docs/`、`main` 分支 `/docs` 发布源）
- 原有历史版本与标签

未经用户授权，不得修改 GitHub 账户或仓库设置。

## 6. 版本与构建纪律

桌面版与网页随身版是**同一套源码、不同构建产物**，必须区分（详见 ARCHITECTURE.md）：

- 仅改电脑端：`node build.js --desktop`，只写根 `index.html` 与 `assets/chunkly.ico`，**不重写 `docs/`**。
- 同时更新网站：`node build.js`，额外经 [tools/pages.js](tools/pages.js) 重建 `docs/` 随身版。
- 调整功能或学习路径时，在 [src/wing.js](src/wing.js) 同步更新 `chapters` 说明、入口与 `guideVersion`。
- 提交时同时包含重新打包的生成文件；生成文件被 Git 跟踪，合并冲突按第 4 节处理。
- 测试命令与适用范围见 [CONTRIBUTING.md](CONTRIBUTING.md)。本阶段及 Worktree 中只运行不依赖本机 AI 服务的检查。

## 7. 额度与效率

- 优先小步提交、小阶段交接，降低中断后的恢复成本。
- 接管时先读共享文档与 Git 记录，避免重复全仓分析。
- 只读检查优先；需要写文件/构建/安装/推送/部署时，先确认是否在授权范围内。