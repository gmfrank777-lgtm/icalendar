# icalendar 人机协同自动化研发与发布运转流程

本文档完整记录 **icalendar** 借鉴 `l0ng-ai/openidea` 实践落地的 **Bug / 需求全闭环运转机制**，详细说明 **GitHub Issues / PR / Actions**、**OpenIDEA 定时编码智能体（`agy-auto`）**、**人类维护者/报告者** 以及 **Tauri 桌面客户端自动更新** 之间如何高效协作并守住质量底线。

---

## 一、核心设计理念

整个体系遵循一条清晰的分工原则：**以 GitHub 标签状态机作为唯一事实来源（Single Source of Truth）**，让人类、多个无状态定时智能体和云端 CI/CD 各司其职：

- **人类（报告者 / 维护者）**：提出真实问题与需求、在关键分歧点拍板产品与交互取舍、评审代码并目测 UI 视觉效果、决定何时合入主分支与发版。
- **AI 智能体（双定时任务解耦）**：
  - **分流助手（每 15 分钟）**：只读源码做根因定位、可行性评估与方案对比，**绝不改代码**；
  - **开发助手（每 30 分钟）**：仅认领已确认 `planned` 的 Issue，在独立 Git worktree 中复现、编码、跑通全量本地门禁后提交 PR，**绝不猜需求、绝不推送未通过校验的代码**。
- **GitHub 平台与 Actions CI/CD**：负责 Issue 表单标准化、PR 质检（`PR check`）、跨平台前后端与 Rust 自动化测试（`CI`）、以及推 Tag 后的 Windows 签名打包与 `latest.json` 自动发布（`Release (Windows)`）。
- **桌面客户端（`tauri-plugin-updater`）**：自动检测新版本、验签、非阻断提醒并一键静默更新，把修复和新功能送达终端用户，形成端到端闭环。

---

## 二、全闭环运转总览流程图（Draw.io）

![icalendar Bug / 需求人机协同全闭环运转流程图](diagrams/bug-feature-closed-loop.drawio.svg)

