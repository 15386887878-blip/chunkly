<!-- 合并前须：测试通过 + 代码审查 + 用户批准。禁止直接 push main / force push。 -->

## 任务

- 任务编号：<!-- Q-xxx / C-xxx，见 project-notes/TASKS.md -->
- 负责 Agent：<!-- Codex / Qoder -->
- 分支：<!-- codex/... 或 qoder/... -->
- 目标与修改范围：

## 影响版本

- [ ] 仅桌面版（语时句进，`node build.js --desktop`）
- [ ] 仅网页随身版（拾句，`docs/`）
- [ ] 两者（`node build.js`）
- [ ] 仅文档/协作，不改产品

## 改动文件

<!-- 列出源码与生成产物；生成产物须由构建产生，不手改 -->

## 测试（填写真实结果，不得编造）

- [ ] `node tests/check.js` → 结果：
- [ ] `node tests/desktop.js` → 结果：
- [ ] `node tests/pages.js` → 结果：
- [ ] `node tests/pair.js` → 结果：
- [ ] `python -I -X utf8 tests/desktop_check.py` → 结果：
- [ ] `python -I -X utf8 tests/ai_check.py`（仅主工作区、需本机服务）→ 结果 / 不适用：

## 构建与生成产物

- 构建命令：<!-- node build.js --desktop / node build.js / 未构建 -->
- [ ] 生成产物已重新构建并随提交包含
- [ ] 合并冲突已先解决源码冲突，再统一重建（如适用）
- [ ] 改功能/学习路径已同步 `src/wing.js` 的 `chapters` 与 `guideVersion`（如适用）

## 交接与审查

- [ ] 已更新 `project-notes/HANDOFF.md`（本阶段条目）
- [ ] 已更新 `project-notes/TASKS.md` 状态
- [ ] 另一 Agent 或用户已审查
- [ ] 用户已批准合并

## 隐私自查

- [ ] 不含 `.ai/`、`.work/`、`session.js`、令牌/密钥
- [ ] 不含用户学习进度备份、录音、配对码、个人作文/笔记

## 风险与下一步

<!-- 已知问题、风险、后续操作 -->