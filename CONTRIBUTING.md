# Contributing to icalendar

本贡献规范对所有人类贡献者及编码智能体同样适用。详细的架构说明、约束与校验命令见 [AGENTS.md](AGENTS.md)。

## 提交 Issue

- 一个 Issue 只讨论一个问题或一个功能需求，请使用仓库提供的 Issue 表单（Bug 反馈 / 功能需求），空白 Issue 已关闭。
- **Bug 反馈**：尽量提供版本号、系统与 DPI 缩放比例、最小复现步骤以及报错截图/日志。
- **功能需求**：请说明使用场景、期望方案和可验证的验收标准（Acceptance criteria）。功能需求需等待维护者评估并打上 `planned` 标签后才进入开发阶段。

### 标签状态说明

| 标签 | 含义 |
| --- | --- |
| `triage:done` | 已完成初步代码分析与回复。 |
| `needs-info` | 等待报告者补充信息（挂在 PR 上时表示需要补全验证说明）。 |
| `needs-decision` | 涉及产品或交互决策，等待维护者拍板。 |
| `planned` | 已确认纳入计划，可以开工实现。 |
| `bot:pr-open` | 已由自动化流程提交关联 PR，等待评审。 |
| `needs-acceptance` | 修复已就绪，等待验证验收。 |

## 提交 Pull Request

1. **只解决一个问题**：无关的重构或格式调整另开 PR；解决 Issue 时在正文写 `Closes #<编号>`。
2. **先复现再修复**：Bug 修复尽量先补一个在修复前会失败的单元测试。
3. **运行校验**：提交前按改动范围执行以下检查：
   - 前端 / Node.js：`npm run lint`、`npm test`、`npm run build`
   - Rust / Tauri：`cargo test --manifest-path src-tauri/Cargo.toml`
4. **标题与描述**：标题使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式（如 `fix(calendar): handle leap month display`），按 `.github/pull_request_template.md` 填写 **What and why** 与必填的 **How it was verified**。
5. **UI 变更证据**：改动 `src/` 下的 `.tsx` 或 `.css` 文件时，请在 **How it was verified** 中附前后对比截图；若不涉及可见界面变化，写明 `No visible change` 并说明检查内容。

仓库的 `PR check` 工作流会自动校验 PR 描述是否包含 **How it was verified** 及 UI 变更说明，缺失时会自动留言并添加 `needs-info` 标签，补全后自动清理。