> **Draw.io 源文件与二次编辑说明**：
> - 可直接渲染且内嵌 Draw.io XML 的矢量图：[bug-feature-closed-loop.drawio.svg](diagrams/bug-feature-closed-loop.drawio.svg)
> - 标准 Draw.io 工程文件：[bug-feature-closed-loop.drawio](diagrams/bug-feature-closed-loop.drawio)
> - 上述两个文件均可在 [app.diagrams.net](https://app.diagrams.net/)、Draw.io 桌面端或 VS Code `Draw.io Integration` 插件中直接打开并拖拽修改节点、泳道与连线。

---

## 三、GitHub 标签状态机与人机交接边界（Draw.io）

因为定时智能体每次运行都是**无状态的新会话**，系统通过 **GitHub Labels** 在“人 ↔ 分流 AI ↔ 开发 AI ↔ Actions”之间精确传递上下文与锁状态，避免重复分析、重复开 PR 或越权决策。

![icalendar GitHub 标签状态机与人机交接边界图](diagrams/label-state-machine.drawio.svg)

> **Draw.io 源文件**：[label-state-machine.drawio](diagrams/label-state-machine.drawio) ｜ 可编辑矢量图：[label-state-machine.drawio.svg](diagrams/label-state-machine.drawio.svg)

### 标签语义与流转规则一览

| 标签 | 写入方 | 语义说明 | AI 智能体行为 | 人类动作 / 退出条件 |
| --- | --- | --- | --- | --- |
| `bug` / `enhancement` | Issue 表单自动 | 区分问题修复与功能需求 | 决定分析模板、分支前缀（`fix/issue-N` vs `feat/issue-N`）及 Release Notes 分组 | 提交时选择对应表单（已关闭空白 Issue） |
| `triage:done` | AI 分流助手 | 已完成结合源码的初审分析与回复 | 分流任务默认跳过该 Issue（防止 15 分钟重复留言） | — |
| `needs-info`（Issue） | AI 分流助手 | 缺少版本号、DPI/环境、复现步骤或日志 | 暂停流转；当检测到**最后一条评论不是维护者发出**时自动重新唤醒分析 | 报告者在 Issue 下补充缺失信息 |
| `needs-decision` | AI 分流 / 开发助手 | 涉及产品交互、默认行为或技术方案多选一 | 列出备选方案与权衡后**立即停止**，严禁自行猜测写代码 | 维护者回复拍板结论，**移除 `needs-decision` 并加上 `planned`** |
| `planned` | AI（明确 Bug）/ 维护者（需求） | 边界清晰，允许进入自动开发队列 | 开发助手每 30 分钟认领最早 1 个无阻塞标签且无开放 PR 的 `planned` Issue | — |
| `bot:pr-open` | AI 开发助手 | 自动化已提交关联 PR 并回写 Issue 评论 | 分流与开发任务均跳过，彻底防止重复认领和重复开 PR | 维护者评审并合并 PR（`Closes #N` 自动关闭 Issue） |
| `needs-info`（PR） | `PR check report` | PR 缺少 **How it was verified** 或 UI 改动缺截图/说明 | 自动留言提醒补全 | 补全 PR 描述后工作流自动重跑并删除标签与提醒评论 |
| `needs-acceptance` | 维护者 / AI（可选） | 修复已就绪，等待报告者或维护者验收 | 开发任务跳过，不重复修改 | 验证通过后关闭或合并 |

---

## 四、Bug 与需求的两条闭环路径拆解

### 路径 A：Bug 修复的“快车道”闭环（低摩擦、高自动）

当用户提交一个现象清晰、具备复现条件的 Bug 时，人类几乎只在**最前（提 Issue）**与**最后（验收合并 & 发版）**介入：

1. **提交 Bug 表单**：用户填写 `.github/ISSUE_TEMPLATE/bug_report.yml`（版本、系统/DPI、复现步骤、日志），GitHub 自动贴上 `bug`。
2. **AI 自动分析定位（≤ 15 分钟）**：
   - 分流助手扫描到未含 `triage:done` 的 Issue，阅读 `src/`、`server.ts`、`src-tauri/` 相关源码；
   - 若缺关键信息 → 留言列出最少缺失项并打 `needs-info` + `triage:done`，等待报告者回复唤醒；
   - 若发现已在 `main` 修复或与已有 Issue 重复 → 留言附代码位置/编号并打 `triage:done`（不私自关闭）；
   - 若根因明确且无产品歧义 → 留言写明定位到的文件/函数与修复方向，直接打上 **`triage:done` + `planned`**。
3. **AI 自动复现、修复并提 PR（≤ 30 分钟）**：
   - 开发助手认领该 `planned` Issue，在独立 Git worktree 中基于 `origin/main` 拉出 `fix/issue-<N>` 分支；
   - **先补一个修复前会失败的单元测试**，再做最小聚焦修复；
   - 依次运行 `npm run lint`、`npm test`、`npm run build`（改到 `src-tauri/` 时加跑 `cargo test`），**全部通过才推送**；
   - 按 `.github/pull_request_template.md` 创建 PR（写明 `Closes #<N>`、What and why、真实校验输出），并在原 Issue 留言附 PR 链接、打上 `bot:pr-open`。
4. **CI 门禁 + 人类验收合并**：
   - GitHub Actions 自动跑完 `PR check`、`Frontend & Node tests` 和 `Rust tests (Windows)`；
   - 维护者检查 diff（如有 UI 改动则本地目测 `540 × 396 px` 浅/深色主题）后点击合并，自动关闭 Issue。

### 路径 B：功能需求（Enhancement）的“人机拍板”闭环（可控、不跑偏）

功能需求天然存在产品形态、默认行为、架构方案和外部依赖（如密钥/权限）取舍，因此强制经过 **`needs-decision` 人工闸口**：

1. **提交需求表单**：维护者或用户通过 `.github/ISSUE_TEMPLATE/feature_request.yml`（或直接让对话 AI 按模板用 `gh issue create` 代建）提交需求，自动贴 `enhancement`。
2. **AI 源码级评估与方案对比（≤ 15 分钟）**：
   - 分流助手结合 `AGENTS.md` 核心约束（`540 × 396 px` 紧凑窗口、Tauri + Node.js 双运行时、本地隐私存储、外链白名单、浅/深色主题）评估可行性与影响模块；
   - 留言给出 **1–2 个清晰备选方案及权衡** 与待确认决策清单，打上 **`triage:done` + `needs-decision`** 后**立即停止**。
3. **维护者拍板（两种零摩擦方式）**：
   - **方式 1（GitHub 网页）**：在 Issue 评论区回复方案决定，并在右侧移除 `needs-decision`、添加 `planned`；
   - **方式 2（对话 AI 代办）**：直接在 OpenIDEA 对话中告知选择，由对话 AI 代为完成前置准备工作（例如生成签名密钥、配置 GitHub Secret）、将完整拍板结论评论到 Issue 并切换为 `planned`。
4. **AI 独立实现与二次边界校验（≤ 30 分钟）**：
   - 开发助手完整读取 Issue 正文与全部评论后在独立 worktree 拉出 `feat/issue-<N>` 分支；
   - 若编码前发现仍有未覆盖的隐藏歧义，**主动退回**：留言说明问题、移除 `planned` 并挂回 `needs-decision`，保持远端干净；
   - 实现完成后跑通全量本地校验并提 PR + 打 `bot:pr-open`。
5. **人类本地视觉验收 + 合并**：
   - 对含 `.tsx`/`.css` 变更的 PR，可在自动化 worktree 中直接起 `npm run dev` 或 `npm run tauri:dev` 目测 `540 × 396 px` 浅/深色界面，确认无误后合并并自动关闭 Issue。

---

## 五、人机协同分工矩阵与四大防线

### 1. 阶段分工矩阵

| 阶段 | 人类做什么（不可替代） | AI 智能体做什么 | GitHub / CI 做什么 |
| --- | --- | --- | --- |
| **需求/问题输入** | 描述真实场景、痛点、验收标准或复现环境 | 对话 AI 可辅助规范化整理并提交 Issue | 强制使用结构化表单，自动分类打标 |
| **分析与决策** | 在 `needs-decision` 闸口拍板方案、取舍与优先级 | 只读源码定位根因、列出影响模块与方案权衡 | 用标签记录状态，过滤重复分析 |
| **编码与自测** | 无需手工写样板代码或重复跑基础测试 | 在隔离 worktree 补单测、做最小改动、跑全量校验、按模板提 PR | 触发 `PR check` 与多环境 `CI` 门禁 |
| **评审与验收** | 审核心 diff、把关产品体验与 `540×396` 视觉效果、决定合并 | 可一键起本地预览或根据评审意见补改 | `Closes #N` 自动闭环关闭 Issue |
| **发布与交付** | 决策发版版本号并推送 `vX.Y.Z` Tag（或授权 AI 执行） | `release:prepare` 自动同步 5 处版本并跑全量校验 | 自动签名打包、生成 `latest.json` 并公开 Release；客户端自动推送更新 |

### 2. 四大工程防线

1. **防乱猜需求防线（`needs-decision` 硬闸口）**：需求类 Issue 及编码中发现的歧义一律暂停并回抛给维护者，避免 AI 按错误假设写出一堆返工代码。
2. **防重复执行防线（标签锁 + 单次限流）**：`triage:done` 防重复分析；`bot:pr-open` + 实时检查开放 PR 防重复提 PR；分流单次最多处理 3 个、开发单次固定只处理 1 个，彻底避免并发冲突。
3. **防污染主分支防线（Worktree 隔离 + 全绿门禁）**：所有自动化开发在 `../icalendar.worktrees/` 独立 worktree 内进行，绝不改动主工作区；本地 `lint`、`test`、`build`、`cargo test` 全通过才允许 `git push` 和提 PR；云端 `CI` 与 `PR check` 再做第二道兜底。
4. **无人值守与安全边界隔离（`agy-auto` 专用 Provider）**：
   - OpenIDEA v0.1.62 默认 `antigravity-acp` 在定时任务中会被重置为 `openidea.approval = ask`，导致无人值守卡在审批弹窗；
   - 因此专门配置独立的自定义 Provider `agy-auto`（`C:\Users\yux09\AppData\Roaming\ai.l0ng.openidea\agents\agy-auto.toml`），使用 `agy acp --dangerously-skip-permissions` 仅供这两个自动化任务使用；
   - **日常手动对话仍继续使用默认 `Google Antigravity`**，保留完整的交互审批保护，互不干扰。

---

## 六、发布与桌面端自动更新闭环

合并 PR 到 `main` 后，通过标准发布流水线把改动直接送达已安装用户的 Windows 桌面端：

### 1. 一键版本准备与推 Tag

```powershell
git checkout main && git pull --ff-only origin main
npm run release:prepare -- 1.0.2
git add package.json package-lock.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "chore(release): v1.0.2"
git tag v1.0.2 && git push origin main --tags
```

`scripts/release-prepare.mjs` 会自动同步更新 `package.json`、`package-lock.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`（以及 `Cargo.lock`），并串行跑通 `npm run lint`、`npm test`、`npm run build`、`cargo test`。

### 2. GitHub Actions 自动签名与发布（`.github/workflows/release.yml`）

推送 `v*` Tag 后自动执行 3 个串联 Job（任意失败都不会放出残缺版本）：

1. **`create-release`**：校验 Tag 与三处清单版本号完全一致，按 `.github/release.yml` 规则（✨ 新功能 / 🐛 修复 / 其他）自动生成 Release Notes 并创建 Draft Release。
2. **`build-windows`**：在 `windows-latest` 上跑通 `lint` / `test` / `cargo test`，注入仓库 Secret `TAURI_SIGNING_PRIVATE_KEY` 运行 `npm run tauri:build`，收集 NSIS `.exe`、WiX `.msi`、Minisign `.sig` 签名文件，生成 `SHA256SUMS.txt` 与 Tauri v2 规范的 `latest.json` 并全部上传到 Draft Release。
3. **`publish-release`**：仅在构建与上传全部成功后将草稿切换为正式公开发布。

### 3. 客户端自动检查更新与兜底（`tauri-plugin-updater`）

- **自动检查**：已安装桌面端在启动 10 秒后与每 12 小时静默拉取 `releases/latest/download/latest.json`，使用内置 Minisign 公钥验签。
- **非阻断提醒**：发现新版本时，在 `540 × 396 px` 主窗口底部展示非阻断提示条（层级低于闹钟响铃、健康提醒与设置抽屉），支持展开详情、一键更新、稍后提醒或忽略此版本。
- **一键安装与兜底**：点击更新或在 **设置 › 关于 › 检查更新** 发现新版本后自动下载并展示进度，通过 `prepare_for_app_update` 放行托盘关闭拦截后静默安装并重启；若下载超时、网络异常或处于 `npm run dev` Web 预览模式，则优雅降级提供「前往 Releases 下载」链接。

---

## 七、仓库与本机配置清单

### 仓库内配置文件

| 文件路径 | 职责 |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | 编码智能体核心约束（项目结构、双运行时一致、紧凑窗口、校验命令、标签状态机） |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | 人类与 AI 共享的 Issue / PR 贡献与标签规范 |
| [.github/ISSUE_TEMPLATE/](../.github/ISSUE_TEMPLATE/) | Bug 反馈与功能需求结构化表单（禁用空白 Issue） |
| [.github/pull_request_template.md](../.github/pull_request_template.md) | PR 模板（`Closes #N`、`What and why`、必填 `How it was verified`） |
| [.github/workflows/ci.yml](../.github/workflows/ci.yml) | PR 与 `main` 自动测试（Ubuntu 前端/Node + Windows Rust） |
| [.github/workflows/pr-check.yml](../.github/workflows/pr-check.yml) & [pr-check-report.yml](../.github/workflows/pr-check-report.yml) | 安全双阶段 PR 描述质检（防缺验证输出与 UI 截图） |
| [.github/workflows/release.yml](../.github/workflows/release.yml) & [.github/release.yml](../.github/release.yml) | Windows 自动构建、Minisign 签名、`latest.json` 生成与分类 Release Notes |
| [.agents/automations/issue-triage.automation.md](../.agents/automations/issue-triage.automation.md) | 可移植的 15 分钟分流智能体定义 |
| [.agents/automations/issue-auto-pr.automation.md](../.agents/automations/issue-auto-pr.automation.md) | 可移植的 30 分钟自动开发提 PR 智能体定义 |
| [.agents/skills/pr/SKILL.md](../.agents/skills/pr/SKILL.md) | 高质量 PR 准备与校验技能规范 |
| [scripts/release-prepare.mjs](../scripts/release-prepare.mjs) | 发版版本号同步与全量自检脚本（含单元测试） |

### 本机与仓库安全配置

| 配置项 | 位置 | 说明 |
| --- | --- | --- |
| OpenIDEA 定时任务 | OpenIDEA › 智能体 › 自动化 | 已注册 `icalendar Issue 自动分析与分流`（`*/15 * * * *`）与 `icalendar 已确认 Issue 自动修复与提 PR`（`*/30 * * * *`），均配置为独立 worktree + `agy-auto` |
| 无人值守 Provider | `%APPDATA%\ai.l0ng.openidea\agents\agy-auto.toml` | 封装 `agy acp --dangerously-skip-permissions`，仅用于自动化任务，避免审批卡死 |
| Minisign 更新私钥 | 本地 `%USERPROFILE%\.tauri\icalendar.key`（不入库） + GitHub Actions Secret `TAURI_SIGNING_PRIVATE_KEY` | 用于 CI 签名 `.exe`/`.msi` 与生成 `latest.json`；公钥写入 `src-tauri/tauri.conf.json` |

---

## 八、真实跑通的端到端案例复盘

本套流程已在 `gmfrank777-lgtm/icalendar` 完整跑通 **Bug** 与 **复杂需求** 两种典型闭环：

### 案例 1：Bug 修复快车道（Issue `#1` → PR `#2` → `v1.0.1`）
1. **问题**：今日天气预报图标与实时天气状态偶发不一致（Issue `#1`，`bug`）。
2. **AI 分流与实现**：自动定位 `src/utils/weatherService.ts` 中 `parseOpenMeteoForecast` 逻辑，在独立 worktree 先补充单元测试覆盖，再提交 PR `#2`（`fix(weather): align today forecast icon with live current weather`）。
3. **CI 与发布**：`PR check` 与双端 CI 全绿 → 维护者合并关闭 `#1` → 运行 `npm run release:prepare -- 1.0.1` 推送 `v1.0.1` → GitHub Actions 自动产出并公开 Windows `.exe`/`.msi` 与 `SHA256SUMS.txt`。

### 案例 2：复杂功能需求的人机协同闭环（Issue `#3` → PR `#4` → `v1.0.2`）
1. **需求提交**：创建 Issue `#3`（实现桌面端自动检查更新与一键更新，并在设置中增加手动检查更新），贴 `enhancement`。
2. **AI 分流主动刹车（`needs-decision`）**：`17:16` 分流助手分析现有版本注入、`CloseRequested` 托盘拦截与 `release.yml` 产物后，列出 **方案 A（Tauri 官方 `tauri-plugin-updater` + Minisign 签名）** 与 **方案 B（Releases API + SHA256）** 以及 UI 形态、自动检查周期与 Web 降级 3 个决策点，挂 `needs-decision` 暂停等待拍板。
3. **人类拍板 + 前置就绪**：维护者选择「方案 A + 非阻断轻量提示条 + 自动下载并在超时时提供 Releases 兜底」；生成 Minisign 密钥并写入 `TAURI_SIGNING_PRIVATE_KEY` Secret，将公钥与拍板结论回写 Issue `#3`，切换标签为 `planned`。
4. **AI 全自动实现（零审批弹窗）**：`18:00` 开发助手认领 `#3`，在独立 worktree 完成 19 个文件改造（接入 `tauri-plugin-updater` / `tauri-plugin-process`、新增 `UpdateBanner.tsx` / `updateService.ts` / 托盘更新放行逻辑 / 双端偏好持久化 / `release.yml` 生成 `latest.json`），本地跑通 `lint`、51/51 前端单测、`build`、7/7 Rust 单测，于 `18:10` 提交 PR `#4` 并打上 `bot:pr-open`，GitHub Actions 3 项检查全部绿灯。
5. **人工目测 UI 验收并发布**：从自动化 worktree 启动 `http://localhost:3000` 实测 `540 × 396 px` 设置 › 关于 › 软件更新卡片确认无误 → 合并 PR `#4` 自动关闭 `#3` → 执行 `release:prepare -- 1.0.2` 推送 `v1.0.2` → GitHub Actions 自动签名打包并正式公开 [`v1.0.2`](https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.0.2)（包含 `.exe`/`.msi`、对应 `.sig`、`SHA256SUMS.txt` 与 `latest.json` 共 6 份发布产物）。

---

## 九、日常运维与排查速查

- **检查 GitHub CLI 登录态**：运行 `gh auth status`，确认具备 `repo` 与 `workflow` 权限。
- **不想等定时周期时**：可在 OpenIDEA「智能体 › 自动化」中手动点击立即运行，或让对话 AI 调用 `control_automation` 立即触发一次。
- **清理已完成的历史 worktree**：PR 合并后，若本地 `../icalendar.worktrees/` 中残留已合并分支的目录，可执行 `git worktree list` 与 `git worktree remove <path>` 清理。
- **妥善备份签名私钥**：`%USERPROFILE%\.tauri\icalendar.key` 决定了已安装客户端能否信任后续更新包，切勿提交到 Git 仓库，建议离线安全备份；一旦丢失需在 `tauri.conf.json` 更换公钥并引导用户手动覆盖安装一次新基线版本。
