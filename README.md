# icalendar

一款基于 **Tauri v2（Rust）+ React + Node.js** 构建的极致轻量 PC 个人桌面日历（`540 × 396 px`），以**农历黄历日历**为核心，集**实时天气预报**、**闹钟与久坐喝水轻提醒**、**每日记事**于一体；内置离线字体，支持 Windows 多档 DPI 缩放自适应、动态托盘图标、浅深主题切换、开机自启与本地数据持久化。

- **项目仓库**：`https://github.com/gmfrank777-lgtm/icalendar.git`

## 界面预览

| 农历黄历日历 | 实时天气预报 |
| :---: | :---: |
| ![农历黄历日历](./docs/screenshots/calendar.png) | ![实时天气预报](./docs/screenshots/weather.png) |

| 闹钟提醒 | 每日记事 |
| :---: | :---: |
| ![闹钟提醒](./docs/screenshots/reminder.png) | ![每日记事](./docs/screenshots/notepad.png) |

## 核心功能

- **农历黄历日历**：内置公历/农历、二十四节气、法定休假/补班标记（自动同步与离线缓存）、干支纪年与每日宜忌/冲煞详情，支持十二生肖联动动画背景、自定义年月下拉与一键返回今天。
- **实时天气预报**：支持全国主要省市区快速检索与自动网络定位，展示当前气温、未来 7 天天气卡片及 24 小时气温与降水概率趋势曲线（数据源：Open-Meteo / MET Norway）。
- **闹钟与轻提醒**：支持单次、每天、工作日、每年四种周期提醒；过期单次提醒自动沉底置尾，到点支持系统原生通知与铃声提醒；底部集成连续专注与喝水计时状态条，可在设置中配置久坐、喝水、穿衣提醒与夜间/全屏免打扰。
- **每日记事**：按日期归档每日备忘，支持日历联动预览、实时字数统计与自动本地保存。
- **原生桌面体验**：支持 Windows 多档系统缩放与多屏 DPI 自适应、动态日期/气温托盘图标、浅色/深色/跟随系统外观与 4 套强调配色、`Alt+C` 全局呼出、失焦自动隐藏及开机静默自启；数据完全存储在本地。

## 技术栈

- **桌面壳层**：Tauri v2（Rust）
- **前端界面**：React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons
- **本地预览服务**：Node.js + Express

## 环境要求

- **Node.js** `>= 20.11`（推荐 22+）与 `npm`
- **Rust 工具链**（`rustc` / `cargo`，仅在运行或打包 Tauri 原生桌面应用时需要，可通过 [rustup.rs](https://rustup.rs/) 安装）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 开发模式运行

仅启动 Node.js + Vite 本地服务（浏览器访问 `http://localhost:3000`）：

```bash
npm run dev
```

启动 Tauri PC 桌面应用开发窗口：

```bash
npm run tauri:dev
```

### 3. 构建与打包

构建前端生产静态资源：

```bash
npm run build
```

以 Node.js 生产模式运行：

```bash
NODE_ENV=production npm start
```

打包为当前操作系统的 PC 原生桌面安装包（Windows / macOS / Linux）：

```bash
npm run tauri:build
```

## 测试与检查

```bash
# TypeScript 类型检查
npm run lint

# 运行全部前端与 Node.js 存储单元测试
npm test

# 运行 Rust 桌面壳层单元测试
cargo test --manifest-path src-tauri/Cargo.toml
```

## 项目结构

```text
├── docs/screenshots/      # 软件界面预览截图
├── server.ts              # Node.js Express 本地预览服务与持久化 API
├── src/
│   ├── App.tsx            # 顶部切换栏、全局状态与主窗口容器
│   ├── components/        # 日历、天气、提醒、记事、设置与生肖动画组件
│   ├── data/              # 全国行政区划与农历黄历计算模块
│   ├── fonts/             # 内置离线可变字体（WOFF2）
│   ├── server/            # Node.js 本地 JSON 状态存储与测试
│   └── utils/             # 桌面桥接、天气/节假日服务、闹钟调度与偏好设置
└── src-tauri/             # Tauri v2 桌面配置、权限清单、桌面图标与 Rust 后端
```

## 环境变量

可在本地 `.env` 中配置（参考 `.env.example`）：

- `PORT`：Node.js 本地预览服务端口，默认为 `3000`。
- `DESKTOP_DATA_DIR`：Node.js 本地状态文件 `state.json` 保存目录，默认为 `./data`。

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Authors / Committers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- **Reviewers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- **Approvers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- **Privacy policy**: This program will not transfer any personal user data to other networked systems unless specifically requested by the user or the person installing or operating it. All notes, reminders, and preferences are stored locally; optional weather, holiday, network city detection, and update check requests only query documented public endpoints.

完整的代码签名政策、团队权限说明、隐私政策与第三方服务列表见 [Code signing policy](./docs/CODE_SIGNING_POLICY.md)。

## 开源协议（License）

本项目采用与 [l0ng-ai/openidea](https://github.com/l0ng-ai/openidea) 相同的 **Apache License 2.0** 开源协议，详见 [LICENSE](./LICENSE) 与 [NOTICE](./NOTICE)。

Copyright © 2026 Frank King.
