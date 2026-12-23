# DECISIONS.md · 决策记录

记录已作出的关键决策及其依据。历史决策依据 Git 历史与 README；新决策注明状态与日期（今天 2026-12-23）。未来产品需求由用户决定，不在此自行新增。

## D-001 · 公开仓库 + GitHub Pages 分享（已实施）

- 状态：已实施。依据：用户选择公开仓库、用 GitHub Pages 免费分享。
- 发布源 `main` 分支 `/docs`；线上 https://15386887878-blip.github.io/chunkly/ 。

## D-002 · 手机经配对使用电脑完整 AI（已实施）

- 状态：已实施（v5.0.0）。依据：用户选择「免费电脑配对版，手机使用电脑上的完整模型，双方在线时自动同步」。
- Trystero Nostr 信令 + WebRTC 数据通道；字段级向量合并 + 冲突副本。

## D-003 · 本机 AI 推理，无 API 密钥（已实施）

- 状态：已实施（v3.0.0）。写作 Qwen3-4B-Instruct-2507 Q4_K_M GGUF + llama.cpp b13598 Vulkan；发音 OpenGOP/HuBERT INT8 + ONNX Runtime。
- 服务仅 `127.0.0.1:48681`，Host/Origin 校验 + 本机 session key；模型/令牌不入 Git。

## D-004 · 间隔复习采用 ts-fsrs（已实施）

- 状态：已实施。ts-fsrs 5.4.2（MIT），复习日期由每次自评计算。

## D-005 · 桌面更名「语时句进」，随身版保留「拾句」（已实施）

- 状态：已实施（v6.0.1）。依据：用户提供新图标要求去水印并更名。桌面品牌/版本在 `assets/desktop.json`；随身版标题仍「拾句 Chunkly」。

## D-006 · 暂缓手机端完整功能开发（用户决定）

- 状态：生效中。依据：用户「先暂时把手机端放下，咱们专心先把电脑版的弄好」。解除须用户明确指示。

## D-007 · 工作区隔离，不共享 .ai（本阶段，2026-12-23）

- 状态：已实施。每个 Agent 独立 worktree；主工作区保持 main 不切换。
- 不重复下载模型、不复制/公开令牌、**不建共享 `.ai` 的 junction**。Worktree/CI 只运行不依赖本机 AI 的检查；本机 AI 实测只在主工作区。

## D-008 · 生成产物冲突处理（本阶段，2026-12-23）

- 状态：已纳入规则。`index.html`、`docs/`、`assets/chunkly.ico` 被 Git 跟踪。
- 合并冲突先解决源代码冲突，再统一重新构建生成文件，不手改生成产物；最终产物经测试后才能合并/部署。

## D-009 · 审批门（本阶段，2026-12-23）

- 状态：已纳入规则。用户为产品负责人与最终发布审批人。
- 合并、发布、部署、仓库/账户设置变更、补推历史标签均须用户批准；禁止直接 push main、禁止 force push、禁止覆盖/删除/擅自撤销其他 Agent 工作。

## D-010 · GitHub Actions 基础测试 CI（提案，待批准，本阶段不启用）

- 状态：**提案待审核**。本阶段不创建/启用工作流，等待用户批准后实施（任务 Q-002）。
- 目标：自动执行项目已有的、不依赖本机 AI 的基础测试，作为 PR 与 main 的质量门。

### 可行性依据

- 项目无 `package.json`、无 npm 依赖；4 个 Node 测试只用内置模块，无需 `npm install`。
- `tests/desktop_check.py` 仅用标准库 + `ai/history.py`、`ai/writing.py`（均标准库），无需 `pip install`、无网络/模型。
- `tests/ai_check.py` 需运行中的本机服务 + `.ai/lib` + `session.js` 令牌 + 约 3 GB 模型，**不适合 CI**，排除。
- 基础测试只读安全（VM 沙箱 / 内存 localStorage / tempfile），不写产品文件。

### 建议工作流（实施时创建 `.github/workflows/ci.yml`）

Action 主版本以 Context7 当前文档为准（查询返回 `actions/checkout@v7`、`actions/setup-node@v7`、`actions/setup-python@v7`）；**实施前须再次经 Context7 核实当前主版本标签**。

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  base-tests:
    runs-on: windows-latest   # 与已验证环境一致；如需 ubuntu-latest 须先验证测试通过
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: '24'
          package-manager-cache: false   # 无 lockfile/package.json，禁用自动缓存
      - uses: actions/setup-python@v7
        with:
          python-version: '3.14'
          architecture: x64
      - run: node tests/check.js
      - run: node tests/desktop.js
      - run: node tests/pages.js
      - run: node tests/pair.js
      - run: python -I -X utf8 tests/desktop_check.py
```

### 可选增强（实施时评估）

- **生成产物漂移检查**：单独 job 跑 `node build.js` 后 `git diff --exit-code`，确认提交的生成文件与源码一致（仅在 CI 工作区写文件，不影响仓库）。
- 触发范围可用 `paths` 过滤纯文档改动以省额度；但生成文件被跟踪，过滤需谨慎。
- 公开仓库标准 runner 免费；`ai_check.py` 始终排除。

### 限制与待确认

- 本阶段不创建/启用；实施须用户批准（Q-002）。
- runner 操作系统、Action 主版本、是否加漂移检查 job，实施前确认。
- 不在 CI 中接触 `.ai/`、令牌、模型或任何隐私数据。