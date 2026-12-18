# 桌面助手

一款基于 **Node.js + Tauri** 构建的轻量级 PC 桌面效率小组件（`540 × 396 px`），集**天气预报**、**农历黄历日历**、**闹钟提醒**与**轻量记事本**于一体，支持桌面端本地数据自动持久化。

## 界面预览

| 天气预报 | 农历黄历日历 |
| :---: | :---: |
| ![天气预报](./docs/screenshots/weather.png) | ![农历黄历日历](./docs/screenshots/calendar.png) |

| 闹钟提醒 | 轻量记事本 |
| :---: | :---: |
| ![闹钟提醒](./docs/screenshots/reminder.png) | ![轻量记事本](./docs/screenshots/notepad.png) |

## 核心功能

- **天气预报**：支持全国主要省市区快速检索与热门城市切换，展示当前气温、未来 7 天天气卡片及 24 小时气温与降水概率趋势曲线。
- **农历黄历日历**：内置公历/农历、二十四节气、法定休假标记、干支纪年与每日宜忌/冲煞详情，支持限高自定义年月下拉与一键返回今天。
- **闹钟提醒**：支持单次提醒、每天重复、工作日（周一至周五）、每年重复（生日/纪念日）四种周期；选择单次提醒时自动展开年/月/日三段下拉并适配每月天数，时间支持等宽时分下拉与 `08:30` / `18:00` 快捷点选。
- **轻量记事本**：多标签页快速切换，支持实时字数统计、新建/删除笔记与自动保存。
- **桌面持久化**：在浏览器/Node.js 模式下通过本地 JSON 存储自动同步，在 Tauri 原生桌面窗口下通过 Rust 命令写入系统应用数据目录。

## 技术栈

- **桌面壳层**：Tauri v2（Rust）
- **本地服务与持久化**：Node.js + Express
- **前端界面**：React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons

## 环境要求

- **Node.js** `>= 20`（推荐 22+）与 `npm`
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

# 运行核心业务逻辑与 Node.js 存储单元测试
npx tsx --test src/utils/widgetLogic.test.ts src/server/stateStore.test.ts
```

## 项目结构

```text
├── docs/screenshots/      # 软件界面截图
├── server.ts              # Node.js Express 本地服务与持久化 API
├── src/
│   ├── App.tsx            # 顶部切换栏与主窗口容器
│   ├── components/        # 日历、天气、提醒、记事与自定义下拉组件
│   ├── data/              # 城市天气与农历黄历数据
│   ├── server/            # 本地 JSON 状态存储与单元测试
│   └── utils/             # 桌面桥接层与纯逻辑工具函数
└── src-tauri/             # Tauri v2 桌面配置、权限清单、图标与 Rust 命令
```

## 环境变量

可在本地 `.env` 中配置（参考 `.env.example`）：

- `PORT`：Node.js 本地服务端口，默认为 `3000`。
- `DESKTOP_DATA_DIR`：Node.js 本地状态文件 `state.json` 保存目录，默认为 `./data`。
