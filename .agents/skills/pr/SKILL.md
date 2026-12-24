---
name: pr
description: 为 icalendar 准备并创建高质量 Pull Request：检查改动范围、运行前后端与 Rust 校验、收集验收证据并按模板填写描述。在提 PR、写 PR 描述或完成 Issue 修复准备提交前使用。
---

# 为 icalendar 创建带验收证据的 Pull Request

审阅者应能直接通过 PR 描述确认：改了什么、为什么这么改、以及有哪些真实证据证明它有效且未破坏邻近功能。

## 1. 范围检查

- 一个 PR 只解决一个问题；如果 2–4 句话讲不清楚，考虑拆分。
- 如果解决某个 Issue，在 PR 正文中写 `Closes #<n>`，并先读完该 Issue 下全部评论（确认维护者是否有既定决策）。
- 确认 `git status` / `git diff` 干净：不包含无关重构、未改动文件的顺手格式化、`.openidea/`、`dist/`、`data/` 或本地临时文件。
- 标题遵循 Conventional Commits，例如：`fix(weather): fallback when city lookup times out`。

## 2. 必跑校验（基于最终提交）

按实际改动范围依次运行，并在 PR 中贴出真实命令与关键结果行（不要只写“测试通过”）：

| 改动范围 | 必跑命令 |
| --- | --- |
| 任意 `.ts` / `.tsx` / `server.ts` | `npm run lint`、`npm test`、`npm run build` |
| 新增 `*.test.ts` 文件 | 确认已加入 `package.json` 的 `scripts.test` 后再跑 `npm test` |
| `src-tauri/` 任意 `.rs` / `Cargo.toml` / `tauri.conf.json` | `cargo test --manifest-path src-tauri/Cargo.toml` |
| 状态持久化结构（`DesktopStatePayload`） | 同时验证 `src/server/stateStore.test.ts` 与旧数据兼容行为 |

## 3. 验收证据

- **Bug 修复**：写出新增或更新的回归测试名（修复前失败、修复后通过），或明确复现步骤的前后对比。
- **可见 UI 改动（`src/**/*.tsx` / `src/**/*.css`）**：补充浅色/深色主题在 `540 × 396 px` 窗口下的对比截图（或明确说明本地无法截图的原因，并提示需要维护者人工视觉验收）。
- **无可见界面改动**（纯逻辑、测试、文档、重构）：在 **How it was verified** 中明确写上 `No visible change` 并说明已检查项。

## 4. 创建 PR 命令参考

```bash
git push -u origin HEAD
gh pr create --base main --title "<type>(<scope>): <summary>" --body-file <pr-body.md>
```
