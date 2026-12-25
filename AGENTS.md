# icalendar — Agent & Contributor Guide

**icalendar** 是一款基于 **Tauri v2（Rust）+ React 19 + TypeScript + Vite + Tailwind CSS + Node.js Express** 的轻量 PC 桌面日历（基础窗口逻辑尺寸 `540 × 396 px`），集农历黄历、实时天气、闹钟与久坐喝水轻提醒、每日记事于一体。

本文件适用于所有贡献者以及代表维护者工作的编码智能体（包括 `agy` / Antigravity、Claude Code、Codex 等）。

## 项目结构

- `src/App.tsx` — 顶部标签栏、全局状态同步、窗口行为与主题控制。
- `src/components/` — 核心界面面板（`CalendarPanel`、`WeatherPanel`、`ReminderPanel`、`NotepadPanel`、`SettingsDrawer`、`ZodiacScene`、`CustomSelect`、`WeatherIcons`）。
- `src/data/` — 农历黄历计算（`lunarCalendar.ts`）与全国行政区划数据（`chinaCities.ts`、`chinaDivisions.json`）。
- `src/utils/` — 桌面桥接（`desktopBridge.ts`）、天气/节假日服务（`weatherService.ts`、`holidayService.ts`）、闹钟调度与音频（`alarmScheduler.ts`、`alarmAudio.ts`）、智能健康提醒（`smartAssistant.ts`）、偏好设置（`appPreferences.ts`）、通用纯逻辑（`widgetLogic.ts`）与生肖动画（`zodiacChoreography.ts`）。
- `src/fonts/` — 内置离线可变字体（WOFF2），避免强依赖外部字体 CDN。
- `src/server/stateStore.ts` & `server.ts` — Node.js 本地预览服务与本地 JSON 持久化 API（`/api/state`、`/api/location`、`/api/health`）。
- `src-tauri/` — Tauri v2 桌面壳层：
  - `src-tauri/src/lib.rs` — 窗口多屏/多档 DPI 自适应缩放、托盘图标与菜单、全局快捷键（`Alt+C`）、开机自启、本地状态读写与旧目录迁移、系统通知、外链白名单。
  - `src-tauri/src/activity.rs` — 后台活跃度与全屏免打扰检测（连续专注与喝水计时）。
  - `src-tauri/tauri.conf.json` — Tauri 窗口与应用配置。

## 核心约束

1. **双运行时一致**：应用同时支持 Tauri 原生桌面和 Node.js Web 预览（`npm run dev`）。涉及持久化状态结构（`DesktopStatePayload`）的变更，必须同步检查 `src/utils/desktopBridge.ts`、`src/server/stateStore.ts`、`server.ts` 和 `src-tauri/src/lib.rs`，并保证兼容旧版本 `desktop-state.json` 数据。
2. **紧凑窗口与主题**：主窗口基础尺寸为 `540 × 396 px` 且不可自由拖拽缩放。任何 UI 调整都必须确保在浅色/深色主题及紧凑宽度下无文字截断、无横向溢出、无按钮遮挡。
3. **安全与隐私**：
   - 数据默认完全存储在本地，不随意引入遥测或未经确认的第三方服务。
   - 外链打开必须经过 `src-tauri/src/lib.rs` 的白名单校验（`is_allowed_external_url`），不得放宽为任意命令或任意协议。
4. **纯逻辑优先单测**：将日期、天气解析、闹钟调度、偏好设置、状态存储等逻辑保持为可独立单测的纯函数/模块；新增 `*.test.ts` 测试文件时，务必同步加入 `package.json` 的 `"test"` 脚本。
5. **最小改动原则**：一个 PR 只解决一个问题，不顺带重构无关代码，不提交 `.openidea/`、`dist/`、`data/` 或截图二进制文件到仓库。

## 常用校验命令

每次提交或创建 PR 前，必须基于最终提交实际运行对应检查，并把真实结果输出写入 PR 的 **How it was verified**：

- **TypeScript 类型检查**：`npm run lint`（执行 `tsc --noEmit`）
- **前端与 Node.js 单元测试**：`npm test`
- **前端生产构建**：`npm run build`
- **Rust 单元测试**：`cargo test --manifest-path src-tauri/Cargo.toml`
- **桌面开发预览**：`npm run tauri:dev`（纯浏览器预览：`npm run dev`）
- **发布版本准备**：`npm run release:prepare -- <version>`（同步更新 `package.json`、`package-lock.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 并运行校验；推送 `v<version>` Tag 后由 `.github/workflows/release.yml` 自动打包 Windows 安装包并发布 GitHub Release）

> 在新建的独立 `git worktree` 中运行时，如果目录内没有 `node_modules/`，先执行 `npm ci` 再运行上述前端校验命令。

## Issue 与 PR 协同状态机

仓库采用与 `l0ng-ai/openidea` 一致的标签状态机协调人工维护与自动化智能体：

| 标签 | 含义 | 智能体行为 |
| --- | --- | --- |
| `bug` / `enhancement` | 问题类型（由 Issue 表单自动添加） | 决定分析模板与处理策略 |
| `triage:done` | 已完成初审分析并回复 | 定时分流任务跳过该 Issue（除非 `needs-info` 下报告者有新回复） |
| `needs-info` | 缺少复现步骤、环境信息或日志 | 留言指出缺失项并等待报告者补充 |
| `needs-decision` | 涉及产品交互、默认行为或大范围布局取舍 | 给出选项与影响分析后**立即停止**，不自行猜需求写代码 |
| `planned` | 维护者确认需求/修复方向，允许进入开发 | 自动实现任务可认领该 Issue，在独立 worktree 中开发并提 PR |
| `bot:pr-open` | 自动化已创建关联 PR | 避免重复认领和重复开 PR |
| `needs-acceptance` | 已有修复或实现，等待验收 | 提醒维护者或报告者验证 |

## PR 规范

- 遵循 `CONTRIBUTING.md`、`.github/pull_request_template.md` 与 `.agents/skills/pr/SKILL.md`。
- 标题采用 Conventional Commits 格式，例如：`fix(reminder): skip expired one-shot alarms on startup`、`feat(notepad): support keyword filtering`。
- 解决 Issue 时在 PR 描述中写 `Closes #<n>`。
- **How it was verified** 必填；若改动了 `src/` 下的 `.tsx`/`.css` 文件且无可见界面变化，明确写 `No visible change` 并说明检查项，否则附上浅色/深色主题前后对比截图。

## Google Stitch 同步规范

- **关联的 Stitch Project ID**：`5937809925304958485`
- **设计规范唯一事实来源**：`.stitch/DESIGN.md`
- **从 Stitch 同步到代码时**：只更新 UI 结构、视觉 Token 和 Tailwind 样式，禁止覆盖或删除现有业务逻辑、路由状态和后端 API 逻辑。
- **从代码同步回 Stitch 时**：先同步更新 `.stitch/DESIGN.md`，再通过 `stitch::code-to-design` 或 `stitch::manage-design-system` 上传。
