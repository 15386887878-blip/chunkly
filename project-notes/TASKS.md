# TASKS.md · 任务台账

每项任务有独立编号、分支、负责人、修改范围、验收标准。开始任务前先读本文件与 [HANDOFF.md](HANDOFF.md) 并检查 Git 状态。每个小阶段结束时更新状态与交接记录。

## 编号与状态约定

- 编号：`Q-<序号>`（Qoder 主导）、`C-<序号>`（Codex 主导）；职责调整时在此注明。
- 状态：`待批准` / `待开始` / `进行中` / `待审查` / `已完成` / `暂缓`。
- 每条任务登记：编号、目标、负责人、分支、修改范围、验收标准、状态、关联交接。

## 活跃任务

### Q-001 · 建立双 Agent 协作基础设施

- **目标**：建立安全、可持续、低额度消耗的双 Agent 开发机制（文档体系 + 协作规则 + 中断恢复 + CI 提案），不开发英语学习新功能。
- **负责人**：Qoder
- **分支**：`qoder/collaboration-bootstrap`
- **Worktree**：`D:\English-memory-worktrees\qoder-collaboration-bootstrap`
- **基线**：`origin/main` @ `cf9cbbd`
- **修改范围**：仅新增协作文档（AGENTS.md、CONTRIBUTING.md、project-notes/*、.github/pull_request_template.md）。不改产品源码、生成产物、`.ai/`、`.work/`、main、线上。
- **验收标准**：
  1. 9 份文档创建完成，内容以现有代码/README/Git/接管报告为依据。
  2. 文档间无规则冲突；路径、命令、技术描述正确。
  3. 明确区分桌面版与网页随身版及版本差异；不把已完成功能列为待开发；不自行决定未来需求。
  4. 不依赖本机 AI 的基础测试通过。
  5. 未修改现有产品源码与生成产物；原工作区/main/线上未变。
  6. 新增文档不含令牌/密钥/隐私数据。
  7. 一个仅含协作文档的本地提交。
  8. 输出第二阶段验收报告。
- **状态**：待审查（文档创建 + 基础测试 + 本地提交已完成，等待用户审核）
- **关联交接**：[HANDOFF.md](HANDOFF.md) Q-001 条目。

### Q-002 · GitHub Actions 基础测试 CI（提案）

- **目标**：用 GitHub Actions 自动执行项目已有的不依赖本机 AI 的基础测试。
- **负责人**：待定（实施时登记）
- **分支**：待创建
- **修改范围**：新增 `.github/workflows/` 工作流（实施阶段）。
- **验收标准**：见 [DECISIONS.md](DECISIONS.md) D-010 方案；CI 跑通 4 个 Node 测试 + `desktop_check.py`，不含 `ai_check.py`。
- **状态**：**待批准**（本阶段不创建/启用，等待用户审核后实施）
- **备注**：方案已分析，见 DECISIONS.md D-010 与第二阶段验收报告。

## 暂缓 / 待用户决定

- 手机端完整功能开发：**暂缓**（用户决定，见 [ROADMAP.md](ROADMAP.md)）。
- 本地 `v6.0.0` 标签补推远程：待用户决定。

## 已完成历史任务

历史功能交付以 Git 提交与标签为准，见 [CHANGELOG.md](CHANGELOG.md) 与 [ROADMAP.md](ROADMAP.md) 第 1 节，不在此重复列为待办。